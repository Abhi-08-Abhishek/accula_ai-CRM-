// src/services/notification/notificationService.js
// Enhanced Multi-Tenant Notification Service - Production Grade
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { getSocketIO, emitToUser, broadcastToCompany } from "./socketService.js";
import {
    ensurePreferencesExist,
    resetPreferencesToDefaults,
    bulkUpdatePreferences,
} from "./preferenceInitializer.js";
import { rateLimiter } from "./rateLimiter.js";
import { retryService } from "./retryService.js";
import { notificationMetrics } from "./notificationMetrics.js";
import { emailTemplateService } from "../email/emailTemplateService.js";
import transporter from "../../config/admin/email.js";
import { whatsAppNotificationService } from "../whatsapp/WhatsAppNotificationService.js";


export {
    ensurePreferencesExist,
    resetPreferencesToDefaults,
    bulkUpdatePreferences,
    rateLimiter,
};

const logger = createLogger("notificationService");

// ============================================================
// NOTIFICATION TYPES & CATEGORIES MAPPING
// ============================================================

const TYPE_CATEGORY_MAP = {
    // Billing
    INVOICE_CREATED: "BILLING",
    INVOICE_SENT: "BILLING",
    INVOICE_VIEWED: "BILLING",
    INVOICE_PAID: "BILLING",
    INVOICE_PARTIAL_PAYMENT: "BILLING",
    INVOICE_OVERDUE: "BILLING",
    INVOICE_REMINDER_SENT: "BILLING",
    INVOICE_CANCELLED: "BILLING",

    // Payments
    PAYMENT_RECEIVED: "PAYMENTS",
    PAYMENT_FAILED: "PAYMENTS",
    PAYMENT_REFUNDED: "PAYMENTS",
    PAYMENT_RETRY_SCHEDULED: "PAYMENTS",

    // Sales Order
    SALES_ORDER_CREATED: "BILLING",
    SALES_ORDER_CONFIRMED: "BILLING",
    SALES_ORDER_CONVERTED: "BILLING",

    // Shipments / Logistics
    SHIPMENT_UPDATE: "SHIPMENTS",

    // Customers
    CUSTOMER_ADDED: "CUSTOMERS",
    CUSTOMER_UPDATED: "CUSTOMERS",
    CUSTOMER_PORTAL_ACCESS: "CUSTOMERS",
    CUSTOMER_PROFILE_UPDATED: "CUSTOMERS",
    CUSTOMER_TICKET_CREATED: "CUSTOMERS",
    CUSTOMER_TICKET_REPLIED: "CUSTOMERS",
    CUSTOMER_CONTRACT_ACKNOWLEDGED: "CUSTOMERS",
    CUSTOMER_DOCUMENT_UPLOADED: "CUSTOMERS",

    // Vendors
    VENDOR_ADDED: "VENDORS",
    VENDOR_PO_SENT: "VENDORS",
    VENDOR_PO_ACCEPTED: "VENDORS",
    VENDOR_PO_DECLINED: "VENDORS",
    VENDOR_PO_UPDATED: "VENDORS",
    VENDOR_BILL_RECEIVED: "VENDORS",
    VENDOR_BILL_ACKNOWLEDGED: "VENDORS",
    VENDOR_BILL_DISPUTED: "VENDORS",
    VENDOR_DOCUMENT_UPLOADED: "VENDORS",
    VENDOR_SHIPMENT_CREATED: "VENDORS",
    VENDOR_SHIPMENT_UPDATED: "VENDORS",
    VENDOR_PROFILE_UPDATED: "VENDORS",
    VENDOR_CONTRACT_ACKNOWLEDGED: "VENDORS",

    // Team
    TEAM_MEMBER_ADDED: "TEAM",
    TEAM_MEMBER_REMOVED: "TEAM",
    TEAM_ROLE_CHANGED: "TEAM",
    TEAM_PERMISSION_UPDATED: "TEAM",

    // Documents
    DOCUMENT_EXPIRING: "DOCUMENTS",
    DOCUMENT_EXPIRED: "DOCUMENTS",
    DOCUMENT_UPLOADED: "DOCUMENTS",

    // Security
    SECURITY_LOGIN_NEW_DEVICE: "SECURITY",
    SECURITY_PASSWORD_CHANGED: "SECURITY",
    SECURITY_2FA_ENABLED: "SECURITY",
    SECURITY_2FA_DISABLED: "SECURITY",
    SECURITY_API_KEY_CREATED: "SECURITY",

    // Subscription
    SUBSCRIPTION_CREATED: "SUBSCRIPTION",
    SUBSCRIPTION_RENEWED: "SUBSCRIPTION",
    SUBSCRIPTION_EXPIRING: "SUBSCRIPTION",
    SUBSCRIPTION_EXPIRED: "SUBSCRIPTION",
    SUBSCRIPTION_CANCELLED: "SUBSCRIPTION",
    SUBSCRIPTION_UPGRADED: "SUBSCRIPTION",
    SUBSCRIPTION_DOWNGRADED: "SUBSCRIPTION",

    // Reports
    DAILY_DIGEST_READY: "REPORTS",
    WEEKLY_REPORT_READY: "REPORTS",
    MONTHLY_REPORT_READY: "REPORTS",
    CASH_FLOW_ALERT: "REPORTS",
    BUDGET_WARNING: "REPORTS",
    BUDGET_EXCEEDED: "REPORTS",

    // System
    SYSTEM_ALERT: "SYSTEM",
    SYSTEM_MAINTENANCE: "SYSTEM",
    SYSTEM_UPDATE: "SYSTEM",
    WELCOME_MESSAGE: "SYSTEM",
    ONBOARDING_STEP: "SYSTEM",
    APPROVAL_REMINDER: "TEAM",
    APPROVAL_SUMMARY_REMINDER: "TEAM",
    BUSINESS_ANOMALY: "REPORTS",
    CUSTOM: "GENERAL",
    BROADCAST: "GENERAL",
};

