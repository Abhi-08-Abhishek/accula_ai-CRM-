import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import notificationService from "../notification/notificationService.js";
import approvalService from "./approvalService.js";

const logger = createLogger("ApprovalsNotificationJob");

/**
 * ApprovalsNotificationJob
 * Scans for pending approval records and sends proactive reminders to approvers.
 */
class ApprovalsNotificationJob {
    /**
     * Run the job for all companies
     */
    async run() {
        logger.info("🚀 Starting Approvals Notification Job...");

        try {
            const companies = await prisma.company.findMany({
                include: { reminderConfig: true }
            });

            for (const company of companies) {
                // Check if proactive reminders are enabled for this company
                if (company.reminderConfig && !company.reminderConfig.proactiveApprovalEnabled) {
                    logger.info(`⏭️ Proactive approvals disabled for company ${company.id}`);
                    continue;
                }
                await this.processCompanyApprovals(company.id);
            }

            logger.info("✅ Approvals Notification Job completed.");
        } catch (error) {
            logger.error(`❌ Job failed: ${error.message}`);
        }
    }

    /**
     * Process pending approvals for a specific company
     */
    async processCompanyApprovals(companyId) {
        try {
            // Find all pending approval records that are at least 12 hours old
            const twelveHoursAgo = new Date(Date.now() - 12 * 60 * 60 * 1000);

            const pendingRecords = await prisma.approvalRecord.findMany({
                where: {
                    companyId,
                    status: { in: ['Pending', 'InProgress'] },
                    updatedAt: { lte: twelveHoursAgo }
                },
                include: {
                    approvalRule: true
                }
            });

            if (pendingRecords.length === 0) return;

            logger.info(`🔍 Found ${pendingRecords.length} pending approvals for company ${companyId}`);

            // Group by current approver to avoid spamming multiple notifications
            const approverReminders = new Map();

            for (const record of pendingRecords) {
                const approvers = record.approvalRule.approvers || [];
                const currentApprover = approvers.find(a => a.sequence === record.sequence);

                if (!currentApprover) continue;

                // Resolve user IDs for this approver (could be a specific userId or a role)
                let userIds = [];
                if (currentApprover.userId) {
                    userIds = [currentApprover.userId];
                } else if (currentApprover.roleId) {
                    const employees = await prisma.employee.findMany({
                        where: { companyId, roleId: currentApprover.roleId, isActive: true },
                        select: { userId: true }
                    });
                    userIds = employees.filter(e => e.userId).map(e => e.userId);
                }

                for (const userId of userIds) {
                    if (!approverReminders.has(userId)) {
                        approverReminders.set(userId, []);
                    }
                    approverReminders.get(userId).push(record);
                }
            }

            // Send batch reminders or individual ones if it's been long enough
            for (const [userId, records] of approverReminders.entries()) {
                await this.sendReminder(companyId, userId, records);
            }

        } catch (error) {
            logger.error(`Error processing approvals for ${companyId}: ${error.message}`);
        }
    }

    /**
     * Send reminder to a specific user
     */
    async sendReminder(companyId, userId, records) {
        // Implementation note: In a real system, we'd check 'lastNotifiedAt' to avoid spamming.
        // For now, we'll send a summary if there's more than one, or a specific one if single.

        if (records.length === 1) {
            const record = records[0];
            // Reuse the existing notifyApprover logic but as a "Reminder"
            await notificationService.createNotification({
                companyId,
                userId,
                type: "APPROVAL_REMINDER",
                title: `⏰ Reminder: Approval Required`,
                message: `You have a pending ${record.entityType} (${record.entityId}) that requires your action.`,
                sendWhatsApp: true,
                data: {
                    recordId: record.id,
                    entityType: record.entityType,
                    entityId: record.entityId,
                    buttons: [
                        { id: `ApproveRecord_${record.entityId}`, text: "✅ Approve" },
                        { id: `RejectRecord_${record.entityId}`, text: "❌ Reject" }
                    ]
                }
            });
        } else {
            // Summary reminder
            const summary = records.map(r => `• ${r.entityType} ${r.entityId}`).join('\n');
            await notificationService.createNotification({
                companyId,
                userId,
                type: "APPROVAL_SUMMARY_REMINDER",
                title: `📋 Pending Approvals Summary`,
                message: `You have ${records.length} pending approvals awaiting your action:\n\n${summary}\n\nPlease visit the dashboard or reply to approve individual ones.`,
                sendWhatsApp: true,
                data: {
                    count: records.length,
                    buttons: [
                        { id: `AIQuery_show my pending approvals`, text: "🔍 View All" }
                    ]
                }
            });
        }
    }
}

export const approvalsNotificationJob = new ApprovalsNotificationJob();
export default approvalsNotificationJob;
