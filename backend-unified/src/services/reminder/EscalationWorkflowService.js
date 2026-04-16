// src/services/reminder/EscalationWorkflowService.js
// Multi-step escalation workflows for reminder system
// Uses configurable escalation steps with fallback channels

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { remindInvoice } from "./reminderJobService.js";
import { ensureProfessional } from "../../utils/reminder/timeUtils.js";
import { CHANNEL_ETIQUETTE } from "../../utils/reminder/etiquetteUtils.js";

const logger = createLogger("EscalationWorkflowService");

// Default escalation workflow - configurable via environment
const DEFAULT_ESCALATION_STEPS = [
    { day: 0, channel: 'email', description: 'Initial email reminder' },
    { day: 0, channel: 'whatsapp', description: 'WhatsApp welcome reminder' },
    { day: 3, channel: 'whatsapp', description: 'WhatsApp follow-up (Firm)' },
    { day: 5, channel: 'sms', description: 'SMS notice' },
    { day: 7, channel: 'call', description: 'Voice Call escalation (Urgent)' },
];

const CONFIG = {
    MAX_ESCALATION_DAYS: parseInt(process.env.REMINDER_MAX_ESCALATION_DAYS || '30', 10),
    NOTIFY_MANAGER_AFTER_DAYS: parseInt(process.env.REMINDER_NOTIFY_MANAGER_DAYS || '10', 10),
};

/**
 * Create escalation workflow for an invoice
 * Returns array of scheduled reminder dates with channels
 */
