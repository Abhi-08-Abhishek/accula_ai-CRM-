// src/services/reminder/CustomerSelfServiceService.js
// Customer self-service features for reminder system
// Allows customers to: Promise payment, Snooze reminders, Dispute invoices

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { createNotification as createCustomerNotification } from "../../controllers/customerPortal/notificationController.js";
import { broadcastNotification } from "../notification/notificationService.js";

const logger = createLogger("CustomerSelfServiceService");

// Configuration with environment fallbacks
const CONFIG = {
    MAX_SNOOZE_DAYS: parseInt(process.env.REMINDER_MAX_SNOOZE_DAYS || '14', 10),
    MAX_PROMISE_DAYS: parseInt(process.env.REMINDER_MAX_PROMISE_DAYS || '30', 10),
    SNOOZE_LIMIT_PER_INVOICE: parseInt(process.env.REMINDER_SNOOZE_LIMIT || '3', 10),
};

/**
 * Customer promises to pay by a specific date
 * Store in invoice metadata as JSON for flexibility
 */
export async function createPaymentPromise(invoiceId, customerId, companyId, promiseData) {
    try {
        const { promiseDate, notes } = promiseData;

        if (!promiseDate) {
            return { success: false, message: "Promise date is required" };
        }

        const promiseDateObj = new Date(promiseDate);
        const maxDate = new Date();
        maxDate.setDate(maxDate.getDate() + CONFIG.MAX_PROMISE_DAYS);

        if (promiseDateObj > maxDate) {
            return {
                success: false,
                message: `Promise date cannot be more than ${CONFIG.MAX_PROMISE_DAYS} days in the future`
            };
        }

        if (promiseDateObj < new Date()) {
            return { success: false, message: "Promise date cannot be in the past" };
        }

        // Find invoice and verify ownership
        const invoice = await prisma.invoice.findFirst({
            where: { id: invoiceId, companyId, customerId },
            select: { id: true, invoiceNumber: true, metadata: true, status: true }
        });

        if (!invoice) {
            return { success: false, message: "Invoice not found or unauthorized" };
        }

        if (invoice.status === 'Paid') {
            return { success: false, message: "Invoice is already paid" };
        }

        // Store promise in metadata
        const existingMetadata = invoice.metadata || {};
        const paymentPromise = {
            promiseDate: promiseDateObj.toISOString(),
            promisedAt: new Date().toISOString(),
            notes: notes || null,
            status: 'pending', // pending, fulfilled, broken
        };

        const updatedInvoice = await prisma.invoice.update({
            where: { id: invoiceId },
            data: {
                metadata: {
                    ...existingMetadata,
                    paymentPromise,
                    lastCustomerAction: 'promise',
                    lastCustomerActionAt: new Date().toISOString(),
                }
            }
        });

        // Create audit log entry
        try {
            await prisma.auditLog.create({
                data: {
                    companyId,
                    action: 'payment_promise_created',
                    resource: 'invoice',
                    resourceId: invoiceId,
                    status: 'success',
                    metadata: { customerId, promiseDate: promiseDateObj.toISOString() }
                }
            });
        } catch (e) {
            logger.debug("Audit log creation skipped:", e.message);
        }

        // Send notifications
        try {
            // 1. Notify all Company Users (Admins/Members)
            const companyUsers = await prisma.companyUser.findMany({
                where: { companyId },
                select: { userId: true }
            });

            await Promise.all(companyUsers.map(user =>
                prisma.notification.create({
                    data: {
                        companyId,
                        userId: user.userId,
                        type: 'CUSTOM',
                        title: 'Payment Promise Created',
                        message: `Customer promised to pay Invoice ${invoice.invoiceNumber} by ${promiseDateObj.toLocaleDateString()}`,
                        actionUrl: `/invoices/${invoiceId}`,
                        referenceType: 'INVOICE',
                        referenceId: invoiceId,
                    }
                })
            ));

            // 2. Notify Customer
            await createCustomerNotification(customerId, companyId, {
                type: 'System',
                title: 'Payment Promise Recorded',
                message: `You've promised to pay Invoice ${invoice.invoiceNumber} by ${promiseDateObj.toLocaleDateString()}.`,
                relatedType: 'invoice',
                relatedId: invoiceId
            });
        } catch (notifErr) {
            logger.debug("Notifications failed:", notifErr.message);
        }

        // Pause any pending reminder schedules until promise date
        await pauseRemindersUntil(invoiceId, promiseDateObj);

        return {
            success: true,
            message: `Payment promised by ${promiseDateObj.toLocaleDateString()}`,
            data: {
                invoiceId,
                invoiceNumber: invoice.invoiceNumber,
                promiseDate: promiseDateObj,
            }
        };
    } catch (err) {
        logger.error("createPaymentPromise error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Customer snoozes reminder for X days
 */
export async function snoozeReminder(invoiceId, customerId, companyId, days) {
    try {
        const snoozeDays = parseInt(days) || 3;

        if (snoozeDays > CONFIG.MAX_SNOOZE_DAYS) {
            return {
                success: false,
                message: `Cannot snooze for more than ${CONFIG.MAX_SNOOZE_DAYS} days`
            };
        }

        const invoice = await prisma.invoice.findFirst({
            where: { id: invoiceId, companyId, customerId },
            select: { id: true, invoiceNumber: true, metadata: true, status: true }
        });

        if (!invoice) {
            return { success: false, message: "Invoice not found or unauthorized" };
        }

        if (invoice.status === 'Paid') {
            return { success: false, message: "Invoice is already paid" };
        }

        // Check snooze limit
        const existingMetadata = invoice.metadata || {};
        const snoozeCount = existingMetadata.snoozeCount || 0;

        if (snoozeCount >= CONFIG.SNOOZE_LIMIT_PER_INVOICE) {
            return {
                success: false,
                message: `Snooze limit reached (${CONFIG.SNOOZE_LIMIT_PER_INVOICE} times per invoice)`
            };
        }

        const snoozeUntil = new Date();
        snoozeUntil.setDate(snoozeUntil.getDate() + snoozeDays);

        await prisma.invoice.update({
            where: { id: invoiceId },
            data: {
                metadata: {
                    ...existingMetadata,
                    snoozeUntil: snoozeUntil.toISOString(),
                    snoozeCount: snoozeCount + 1,
                    lastSnoozedAt: new Date().toISOString(),
                    lastCustomerAction: 'snooze',
                    lastCustomerActionAt: new Date().toISOString(),
                }
            }
        });

        // Send notifications
        try {
            // 1. Notify all Company Users
            const companyUsers = await prisma.companyUser.findMany({
                where: { companyId },
                select: { userId: true }
            });

            await Promise.all(companyUsers.map(user =>
                prisma.notification.create({
                    data: {
                        companyId,
                        userId: user.userId,
                        type: 'CUSTOM',
                        title: 'Reminder Snoozed',
                        message: `Customer snoozed reminders for Invoice ${invoice.invoiceNumber} for ${snoozeDays} days.`,
                        actionUrl: `/invoices/${invoiceId}`,
                        referenceType: 'INVOICE',
                        referenceId: invoiceId,
                    }
                })
            ));

            // 2. Notify Customer
            await createCustomerNotification(customerId, companyId, {
                type: 'System',
                title: 'Reminders Snoozed',
                message: `Reminders for Invoice ${invoice.invoiceNumber} have been snoozed for ${snoozeDays} days.`,
                relatedType: 'invoice',
                relatedId: invoiceId
            });
        } catch (notifErr) {
            logger.debug("Notifications failed:", notifErr.message);
        }

        // Pause reminders
        await pauseRemindersUntil(invoiceId, snoozeUntil);

        return {
            success: true,
            message: `Reminders snoozed until ${snoozeUntil.toLocaleDateString()}`,
            data: {
                invoiceId,
                snoozeUntil,
                snoozesRemaining: CONFIG.SNOOZE_LIMIT_PER_INVOICE - snoozeCount - 1,
            }
        };
    } catch (err) {
        logger.error("snoozeReminder error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Customer raises dispute on invoice
 */
export async function raiseDispute(invoiceId, customerId, companyId, disputeData) {
    try {
        const { reason, details } = disputeData;

        if (!reason) {
            return { success: false, message: "Dispute reason is required" };
        }

        const invoice = await prisma.invoice.findFirst({
            where: { id: invoiceId, companyId, customerId },
            select: { id: true, invoiceNumber: true, metadata: true, status: true }
        });

        if (!invoice) {
            return { success: false, message: "Invoice not found or unauthorized" };
        }

        if (invoice.status === 'Paid') {
            return { success: false, message: "Cannot dispute a paid invoice" };
        }

        const existingMetadata = invoice.metadata || {};
        const dispute = {
            reason,
            details: details || null,
            raisedAt: new Date().toISOString(),
            status: 'open', // open, under_review, resolved, rejected
            resolvedAt: null,
            resolution: null,
        };

        await prisma.invoice.update({
            where: { id: invoiceId },
            data: {
                metadata: {
                    ...existingMetadata,
                    dispute,
                    lastCustomerAction: 'dispute',
                    lastCustomerActionAt: new Date().toISOString(),
                }
            }
        });

        // Pause all reminders for disputed invoice
        await cancelPendingReminders(invoiceId);

        // Create notifications
        try {
            // 1. Notify all Company Users
            const companyUsers = await prisma.companyUser.findMany({
                where: { companyId },
                select: { userId: true }
            });

            await Promise.all(companyUsers.map(user =>
                prisma.notification.create({
                    data: {
                        companyId,
                        userId: user.userId,
                        type: 'SYSTEM_ALERT',
                        title: 'Invoice Disputed',
                        message: `Customer disputed Invoice ${invoice.invoiceNumber}. Reason: ${reason}`,
                        actionUrl: `/invoices/${invoiceId}`,
                        actionLabel: 'Review Dispute',
                        referenceType: 'INVOICE',
                        referenceId: invoiceId,
                        priority: 'HIGH',
                    }
                })
            ));

            // 2. Notify Customer
            await createCustomerNotification(customerId, companyId, {
                type: 'System',
                title: 'Invoice Dispute Raised',
                message: `You've raised a dispute for Invoice ${invoice.invoiceNumber}. The company has been notified.`,
                relatedType: 'invoice',
                relatedId: invoiceId
            });
        } catch (e) {
            logger.debug("Notification creation skipped:", e.message);
        }

        return {
            success: true,
            message: "Dispute raised successfully. Our team will review and respond.",
            data: {
                invoiceId,
                invoiceNumber: invoice.invoiceNumber,
                disputeStatus: 'open',
            }
        };
    } catch (err) {
        logger.error("raiseDispute error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Get customer self-service status for an invoice
 */
export async function getInvoiceSelfServiceStatus(invoiceId, customerId, companyId) {
    try {
        const invoice = await prisma.invoice.findFirst({
            where: { id: invoiceId, companyId, customerId },
            select: {
                id: true,
                invoiceNumber: true,
                metadata: true,
                status: true,
                totalAmount: true,
                paidAmount: true,
                dueDate: true,
            }
        });

        if (!invoice) {
            return { success: false, message: "Invoice not found or unauthorized" };
        }

        const metadata = invoice.metadata || {};

        return {
            success: true,
            data: {
                invoice: {
                    id: invoice.id,
                    invoiceNumber: invoice.invoiceNumber,
                    status: invoice.status,
                    totalAmount: invoice.totalAmount,
                    balanceDue: invoice.totalAmount - (invoice.paidAmount || 0),
                    dueDate: invoice.dueDate,
                },
                selfService: {
                    paymentPromise: metadata.paymentPromise || null,
                    snooze: metadata.snoozeUntil ? {
                        until: metadata.snoozeUntil,
                        count: metadata.snoozeCount || 0,
                        remaining: CONFIG.SNOOZE_LIMIT_PER_INVOICE - (metadata.snoozeCount || 0),
                    } : null,
                    dispute: metadata.dispute || null,
                    lastAction: metadata.lastCustomerAction || null,
                    lastActionAt: metadata.lastCustomerActionAt || null,
                },
                options: {
                    canPromise: invoice.status !== 'Paid' && !metadata.paymentPromise,
                    canSnooze: invoice.status !== 'Paid' && (metadata.snoozeCount || 0) < CONFIG.SNOOZE_LIMIT_PER_INVOICE,
                    canDispute: invoice.status !== 'Paid' && !metadata.dispute,
                    maxSnoozeDays: CONFIG.MAX_SNOOZE_DAYS,
                    maxPromiseDays: CONFIG.MAX_PROMISE_DAYS,
                },
            }
        };
    } catch (err) {
        logger.error("getInvoiceSelfServiceStatus error:", err);
        return { success: false, message: err.message };
    }
}

// Helper functions
async function pauseRemindersUntil(invoiceId, until) {
    try {
        // Reschedule pending reminders to after the pause date
        await prisma.invoiceReminderSchedule.updateMany({
            where: {
                invoiceId,
                status: 'Pending',
                scheduledAt: { lt: until }
            },
            data: {
                scheduledAt: until,
                status: 'Pending',
            }
        });
    } catch (e) {
        logger.debug("pauseRemindersUntil error:", e.message);
    }
}

async function cancelPendingReminders(invoiceId) {
    try {
        await prisma.invoiceReminderSchedule.updateMany({
            where: {
                invoiceId,
                status: 'Pending',
            },
            data: {
                status: 'Cancelled',
                errorMessage: 'Invoice disputed by customer'
            }
        });
    } catch (e) {
        logger.debug("cancelPendingReminders error:", e.message);
    }
}

export default {
    createPaymentPromise,
    snoozeReminder,
    raiseDispute,
    getInvoiceSelfServiceStatus,
    CONFIG,
};