// Default priority by type
const TYPE_PRIORITY_MAP = {
    PAYMENT_FAILED: "URGENT",
    INVOICE_OVERDUE: "HIGH",
    SECURITY_LOGIN_NEW_DEVICE: "HIGH",
    SUBSCRIPTION_EXPIRED: "URGENT",
    SUBSCRIPTION_EXPIRING: "HIGH",
    BUDGET_EXCEEDED: "HIGH",
    VENDOR_BILL_DISPUTED: "HIGH",
};

/**
 * Create a new notification with multi-channel delivery
 * Simplified version - removes rate limiting and complex delivery logs
 * @param {Object} params
 * @returns {Promise<Object>} Created notification
 */
export async function createNotification({
    companyId,
    userId = null,
    employeeId = null,
    vendorId = null,
    customerId = null,
    type,
    title,
    message,
    priority = null,
    data = null,
    actionUrl = null,
    actionLabel = null,
    referenceType = null,
    referenceId = null,
    sendEmail = false,
    sendPush = false,
    sendSms = false,
    sendWhatsApp = false,
    source = null,
}) {
    try {
        // 1. Validate required fields
        if (!companyId) throw new Error("companyId is required");
        if (!userId && !employeeId && !vendorId && !customerId) throw new Error("Either userId, employeeId, vendorId, or customerId is required");

        // 2. Map category and priority
        const category = TYPE_CATEGORY_MAP[type] || "GENERAL";
        const finalPriority = priority || TYPE_PRIORITY_MAP[type] || "NORMAL";

        // Special handling for vendors (skip preferences for now if not existing)
        if (vendorId) {
            // Map standard type to VendorNotificationType enum if needed
            const validVendorTypes = ["PO_ISSUED", "PO_UPDATED", "PO_CANCELLED", "BILL_PAID", "BILL_PARTIAL_PAID", "DOCUMENT_APPROVED", "DOCUMENT_REJECTED", "GENERAL"];
            const vendorType = validVendorTypes.includes(type) ? type : "GENERAL";

            const notification = await prisma.vendorNotification.create({
                data: {
                    vendorId,
                    companyId,
                    type: vendorType,
                    title,
                    message,
                    data,
                    referenceType,
                    referenceId,
                    actionUrl,
                },
            });

            // Real-time notification via Socket.IO
            emitNotification(notification, companyId, null, null, vendorId);

            if (sendWhatsApp) {
                const whatsappResult = await whatsAppNotificationService.sendNotification({
                    companyId,
                    vendorId,
                    title,
                    message,
                    type: vendorType,
                    data
                });

                if (whatsappResult && !whatsappResult.success && whatsappResult.reason === "WHATSAPP_DISCONNECTED") {
                    _notifyAdminOfWhatsAppDisconnection(companyId);
                }
            }


            // Email notification if requested (multi-tenant)
            if (sendEmail) {
                sendPortalNotificationEmail({
                    companyId,
                    vendorId,
                    title,
                    message,
                    type: vendorType,
                    actionUrl
                }).catch(err => logger.warn(`Vendor email notification failed: ${err.message}`));
            }

            notificationMetrics.increment("notificationsSent");
            return notification;
        }

        // Special handling for customers
        if (customerId) {
            // Map standard type to CustomerNotificationType enum if needed
            const validCustomerTypes = ["InvoiceSent", "InvoiceReminder", "PaymentReceived", "PaymentConfirmed", "EstimateSent", "CreditNoteIssued", "System"];
            let customerType = validCustomerTypes.includes(type) ? type : "System";

            // Map common security types to System
            if (type === "SECURITY_LOGIN_NEW_DEVICE") customerType = "System";

            const notification = await prisma.customerNotification.create({
                data: {
                    customerId,
                    companyId,
                    type: customerType,
                    title,
                    message,
                    relatedType: referenceType,
                    relatedId: referenceId,
                },
            });

            // Real-time notification via Socket.IO
            emitNotification(notification, companyId, null, null, null, customerId);

            if (sendWhatsApp) {
                const whatsappResult = await whatsAppNotificationService.sendNotification({
                    companyId,
                    customerId,
                    title,
                    message,
                    type: customerType,
                    data
                });

                if (whatsappResult && !whatsappResult.success && whatsappResult.reason === "WHATSAPP_DISCONNECTED") {
                    _notifyAdminOfWhatsAppDisconnection(companyId);
                }
            }


            // Email notification if requested (multi-tenant)
            if (sendEmail) {
                sendPortalNotificationEmail({
                    companyId,
                    customerId,
                    title,
                    message,
                    type: customerType,
                    actionUrl
                }).catch(err => logger.warn(`Customer email notification failed: ${err.message}`));
            }

            notificationMetrics.increment("notificationsSent");
            return notification;
        }

        // 3. Check Preferences (SaaS specific: respect user choice)
        const prefs = await getUserPreferences({ companyId, userId, employeeId, notificationType: type });
        if (!prefs.inAppEnabled && !sendEmail && !sendPush && !sendSms && !sendWhatsApp) {
            logger.info(`Notification ${type} suppressed by preferences for user ${userId || employeeId}`);
            return null;
        }

        // 4. Rate Limiting (Tenant protection)
        const limitCheck = rateLimiter.checkUserLimit({ companyId, userId, employeeId, priority: finalPriority });
        if (!limitCheck.allowed) {
            logger.warn(`Rate limit exceeded for ${userId || employeeId}: ${limitCheck.reason}`);
            notificationMetrics.increment("rateLimitBlocked");
            return null;
        }

        // 5. Create Database Record
        const notification = await prisma.notification.create({
            data: {
                companyId,
                userId,
                employeeId,
                targetType: userId ? "USER" : "EMPLOYEE",
                type,
                category,
                priority: finalPriority,
                title,
                message,
                data,
                actionUrl,
                actionLabel,
                referenceType,
                referenceId,
                inAppDelivered: prefs.inAppEnabled,
            },
        });

        // 6. Real-time delivery
        if (prefs.inAppEnabled) {
            emitNotification(notification, companyId, userId, employeeId);
            await createDeliveryLog(notification.id, "IN_APP", "DELIVERED");
        }

        // 7. Multi-channel delivery (Email/Push/SMS)
        const channels = [];
        if (sendEmail && prefs.emailEnabled) channels.push("EMAIL");
        if (sendPush && prefs.pushEnabled) channels.push("PUSH");
        if (sendSms && prefs.smsEnabled) channels.push("SMS");
        if (sendWhatsApp && prefs.whatsappEnabled) channels.push("WHATSAPP");

        for (const channel of channels) {
            try {
                await createDeliveryLog(notification.id, channel, "PENDING");

                // Immediate delivery attempt
                let delivered = false;
                if (channel === "WHATSAPP") {
                    const result = await whatsAppNotificationService.sendNotification({
                        companyId,
                        userId,
                        employeeId,
                        title,
                        message,
                        type,
                        data
                    });
                    delivered = result.success;

                    if (!delivered && result.reason === "WHATSAPP_DISCONNECTED") {
                        _notifyAdminOfWhatsAppDisconnection(companyId);
                    }
                }

                if (delivered) {
                    await prisma.notificationDeliveryLog.updateMany({
                        where: { notificationId: notification.id, channel },
                        data: { status: "DELIVERED", deliveredAt: new Date() }
                    });
                } else {
                    // Schedule retry if failed or not handled immediately
                    retryService.scheduleRetry({ notificationId: notification.id, channel });
                }
            } catch (err) {
                logger.error(`Failed to initiate ${channel} delivery for ${notification.id}`, err);
                await createDeliveryLog(notification.id, channel, "FAILED");
                retryService.scheduleRetry({ notificationId: notification.id, channel });
            }
        }


        // 8. Record metrics
        rateLimiter.recordNotification({ companyId, userId, employeeId, priority: finalPriority });
        notificationMetrics.increment("notificationsSent");

        return notification;
    } catch (error) {
        logger.error("Error creating notification:", error);
        notificationMetrics.increment("notificationsFailed");
        throw error;
    }
}