export async function createEscalationWorkflow(invoiceId, companyId, options = {}) {
    try {
        const invoice = await prisma.invoice.findFirst({
            where: { id: invoiceId, companyId },
            include: { customer: true }
        });

        if (!invoice) {
            return { success: false, message: "Invoice not found" };
        }

        if (invoice.status === 'Paid') {
            return { success: false, message: "Invoice is already paid" };
        }

        // Check for existing escalation schedules
        const existingCount = await prisma.invoiceReminderSchedule.count({
            where: { invoiceId, status: 'Pending' }
        });

        if (existingCount > 0 && !options.force) {
            return {
                success: false,
                message: `${existingCount} pending schedules already exist. Use force=true to override.`
            };
        }

        // Get customer contact methods for fallback validation
        const hasPhone = !!(invoice.customer?.phone || invoice.customerPhone);
        const hasEmail = !!(invoice.customer?.email || invoice.customerEmail);

        const escalationSteps = options.customSteps || DEFAULT_ESCALATION_STEPS;
        const baseDate = invoice.dueDate ? new Date(invoice.dueDate) : new Date();

        // Fetch professional hours config
        const config = await prisma.reminderAutomationConfig.findUnique({
            where: { companyId }
        });

        let optimalTime = null;
        if (config?.aiTimingEnabled) {
            try {
                const { getSmartReminderSuggestion } = await import("./ReminderAnalyticsService.js");
                const suggestion = await getSmartReminderSuggestion(invoiceId, companyId);
                if (suggestion.success && suggestion.suggestion) {
                    optimalTime = suggestion.suggestion.optimalTime;
                }
            } catch (err) {
                logger.warn("Failed to fetch AI optimal time for escalation", err);
            }
        }

        const scheduledReminders = [];

        for (const step of escalationSteps) {
            const channel = step.channel;

            const scheduledAt = new Date(baseDate);
            scheduledAt.setDate(scheduledAt.getDate() + step.day);

            // Skip if date is in the past
            if (scheduledAt < new Date()) {
                continue;
            }

            // Don't exceed max escalation days
            const daysDiff = Math.floor((scheduledAt - baseDate) / (1000 * 60 * 60 * 24));
            if (daysDiff > CONFIG.MAX_ESCALATION_DAYS) {
                break;
            }

            const etiquette = CHANNEL_ETIQUETTE[channel] || { start: 9, end: 20 };
            scheduledReminders.push({
                invoiceId,
                companyId,
                scheduledAt: ensureProfessional(scheduledAt, {
                    professionalStartHour: Math.max(config?.professionalStartHour ?? 9, etiquette.start),
                    professionalEndHour: Math.min(config?.professionalEndHour ?? 20, etiquette.end),
                    optimalTime
                }),
                channel,
                status: 'Pending',
            });
        }

        if (scheduledReminders.length === 0) {
            return { success: false, message: "No valid escalation steps could be scheduled" };
        }

        // Create schedules in transaction
        const created = await prisma.$transaction(
            scheduledReminders.map(data =>
                prisma.invoiceReminderSchedule.create({ data })
            )
        );

        return {
            success: true,
            message: `Created ${created.length} escalation steps`,
            workflow: created.map(s => ({
                id: s.id,
                scheduledAt: s.scheduledAt,
                channel: s.channel,
            })),
        };
    } catch (err) {
        logger.error("createEscalationWorkflow error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Execute next escalation step for an invoice
 * Automatically moves to next channel if current fails
 */
export async function executeNextEscalationStep(invoiceId, companyId) {
    try {
        // Find next pending schedule
        const nextSchedule = await prisma.invoiceReminderSchedule.findFirst({
            where: {
                invoiceId,
                status: 'Pending',
            },
            orderBy: { scheduledAt: 'asc' },
            include: { invoice: { include: { customer: true, company: true } } }
        });

        if (!nextSchedule) {
            return { success: false, message: "No pending escalation steps" };
        }

        // Execute the reminder
        const result = await remindInvoice({
            invoiceId,
            companyId,
            channel: nextSchedule.channel
        });

        // Update schedule status
        await prisma.invoiceReminderSchedule.update({
            where: { id: nextSchedule.id },
            data: {
                status: result.success ? 'Completed' : 'Failed',
                executedAt: new Date(),
                errorMessage: result.success ? null : result.message
            }
        });

        return {
            success: result.success,
            message: result.message,
            channel: nextSchedule.channel,
            nextStep: await getNextPendingStep(invoiceId),
        };
    } catch (err) {
        logger.error("executeNextEscalationStep error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Get escalation status for an invoice
 */
export async function getEscalationStatus(invoiceId, companyId) {
    try {
        const invoice = await prisma.invoice.findFirst({
            where: { id: invoiceId, companyId },
            select: { id: true, invoiceNumber: true, status: true, dueDate: true }
        });

        if (!invoice) {
            return { success: false, message: "Invoice not found" };
        }

        const schedules = await prisma.invoiceReminderSchedule.findMany({
            where: { invoiceId },
            orderBy: { scheduledAt: 'asc' }
        });

        const pendingSteps = schedules.filter(s => s.status === 'Pending');
        const completedSteps = schedules.filter(s => ['Completed', 'Executed'].includes(s.status));

        const workflow = {
            id: `wf-${invoiceId}`,
            invoiceId: invoiceId,
            invoiceNumber: invoice.invoiceNumber,
            customerName: invoice.customer?.name,
            status: invoice.status === 'Paid' ? 'completed' : (schedules.some(s => s.status === 'Cancelled') ? 'cancelled' : 'active'),
            currentStep: completedSteps.length,
            steps: schedules.map((s, i) => ({
                stepNumber: i + 1,
                channel: s.channel,
                delayDays: 0, // Not easily calculable here without base date
                status: s.status,
                executedAt: s.executedAt
            })),
            createdAt: schedules[0]?.createdAt || invoice.createdAt,
            nextExecutionAt: pendingSteps[0]?.scheduledAt || null
        };

        return {
            success: true,
            data: workflow
        };
    } catch (err) {
        logger.error("getEscalationStatus error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Get all active escalation workflows for a company
 */
export async function getAllActiveEscalations(companyId) {
    try {
        const schedules = await prisma.invoiceReminderSchedule.findMany({
            where: {
                companyId,
                status: { in: ['Pending', 'Completed', 'Failed'] }
            },
            include: {
                invoice: {
                    select: {
                        id: true,
                        invoiceNumber: true,
                        status: true,
                        dueDate: true,
                        customer: { select: { name: true } }
                    }
                }
            },
            orderBy: { scheduledAt: 'asc' }
        });

        // Group by invoice
        const workflows = {};
        schedules.forEach(s => {
            if (!workflows[s.invoiceId]) {
                workflows[s.invoiceId] = {
                    id: `wf-${s.invoiceId}`,
                    invoiceId: s.invoiceId,
                    invoiceNumber: s.invoice?.invoiceNumber,
                    customerName: s.invoice?.customer?.name,
                    status: s.invoice?.status === 'Paid' ? 'completed' : 'active',
                    currentStep: 0,
                    steps: [],
                    createdAt: s.createdAt,
                    nextExecutionAt: null
                };
            }

            const step = {
                stepNumber: workflows[s.invoiceId].steps.length + 1,
                channel: s.channel,
                delayDays: 0, // Simplified for listing
                status: s.status,
                executedAt: s.executedAt
            };

            workflows[s.invoiceId].steps.push(step);

            if (s.status === 'Completed' || s.status === 'Executed') {
                workflows[s.invoiceId].currentStep++;
            }

            if (s.status === 'Pending' && !workflows[s.invoiceId].nextExecutionAt) {
                workflows[s.invoiceId].nextExecutionAt = s.scheduledAt;
            }
        });

        // Convert object to array and filter out those with no steps
        const result = Object.values(workflows).filter(w => w.steps.length > 0);

        return {
            success: true,
            count: result.length,
            data: result
        };
    } catch (err) {
        logger.error("getAllActiveEscalations error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Cancel all pending escalation steps
 */
export async function cancelEscalation(invoiceId, companyId, reason) {
    try {
        const result = await prisma.invoiceReminderSchedule.updateMany({
            where: { invoiceId, status: 'Pending' },
            data: {
                status: 'Cancelled',
                errorMessage: reason || 'Cancelled by user'
            }
        });

        return {
            success: true,
            message: `Cancelled ${result.count} pending escalation steps`,
            cancelledCount: result.count,
        };
    } catch (err) {
        logger.error("cancelEscalation error:", err);
        return { success: false, message: err.message };
    }
}

// Helper functions
async function getNextPendingStep(invoiceId) {
    const next = await prisma.invoiceReminderSchedule.findFirst({
        where: { invoiceId, status: 'Pending' },
        orderBy: { scheduledAt: 'asc' },
        select: { scheduledAt: true, channel: true }
    });
    return next;
}

export default {
    createEscalationWorkflow,
    executeNextEscalationStep,
    getEscalationStatus,
    getAllActiveEscalations,
    cancelEscalation,
    DEFAULT_ESCALATION_STEPS,
    CONFIG,
};
