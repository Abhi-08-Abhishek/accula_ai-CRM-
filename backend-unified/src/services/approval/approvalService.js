/**
 * Approval Workflow Service
 * Handles multi-level approval workflows for Purchase Orders, Bills, Expenses, etc.
 * Enterprise feature for Zoho Books parity
 */

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import notificationService from "../notification/notificationService.js";
import { aiInsightsService } from "../gst-ai/aiInsightsService.js";


const logger = createLogger("ApprovalService");

class ApprovalService {
    /**
     * Get applicable approval rule for an entity
     */
    async getApplicableRule(companyId, entityType, amount) {
        const rules = await prisma.approvalRule.findMany({
            where: {
                companyId,
                entityType,
                isActive: true
            },
            orderBy: { priority: 'asc' }
        });

        // Find first matching rule based on amount
        for (const rule of rules) {
            const minOk = rule.minAmount === null || amount >= rule.minAmount;
            const maxOk = rule.maxAmount === null || amount <= rule.maxAmount;
            if (minOk && maxOk) {
                return rule;
            }
        }

        return null; // No rule applies - can auto-approve
    }

    /**
     * Check if entity needs approval
     */
    async needsApproval(companyId, entityType, amount) {
        const rule = await this.getApplicableRule(companyId, entityType, amount);
        if (!rule) return false;
        if (rule.autoApprove) return false;
        return true;
    }

    /**
     * Initiate approval workflow
     */
    async initiateApproval(companyId, entityType, entityId, amount, requestedById) {
        const rule = await this.getApplicableRule(companyId, entityType, amount);

        if (!rule) {
            logger.info(`No approval rule for ${entityType} with amount ${amount}`);
            return { required: false, autoApproved: true };
        }

        if (rule.autoApprove) {
            logger.info(`Auto-approving ${entityType} ${entityId} per rule ${rule.name}`);
            return { required: false, autoApproved: true, rule };
        }

        // Create approval record
        const approvers = rule.approvers || [];
        const firstApprover = approvers.find(a => a.sequence === 1);

        const record = await prisma.approvalRecord.create({
            data: {
                companyId,
                approvalRuleId: rule.id,
                entityType,
                entityId,
                sequence: 1,
                status: 'Pending'
            }
        });

        logger.info(`Approval initiated for ${entityType} ${entityId} - Rule: ${rule.name}`);

        // Send notification to first approver
        this._notifyApprover(companyId, record.id, firstApprover, entityType, entityId, amount);


        return {
            required: true,
            rule,
            record,
            currentApprover: firstApprover
        };
    }

    /**
     * Process approval action
     */
    async processApproval(recordId, approverId, action, comments) {
        const record = await prisma.approvalRecord.findUnique({
            where: { id: recordId },
            include: { approvalRule: true }
        });

        if (!record) {
            throw new Error('Approval record not found');
        }

        if (record.status !== 'Pending' && record.status !== 'InProgress') {
            throw new Error(`Cannot process approval in ${record.status} status`);
        }

        const approvers = record.approvalRule.approvers || [];
        const currentSequence = record.sequence;

        // Update approval record
        const updateData = {
            approverId,
            action,
            comments,
            actionAt: new Date()
        };

        if (action === 'Reject') {
            updateData.status = 'Rejected';
            await prisma.approvalRecord.update({
                where: { id: recordId },
                data: updateData
            });

            logger.info(`Approval rejected for ${record.entityType} ${record.entityId}`);
            return { status: 'Rejected', record };
        }

        if (action === 'Approve') {
            // Check if there are more approvers in sequence
            const nextApprover = approvers.find(a => a.sequence === currentSequence + 1);

            if (nextApprover) {
                // Move to next sequence
                updateData.status = 'InProgress';
                updateData.sequence = currentSequence + 1;

                await prisma.approvalRecord.update({
                    where: { id: recordId },
                    data: updateData
                });

                logger.info(`Approval moved to sequence ${currentSequence + 1} for ${record.entityType} ${record.entityId}`);

                // Notify next approver
                this._notifyApprover(record.companyId, record.id, nextApprover, record.entityType, record.entityId);

                return { status: 'InProgress', nextApprover, record };
            } else {
                // Final approval
                updateData.status = 'Approved';
                await prisma.approvalRecord.update({
                    where: { id: recordId },
                    data: updateData
                });

                logger.info(`Final approval for ${record.entityType} ${record.entityId}`);
                return { status: 'Approved', record };
            }
        }

        throw new Error(`Invalid action: ${action}`);
    }