/**
 * Create a delivery log entry
 */
async function createDeliveryLog(notificationId, channel, status) {
    return prisma.notificationDeliveryLog.create({
        data: {
            notificationId,
            channel,
            status,
        },
    });
}

/**
 * Emit notification via Socket.IO
 */
function emitNotification(notification, companyId, userId, employeeId, vendorId, customerId) {
    const io = getSocketIO();
    if (!io) {
        logger.warn("Socket.IO not initialized, skipping real-time emit");
        return;
    }

    try {
        emitToUser({
            companyId,
            userId,
            employeeId,
            vendorId,
            customerId,
            event: "new_notification",
            data: notification,
        });
    } catch (error) {
        logger.error("Error emitting notification:", error);
    }
}

/**
 * Send email notification to portal users (vendors/customers)
 * Multi-tenant: Uses company email settings and templates
 * @param {Object} params
 */
async function sendPortalNotificationEmail({ companyId, vendorId, customerId, title, message, type, actionUrl }) {
    try {
        // Get recipient email based on portal type
        let recipientEmail = null;
        let recipientName = null;

        if (vendorId) {
            const vendorAccess = await prisma.vendorPortalAccess.findFirst({
                where: { vendorId, companyId, isActive: true },
                include: { vendor: { select: { name: true } } }
            });
            if (vendorAccess?.email) {
                recipientEmail = vendorAccess.email;
                recipientName = vendorAccess.vendor?.name || "Vendor";
            }
        } else if (customerId) {
            const customerAccess = await prisma.customerPortalAccess.findFirst({
                where: { customerId, companyId, isActive: true },
                include: { customer: { select: { name: true } } }
            });
            if (customerAccess?.email) {
                recipientEmail = customerAccess.email;
                recipientName = customerAccess.customer?.name || "Customer";
            }
        }

        if (!recipientEmail) {
            logger.debug(`No active portal email for ${vendorId ? 'vendor' : 'customer'} - skipping email notification`);
            return null;
        }

        // Get company details for branding
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { name: true, email: true }
        });

        // Build email HTML using existing patterns
        const emailHtml = `
            <div style="font-family: system-ui, -apple-system, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
                <div style="background: linear-gradient(135deg, #4F46E5 0%, #7C3AED 100%); padding: 20px; border-radius: 12px 12px 0 0; text-align: center;">
                    <h2 style="color: white; margin: 0; font-size: 18px;">${company?.name || "Notification"}</h2>
                </div>
                <div style="background: #ffffff; padding: 24px; border: 1px solid #e5e7eb; border-top: none;">
                    <h3 style="color: #1f2937; margin: 0 0 12px;">${title}</h3>
                    <p style="color: #4b5563; line-height: 1.6; margin: 0 0 20px;">${message}</p>
                    ${actionUrl ? `
                        <a href="${actionUrl}" style="display: inline-block; background: #4F46E5; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: 500;">
                            View Details
                        </a>
                    ` : ""}
                </div>
                <div style="background: #f9fafb; padding: 16px; border-radius: 0 0 12px 12px; text-align: center; border: 1px solid #e5e7eb; border-top: none;">
                    <p style="color: #9ca3af; font-size: 12px; margin: 0;">
                        You received this email because you have an active account with ${company?.name || "our service"}.
                    </p>
                </div>
            </div>
        `;

        // Send email using existing transporter
        await transporter.sendMail({
            from: process.env.EMAIL_FROM || company?.email || "Accula <noreply@accula.in>",
            to: recipientEmail,
            subject: title,
            html: emailHtml
        });

        logger.info(`Portal email notification sent to ${recipientEmail} | Type: ${type}`);
        notificationMetrics.increment("portalEmailsSent");
        return { success: true, recipient: recipientEmail };

    } catch (error) {
        logger.error(`Portal email notification failed: ${error.message}`);
        notificationMetrics.increment("portalEmailsFailed");
        return null;
    }
}

