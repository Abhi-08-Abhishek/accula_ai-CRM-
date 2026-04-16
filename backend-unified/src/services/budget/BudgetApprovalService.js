// src/services/budget/BudgetApprovalService.js
// Budget Approval Workflow Service with In-App Notifications
import prisma from "../../utils/prisma.js";

/**
 * Submit budget for approval
 */
export const submitForApproval = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;
        const userId = req.auth?.userId || req.auth?.employeeId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({ where: { id, companyId } });
        if (!budget) {
            return res.status(404).json({ success: false, message: "Budget not found" });
        }
        if (budget.status !== "Draft") {
            return res.status(400).json({ success: false, message: "Only draft budgets can be submitted for approval" });
        }

        const approvalEntry = { userId, action: 'submitted', timestamp: new Date().toISOString() };
        const currentHistory = budget.approvalHistory || [];

        const updatedBudget = await prisma.budget.update({
            where: { id },
            data: { approvalStatus: 'Pending', approvalHistory: [...currentHistory, approvalEntry] },
            include: { items: true },
        });

        // Create in-app notification
        try {
            await prisma.notification.create({
                data: {
                    companyId,
                    type: 'CUSTOM',
                    title: 'Budget Submitted for Approval',
                    message: `Budget "${budget.name}" (FY ${budget.fiscalYear}) submitted for approval.`,
                    priority: 'HIGH',
                    targetType: 'Admins',
                    metadata: { budgetId: id, budgetName: budget.name },
                },
            });
        } catch (e) {
            console.warn('Notification error:', e.message);
        }

        res.json({ success: true, message: "Budget submitted for approval", data: updatedBudget });
    } catch (err) {
        console.error('[Budget Approval] Error:', err);
        res.status(500).json({ success: false, message: "Failed to submit budget for approval", error: err.message });
    }
};

/**
 * Approve budget
 */
export const approveBudget = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;
        const userId = req.auth?.userId || req.auth?.employeeId;
        const { comments } = req.body;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({ where: { id, companyId } });
        if (!budget) {
            return res.status(404).json({ success: false, message: "Budget not found" });
        }
        if (budget.approvalStatus !== 'Pending') {
            return res.status(400).json({ success: false, message: "Budget is not pending approval" });
        }

        const approvalEntry = { userId, action: 'approved', comments, timestamp: new Date().toISOString() };
        const currentHistory = budget.approvalHistory || [];

        const updatedBudget = await prisma.budget.update({
            where: { id },
            data: {
                status: 'Active',
                approvalStatus: 'Approved',
                approvedBy: userId,
                approvedAt: new Date(),
                approvalHistory: [...currentHistory, approvalEntry],
            },
            include: { items: true },
        });

        // Create in-app notification
        try {
            await prisma.notification.create({
                data: {
                    companyId,
                    type: 'CUSTOM',
                    title: 'Budget Approved',
                    message: `Budget "${budget.name}" (FY ${budget.fiscalYear}) approved and activated.`,
                    priority: 'NORMAL',
                    targetType: 'Admins',
                    metadata: { budgetId: id, budgetName: budget.name, approvedBy: userId },
                },
            });
        } catch (e) {
            console.warn('Notification error:', e.message);
        }

        res.json({ success: true, message: "Budget approved and activated", data: updatedBudget });
    } catch (err) {
        console.error('[Budget Approval] Error:', err);
        res.status(500).json({ success: false, message: "Failed to approve budget", error: err.message });
    }
};

/**
 * Reject budget
 */
export const rejectBudget = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;
        const userId = req.auth?.userId || req.auth?.employeeId;
        const { reason } = req.body;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }
        if (!reason) {
            return res.status(400).json({ success: false, message: "Rejection reason is required" });
        }

        const budget = await prisma.budget.findFirst({ where: { id, companyId } });
        if (!budget) {
            return res.status(404).json({ success: false, message: "Budget not found" });
        }
        if (budget.approvalStatus !== 'Pending') {
            return res.status(400).json({ success: false, message: "Budget is not pending approval" });
        }

        const approvalEntry = { userId, action: 'rejected', reason, timestamp: new Date().toISOString() };
        const currentHistory = budget.approvalHistory || [];

        const updatedBudget = await prisma.budget.update({
            where: { id },
            data: {
                status: 'Draft', // Return to draft for revision
                approvalStatus: 'Rejected',
                approvalHistory: [...currentHistory, approvalEntry],
            },
            include: { items: true },
        });

        // Create in-app notification
        try {
            await prisma.notification.create({
                data: {
                    companyId,
                    type: 'CUSTOM',
                    title: 'Budget Rejected',
                    message: `Budget "${budget.name}" rejected. Reason: ${reason}`,
                    priority: 'HIGH',
                    targetType: 'Admins',
                    metadata: { budgetId: id, budgetName: budget.name, rejectedBy: userId, reason },
                },
            });
        } catch (e) {
            console.warn('Notification error:', e.message);
        }

        res.json({ success: true, message: "Budget rejected", data: updatedBudget });
    } catch (err) {
        console.error('[Budget Approval] Error:', err);
        res.status(500).json({ success: false, message: "Failed to reject budget", error: err.message });
    }
};

export default {
    submitForApproval,
    approveBudget,
    rejectBudget,
};