    /**
     * Get pending approvals for a user
     */
    async getPendingApprovals(companyId, userId) {
        // Get user's roles
        const companyUser = await prisma.companyUser.findFirst({
            where: { companyId, userId }
        });
        const userRoleId = companyUser?.roleId;

        // Find rules where user is an approver
        const rules = await prisma.approvalRule.findMany({
            where: { companyId, isActive: true }
        });

        const applicableRuleIds = rules
            .filter(rule => {
                const approvers = rule.approvers || [];
                return approvers.some(a => a.userId === userId || a.roleId === userRoleId);
            })
            .map(r => r.id);

        // Get pending records for these rules
        const pendingRecords = await prisma.approvalRecord.findMany({
            where: {
                companyId,
                approvalRuleId: { in: applicableRuleIds },
                status: { in: ['Pending', 'InProgress'] }
            },
            include: { approvalRule: true },
            orderBy: { createdAt: 'asc' }
        });

        // Filter by current sequence
        return pendingRecords.filter(record => {
            const approvers = record.approvalRule.approvers || [];
            const currentApprover = approvers.find(a => a.sequence === record.sequence);
            return currentApprover?.userId === userId || currentApprover?.roleId === userRoleId;
        });
    }

    /**
     * Get approval history for an entity
     */
    async getApprovalHistory(entityType, entityId) {
        return prisma.approvalRecord.findMany({
            where: { entityType, entityId },
            include: { approvalRule: { select: { name: true } } },
            orderBy: { createdAt: 'desc' }
        });
    }

    /**
     * Create or update approval rule
     */
    async upsertRule(companyId, ruleData, userId) {
        const { id, ...data } = ruleData;

        if (id) {
            return prisma.approvalRule.update({
                where: { id },
                data: { ...data, updatedAt: new Date() }
            });
        }

        return prisma.approvalRule.create({
            data: {
                companyId,
                ...data,
                createdBy: userId
            }
        });
    }

    /**
     * Delete approval rule
     */
    async deleteRule(ruleId) {
        return prisma.approvalRule.delete({ where: { id: ruleId } });
    }

    /**
     * List company approval rules
     */
    async listRules(companyId, entityType = null) {
        const where = { companyId };
        if (entityType) where.entityType = entityType;

        return prisma.approvalRule.findMany({
            where,
            orderBy: [{ entityType: 'asc' }, { priority: 'asc' }]
        });
    }

    /**
     * Send proactive notification to an approver
     */
    async _notifyApprover(companyId, recordId, approver, entityType, entityId, amount = null) {
        try {
            if (!approver || (!approver.userId && !approver.roleId)) return;

            // Resolve actual user(s) to notify
            let userIds = [];
            if (approver.userId) {
                userIds = [approver.userId];
            } else if (approver.roleId) {
                const employees = await prisma.employee.findMany({
                    where: { companyId, roleId: approver.roleId, isActive: true },
                    select: { userId: true }
                });
                userIds = employees.filter(e => e.userId).map(e => e.userId);
            }

            for (const userId of userIds) {
                // Use AI Narration for the request message
                const aiNarration = await aiInsightsService.narrateEvent(
                    companyId,
                    'APPROVAL_REQUEST',
                    {
                        entityType,
                        entityId,
                        amount: amount ? `₹${amount.toLocaleString()}` : 'N/A',
                        approverName: approver.name
                    },
                    "You are a professional administrative assistant."
                );

                await notificationService.createNotification({
                    companyId,
                    userId,
                    type: "APPROVAL_REQUEST",
                    title: aiNarration?.title || `Approval Required: ${entityType}`,
                    message: aiNarration?.message || `A new ${entityType} (${entityId})${amount ? ` for ₹${amount.toLocaleString()}` : ''} requires your approval.`,
                    sendWhatsApp: true,
                    data: {
                        recordId,
                        entityType,
                        entityId,
                        buttons: [
                            { id: `ApproveRecord_${entityId}`, text: "✅ Approve" },
                            { id: `RejectRecord_${entityId}`, text: "❌ Reject" }
                        ]
                    }
                });
            }
        } catch (error) {
            logger.error(`Failed to notify approver: ${error.message}`);
        }
    }
}


export const approvalService = new ApprovalService();
export default approvalService;