// ============================================================
// BROADCAST NOTIFICATIONS
// ============================================================

/**
 * Broadcast notification to all users/employees in a company
 */
export async function broadcastNotification({
    companyId,
    type = "BROADCAST",
    title,
    message,
    priority = "NORMAL",
    data = null,
    actionUrl = null,
    targetType = "ALL", // ALL, USERS, EMPLOYEES, VENDORS, CUSTOMERS
    sendWhatsApp = false,
}) {
    try {
        if (!companyId) {
            throw new Error("companyId is required for broadcasting");
        }

        const notifications = [];

        // Get all users if targeting users
        if (targetType === "ALL" || targetType === "USERS") {
            const companyUsers = await prisma.companyUser.findMany({
                where: { companyId },
                select: { userId: true },
            });

            for (const { userId } of companyUsers) {
                const notification = await createNotification({
                    companyId,
                    userId,
                    type,
                    title,
                    message,
                    priority,
                    data,
                    actionUrl,
                    source: "broadcast",
                    sendWhatsApp,
                });
                notifications.push(notification);
            }
        }

        // Get all employees if targeting employees
        if (targetType === "ALL" || targetType === "EMPLOYEES") {
            const employees = await prisma.employee.findMany({
                where: { companyId },
                select: { id: true },
            });

            for (const { id: employeeId } of employees) {
                const notification = await createNotification({
                    companyId,
                    employeeId,
                    type,
                    title,
                    message,
                    priority,
                    data,
                    actionUrl,
                    source: "broadcast",
                    sendWhatsApp,
                });
                notifications.push(notification);
            }
        }

        // Get all vendors if targeting vendors
        if (targetType === "VENDORS") {
            const vendors = await prisma.vendor.findMany({
                where: { companyId },
                select: { id: true },
            });

            for (const { id: vendorId } of vendors) {
                const notification = await createNotification({
                    companyId,
                    vendorId,
                    type: "GENERAL",
                    title,
                    message,
                    priority,
                    data,
                    actionUrl,
                    source: "broadcast",
                    sendWhatsApp,
                });
                notifications.push(notification);
            }
        }

        // Get all customers if targeting customers
        if (targetType === "CUSTOMERS") {
            const customers = await prisma.customer.findMany({
                where: { companyId },
                select: { id: true },
            });

            for (const { id: customerId } of customers) {
                const notification = await createNotification({
                    companyId,
                    customerId,
                    type: "System",
                    title,
                    message,
                    priority,
                    data,
                    actionUrl,
                    source: "broadcast",
                    sendWhatsApp,
                });
                notifications.push(notification);
            }
        }

        logger.info(`Broadcast sent: ${notifications.length} notifications | Company: ${companyId} | Target: ${targetType}`);

        return { count: notifications.length, notifications };
    } catch (error) {
        logger.error("Error broadcasting notification:", error);
        throw error;
    }
}

// ============================================================
// GET NOTIFICATIONS
// ============================================================

/**
 * Get notifications for a user/employee with pagination
 */
export async function getNotifications({
    companyId,
    userId = null,
    employeeId = null,
    page = 1,
    limit = 20,
    unreadOnly = false,
    category = null,
    includeArchived = false,
}) {
    try {
        if (!companyId) {
            throw new Error("companyId is required");
        }

        const where = {
            companyId,
            ...(userId && { userId }),
            ...(employeeId && { employeeId }),
            ...(unreadOnly && { isRead: false }),
            ...(category && { category }),
            ...(!includeArchived && { isArchived: false }),
            // Filter out scheduled notifications that haven't been triggered yet
            OR: [
                { scheduledFor: null },
                { scheduledFor: { lte: new Date() } },
            ],
        };

        const [notifications, total] = await Promise.all([
            prisma.notification.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: (page - 1) * limit,
                take: limit,
                include: {
                    deliveryLogs: true,
                },
            }),
            prisma.notification.count({ where }),
        ]);

        return {
            notifications,
            pagination: {
                page,
                limit,
                total,
                pages: Math.ceil(total / limit),
            },
        };
    } catch (error) {
        logger.error("Error fetching notifications:", error);
        throw error;
    }
}

/**
 * Get unread notification count
 */
export async function getUnreadCount({ companyId, userId = null, employeeId = null }) {
    try {
        if (!companyId) {
            throw new Error("companyId is required");
        }

        return await prisma.notification.count({
            where: {
                companyId,
                ...(userId && { userId }),
                ...(employeeId && { employeeId }),
                isRead: false,
                isArchived: false,
            },
        });
    } catch (error) {
        logger.error("Error getting unread count:", error);
        throw error;
    }
}

/**
 * Get notification by ID
 */
export async function getNotificationById({ notificationId, companyId }) {
    try {
        return await prisma.notification.findFirst({
            where: {
                id: notificationId,
                companyId,
            },
            include: {
                deliveryLogs: true,
            },
        });
    } catch (error) {
        logger.error("Error getting notification:", error);
        throw error;
    }
}

// ============================================================
// UPDATE NOTIFICATIONS
// ============================================================

/**
 * Mark a notification as read
 */
export async function markAsRead({ notificationId, companyId }) {
    try {
        const notification = await prisma.notification.update({
            where: {
                id: notificationId,
                companyId,
            },
            data: {
                isRead: true,
                readAt: new Date(),
            },
        });

        return notification;
    } catch (error) {
        logger.error("Error marking notification as read:", error);
        throw error;
    }
}

/**
 * Mark all notifications as read
 */
export async function markAllAsRead({ companyId, userId = null, employeeId = null }) {
    try {
        if (!companyId) {
            throw new Error("companyId is required");
        }

        const result = await prisma.notification.updateMany({
            where: {
                companyId,
                ...(userId && { userId }),
                ...(employeeId && { employeeId }),
                isRead: false,
            },
            data: {
                isRead: true,
                readAt: new Date(),
            },
        });

        return { updated: result.count };
    } catch (error) {
        logger.error("Error marking all notifications as read:", error);
        throw error;
    }
}

/**
 * Archive a notification
 */
export async function archiveNotification({ notificationId, companyId }) {
    try {
        return await prisma.notification.update({
            where: {
                id: notificationId,
                companyId,
            },
            data: {
                isArchived: true,
                archivedAt: new Date(),
            },
        });
    } catch (error) {
        logger.error("Error archiving notification:", error);
        throw error;
    }
}

/**
 * Delete a notification
 */
export async function deleteNotification({ notificationId, companyId }) {
    try {
        return await prisma.notification.delete({
            where: {
                id: notificationId,
                companyId,
            },
        });
    } catch (error) {
        logger.error("Error deleting notification:", error);
        throw error;
    }
}

// ============================================================
// USER PREFERENCES
// ============================================================

/**
 * Get user notification preferences
 */
export async function getUserPreferences({ companyId, userId = null, employeeId = null, notificationType = null }) {
    try {
        if (!companyId) {
            // Return defaults if no companyId
            return {
                inAppEnabled: true,
                emailEnabled: true,
                pushEnabled: false,
                smsEnabled: false,
                whatsappEnabled: false,
            };
        }

        const where = {
            companyId,
            ...(userId && { userId }),
            ...(employeeId && { employeeId }),
            ...(notificationType && { notificationType }),
        };

        const preference = await prisma.notificationPreference.findFirst({ where });

        // Return preference or defaults
        return preference || {
            inAppEnabled: true,
            emailEnabled: true,
            pushEnabled: false,
            smsEnabled: false,
            whatsappEnabled: false,
        };
    } catch (error) {
        logger.error("Error fetching preferences:", error);
        return {
            inAppEnabled: true,
            emailEnabled: true,
            pushEnabled: false,
            smsEnabled: false,
            whatsappEnabled: false,
        };
    }
}

/**
 * Get all preferences for a user (with lazy initialization)
 * Ensures all notification type preferences exist before returning
 */
export async function getPreferences({ companyId, userId = null, employeeId = null }) {
    try {
        if (!companyId) {
            return [];
        }

        // Lazy initialization - ensure all preferences exist
        await ensurePreferencesExist({ companyId, userId, employeeId });

        // Now fetch all preferences from database
        return await prisma.notificationPreference.findMany({
            where: {
                companyId,
                ...(userId && { userId }),
                ...(employeeId && { employeeId }),
            },
            orderBy: { notificationType: "asc" },
        });
    } catch (error) {
        logger.error("Error fetching all preferences:", error);
        throw error;
    }
}

/**
 * Update notification preference
 */
export async function updatePreference({
    companyId,
    userId = null,
    employeeId = null,
    notificationType,
    inAppEnabled = true,
    emailEnabled = true,
    pushEnabled = false,
    smsEnabled = false,
    emailDigest = "INSTANT",
    quietHoursStart = null,
    quietHoursEnd = null,
    timezone = "Asia/Kolkata",
}) {
    try {
        if (!companyId) {
            throw new Error("companyId is required");
        }

        const category = TYPE_CATEGORY_MAP[notificationType] || "GENERAL";

        // Build unique where clause based on user type
        const uniqueWhere = userId
            ? { companyId_userId_notificationType: { companyId, userId, notificationType } }
            : { companyId_employeeId_notificationType: { companyId, employeeId, notificationType } };

        return await prisma.notificationPreference.upsert({
            where: uniqueWhere,
            update: {
                inAppEnabled,
                emailEnabled,
                pushEnabled,
                smsEnabled,
                emailDigest,
                quietHoursStart,
                quietHoursEnd,
                timezone,
            },
            create: {
                companyId,
                userId,
                employeeId,
                notificationType,
                category,
                inAppEnabled,
                emailEnabled,
                pushEnabled,
                smsEnabled,
                emailDigest,
                quietHoursStart,
                quietHoursEnd,
                timezone,
            },
        });
    } catch (error) {
        logger.error("Error updating preference:", error);
        throw error;
    }
}

// ============================================================
// CLEANUP & MAINTENANCE
// ============================================================

/**
 * Clean up expired notifications
 */
export async function cleanupExpiredNotifications() {
    try {
        const result = await prisma.notification.deleteMany({
            where: {
                expiresAt: {
                    lt: new Date(),
                },
            },
        });

        logger.info(`Cleaned up ${result.count} expired notifications`);
        return { deleted: result.count };
    } catch (error) {
        logger.error("Error cleaning up expired notifications:", error);
        throw error;
    }
}

/**
 * Get notification statistics for a company
 */
export async function getNotificationStats({ companyId }) {
    try {
        const [total, unread, byCategory, byType] = await Promise.all([
            prisma.notification.count({ where: { companyId } }),
            prisma.notification.count({ where: { companyId, isRead: false } }),
            prisma.notification.groupBy({
                by: ["category"],
                where: { companyId },
                _count: true,
            }),
            prisma.notification.groupBy({
                by: ["type"],
                where: { companyId },
                _count: true,
                orderBy: { _count: { type: "desc" } },
                take: 10,
            }),
        ]);

        return {
            total,
            unread,
            readRate: total > 0 ? ((total - unread) / total * 100).toFixed(1) : 0,
            byCategory: byCategory.reduce((acc, item) => {
                acc[item.category] = item._count;
                return acc;
            }, {}),
            topTypes: byType,
        };
    } catch (error) {
        logger.error("Error getting notification stats:", error);
        throw error;
    }
}

/**
 * Notify company admin if WhatsApp is disconnected during a delivery attempt
 */
async function _notifyAdminOfWhatsAppDisconnection(companyId) {
    try {
        // Find Company Owner/Admin
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { createdById: true }
        });

        if (!company?.createdById) return;

        // Check if we already sent a disconnection alert in the last 1 hour
        const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
        const existingAlert = await prisma.notification.findFirst({
            where: {
                companyId,
                userId: company.createdById,
                type: "SYSTEM_WHATSAPP_DISCONNECTED",
                createdAt: { gte: oneHourAgo }
            }
        });

        if (existingAlert) {
            logger.debug(`Skipping WhatsApp disconnection alert for company ${companyId}: recently sent.`);
            return;
        }

        // Create the system alert
        await createNotificationInternal({
            companyId,
            userId: company.createdById,
            type: "SYSTEM_WHATSAPP_DISCONNECTED",
            title: "⚠️ WhatsApp Disconnected",
            message: "Your WhatsApp Multi-Device session is disconnected. Outbound notifications will fail until you reconnect.",
            priority: "HIGH",
            sendWhatsApp: false, // Don't try sending WhatsApp for a WhatsApp error!
            sendEmail: true
        });

        logger.info(`Triggered WhatsApp disconnection alert for admin of company ${companyId}`);
    } catch (error) {
        logger.error(`Failed to trigger WhatsApp disconnection alert: ${error.message}`);
    }
}

/**
 * Internal version of createNotification to avoid recursion
 */
async function createNotificationInternal(params) {
    // Basic creation logic without the WhatsApp disconnection check hook
    const { companyId, userId, type, title, message, priority, sendEmail } = params;
    const notification = await prisma.notification.create({
        data: {
            companyId,
            userId,
            type,
            title,
            message,
            priority: priority || "NORMAL",
            category: "SYSTEM",
            targetType: "USER"
        }
    });

    emitNotification(notification, companyId, userId);

    if (sendEmail) {
        // Logic for simple email if needed, or skip for now
    }

    return notification;
}

export default {
    createNotification,
    broadcastNotification,
    getNotifications,
    getUnreadCount,
    getNotificationById,
    markAsRead,
    markAllAsRead,
    archiveNotification,
    deleteNotification,
    getUserPreferences,
    getPreferences,
    updatePreference,
    cleanupExpiredNotifications,
    getNotificationStats,
    resetPreferencesToDefaults,
    bulkUpdatePreferences,
    TYPE_CATEGORY_MAP,
    TYPE_PRIORITY_MAP,
};
