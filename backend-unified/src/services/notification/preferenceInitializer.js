// src/services/notification/preferenceInitializer.js
// Production-Grade Preference Initialization for Multi-Tenant SaaS
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("preferenceInitializer");

// ============================================================
// DEFAULT PREFERENCES MATRIX
// Production-grade defaults for all notification types
// ============================================================

export const DEFAULT_PREFERENCES = {
    // Invoice notifications - high visibility
    INVOICE_CREATED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    INVOICE_SENT: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    INVOICE_VIEWED: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    INVOICE_PAID: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    INVOICE_PARTIAL_PAYMENT: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    INVOICE_OVERDUE: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: true },
    INVOICE_REMINDER_SENT: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    INVOICE_CANCELLED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },

    // Payment notifications - critical
    PAYMENT_RECEIVED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    PAYMENT_FAILED: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: true },
    PAYMENT_REFUNDED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    PAYMENT_RETRY_SCHEDULED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },

    // Customer notifications
    CUSTOMER_ADDED: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    CUSTOMER_UPDATED: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    CUSTOMER_PORTAL_ACCESS: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },

    // Vendor notifications
    VENDOR_ADDED: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    VENDOR_PO_SENT: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    VENDOR_PO_ACCEPTED: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: true },
    VENDOR_PO_DECLINED: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: true },
    VENDOR_BILL_RECEIVED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },

    // Team notifications
    TEAM_MEMBER_ADDED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    TEAM_MEMBER_REMOVED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    TEAM_ROLE_CHANGED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    TEAM_PERMISSION_UPDATED: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },

    // Document notifications
    DOCUMENT_EXPIRING: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: false },
    DOCUMENT_EXPIRED: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: false },
    DOCUMENT_UPLOADED: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },

    // Security notifications - always email
    SECURITY_LOGIN_NEW_DEVICE: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: true },
    SECURITY_PASSWORD_CHANGED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    SECURITY_2FA_ENABLED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    SECURITY_2FA_DISABLED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    SECURITY_API_KEY_CREATED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },

    // Subscription notifications - critical
    SUBSCRIPTION_CREATED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    SUBSCRIPTION_RENEWED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    SUBSCRIPTION_EXPIRING: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: false },
    SUBSCRIPTION_EXPIRED: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: false },
    SUBSCRIPTION_CANCELLED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    SUBSCRIPTION_UPGRADED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    SUBSCRIPTION_DOWNGRADED: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },

    // Report notifications
    DAILY_DIGEST_READY: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    WEEKLY_REPORT_READY: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    MONTHLY_REPORT_READY: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    CASH_FLOW_ALERT: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: true },
    BUDGET_WARNING: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    BUDGET_EXCEEDED: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: true },

    // System notifications
    SYSTEM_ALERT: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    SYSTEM_MAINTENANCE: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    SYSTEM_UPDATE: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    WELCOME_MESSAGE: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    ONBOARDING_STEP: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },

    // Proactive AI
    APPROVAL_REMINDER: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    APPROVAL_SUMMARY_REMINDER: { inAppEnabled: true, emailEnabled: true, pushEnabled: false, smsEnabled: false, whatsappEnabled: true },
    BUSINESS_ANOMALY: { inAppEnabled: true, emailEnabled: true, pushEnabled: true, smsEnabled: false, whatsappEnabled: true },

    // Generic
    CUSTOM: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
    BROADCAST: { inAppEnabled: true, emailEnabled: false, pushEnabled: false, smsEnabled: false, whatsappEnabled: false },
};

// Category mapping for each type
export const TYPE_CATEGORY_MAP = {
    INVOICE_CREATED: "BILLING",
    INVOICE_SENT: "BILLING",
    INVOICE_VIEWED: "BILLING",
    INVOICE_PAID: "BILLING",
    INVOICE_PARTIAL_PAYMENT: "BILLING",
    INVOICE_OVERDUE: "BILLING",
    INVOICE_REMINDER_SENT: "BILLING",
    INVOICE_CANCELLED: "BILLING",
    PAYMENT_RECEIVED: "PAYMENTS",
    PAYMENT_FAILED: "PAYMENTS",
    PAYMENT_REFUNDED: "PAYMENTS",
    PAYMENT_RETRY_SCHEDULED: "PAYMENTS",
    CUSTOMER_ADDED: "CUSTOMERS",
    CUSTOMER_UPDATED: "CUSTOMERS",
    CUSTOMER_PORTAL_ACCESS: "CUSTOMERS",
    VENDOR_ADDED: "VENDORS",
    VENDOR_PO_SENT: "VENDORS",
    VENDOR_PO_ACCEPTED: "VENDORS",
    VENDOR_PO_DECLINED: "VENDORS",
    VENDOR_BILL_RECEIVED: "VENDORS",
    TEAM_MEMBER_ADDED: "TEAM",
    TEAM_MEMBER_REMOVED: "TEAM",
    TEAM_ROLE_CHANGED: "TEAM",
    TEAM_PERMISSION_UPDATED: "TEAM",
    DOCUMENT_EXPIRING: "DOCUMENTS",
    DOCUMENT_EXPIRED: "DOCUMENTS",
    DOCUMENT_UPLOADED: "DOCUMENTS",
    SECURITY_LOGIN_NEW_DEVICE: "SECURITY",
    SECURITY_PASSWORD_CHANGED: "SECURITY",
    SECURITY_2FA_ENABLED: "SECURITY",
    SECURITY_2FA_DISABLED: "SECURITY",
    SECURITY_API_KEY_CREATED: "SECURITY",
    SUBSCRIPTION_CREATED: "SUBSCRIPTION",
    SUBSCRIPTION_RENEWED: "SUBSCRIPTION",
    SUBSCRIPTION_EXPIRING: "SUBSCRIPTION",
    SUBSCRIPTION_EXPIRED: "SUBSCRIPTION",
    SUBSCRIPTION_CANCELLED: "SUBSCRIPTION",
    SUBSCRIPTION_UPGRADED: "SUBSCRIPTION",
    SUBSCRIPTION_DOWNGRADED: "SUBSCRIPTION",
    DAILY_DIGEST_READY: "REPORTS",
    WEEKLY_REPORT_READY: "REPORTS",
    MONTHLY_REPORT_READY: "REPORTS",
    CASH_FLOW_ALERT: "REPORTS",
    BUDGET_WARNING: "REPORTS",
    BUDGET_EXCEEDED: "REPORTS",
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

// ============================================================
// INITIALIZATION FUNCTIONS
// ============================================================

/**
 * Get all default preferences with their values
 * @returns {Array} Array of preference objects
 */
export function getDefaultPreferencesMatrix() {
    return Object.entries(DEFAULT_PREFERENCES).map(([notificationType, channels]) => ({
        notificationType,
        category: TYPE_CATEGORY_MAP[notificationType] || "GENERAL",
        ...channels,
        emailDigest: "INSTANT",
        timezone: "Asia/Kolkata",
    }));
}

/**
 * Initialize all notification preferences for a user
 * Creates preference records for all notification types with defaults
 * @param {Object} params
 * @returns {Promise<Object>} Result with count of created preferences
 */
export async function initializeUserPreferences({ companyId, userId }) {
    try {
        if (!companyId || !userId) {
            throw new Error("companyId and userId are required");
        }

        // Check existing preferences
        const existingPrefs = await prisma.notificationPreference.findMany({
            where: { companyId, userId },
            select: { notificationType: true },
        });

        const existingTypes = new Set(existingPrefs.map(p => p.notificationType));
        const allTypes = Object.keys(DEFAULT_PREFERENCES);
        const missingTypes = allTypes.filter(type => !existingTypes.has(type));

        if (missingTypes.length === 0) {
            logger.info(`User ${userId} already has all preferences initialized`);
            return { created: 0, existing: existingPrefs.length };
        }

        // Create missing preferences
        const prefsToCreate = missingTypes.map(notificationType => ({
            companyId,
            userId,
            notificationType,
            category: TYPE_CATEGORY_MAP[notificationType] || "GENERAL",
            ...DEFAULT_PREFERENCES[notificationType],
            emailDigest: "INSTANT",
            timezone: "Asia/Kolkata",
        }));

        await prisma.notificationPreference.createMany({
            data: prefsToCreate,
            skipDuplicates: true,
        });

        logger.info(`Initialized ${missingTypes.length} preferences for user ${userId}`);
        return { created: missingTypes.length, existing: existingPrefs.length };
    } catch (error) {
        logger.error("Error initializing user preferences:", error);
        throw error;
    }
}

/**
 * Initialize all notification preferences for an employee
 * @param {Object} params
 * @returns {Promise<Object>} Result with count of created preferences
 */
export async function initializeEmployeePreferences({ companyId, employeeId }) {
    try {
        if (!companyId || !employeeId) {
            throw new Error("companyId and employeeId are required");
        }

        // Check existing preferences
        const existingPrefs = await prisma.notificationPreference.findMany({
            where: { companyId, employeeId },
            select: { notificationType: true },
        });

        const existingTypes = new Set(existingPrefs.map(p => p.notificationType));
        const allTypes = Object.keys(DEFAULT_PREFERENCES);
        const missingTypes = allTypes.filter(type => !existingTypes.has(type));

        if (missingTypes.length === 0) {
            logger.info(`Employee ${employeeId} already has all preferences initialized`);
            return { created: 0, existing: existingPrefs.length };
        }

        // Create missing preferences
        const prefsToCreate = missingTypes.map(notificationType => ({
            companyId,
            employeeId,
            notificationType,
            category: TYPE_CATEGORY_MAP[notificationType] || "GENERAL",
            ...DEFAULT_PREFERENCES[notificationType],
            emailDigest: "INSTANT",
            timezone: "Asia/Kolkata",
        }));

        await prisma.notificationPreference.createMany({
            data: prefsToCreate,
            skipDuplicates: true,
        });

        logger.info(`Initialized ${missingTypes.length} preferences for employee ${employeeId}`);
        return { created: missingTypes.length, existing: existingPrefs.length };
    } catch (error) {
        logger.error("Error initializing employee preferences:", error);
        throw error;
    }
}

/**
 * Ensure preferences exist (lazy initialization)
 * Called when fetching preferences - creates any missing ones
 * @param {Object} params
 * @returns {Promise<Object>} Result
 */
export async function ensurePreferencesExist({ companyId, userId = null, employeeId = null }) {
    try {
        if (!companyId) {
            return { initialized: false, reason: "No companyId" };
        }

        if (userId) {
            return await initializeUserPreferences({ companyId, userId });
        }

        if (employeeId) {
            return await initializeEmployeePreferences({ companyId, employeeId });
        }

        return { initialized: false, reason: "No userId or employeeId" };
    } catch (error) {
        logger.error("Error ensuring preferences exist:", error);
        throw error;
    }
}

/**
 * Reset preferences to defaults
 * Deletes existing and recreates with defaults
 * @param {Object} params
 * @returns {Promise<Object>} Result
 */
export async function resetPreferencesToDefaults({ companyId, userId = null, employeeId = null }) {
    try {
        if (!companyId) {
            throw new Error("companyId is required");
        }

        const where = {
            companyId,
            ...(userId && { userId }),
            ...(employeeId && { employeeId }),
        };

        // Delete existing preferences
        const deleted = await prisma.notificationPreference.deleteMany({ where });

        // Recreate with defaults
        if (userId) {
            await initializeUserPreferences({ companyId, userId });
        } else if (employeeId) {
            await initializeEmployeePreferences({ companyId, employeeId });
        }

        logger.info(`Reset ${deleted.count} preferences to defaults`);
        return { reset: true, deletedCount: deleted.count };
    } catch (error) {
        logger.error("Error resetting preferences:", error);
        throw error;
    }
}

/**
 * Bulk update multiple preferences at once
 * @param {Object} params
 * @returns {Promise<Object>} Result with updated count
 */
export async function bulkUpdatePreferences({ companyId, userId = null, employeeId = null, preferences }) {
    try {
        if (!companyId) {
            throw new Error("companyId is required");
        }

        if (!Array.isArray(preferences) || preferences.length === 0) {
            throw new Error("preferences array is required");
        }

        const results = await Promise.all(
            preferences.map(async (pref) => {
                const uniqueWhere = userId
                    ? { companyId_userId_notificationType: { companyId, userId, notificationType: pref.notificationType } }
                    : { companyId_employeeId_notificationType: { companyId, employeeId, notificationType: pref.notificationType } };

                return prisma.notificationPreference.upsert({
                    where: uniqueWhere,
                    update: {
                        inAppEnabled: pref.inAppEnabled,
                        emailEnabled: pref.emailEnabled,
                        pushEnabled: pref.pushEnabled,
                        smsEnabled: pref.smsEnabled,
                        whatsappEnabled: pref.whatsappEnabled,
                        emailDigest: pref.emailDigest || "INSTANT",
                        quietHoursStart: pref.quietHoursStart,
                        quietHoursEnd: pref.quietHoursEnd,
                        timezone: pref.timezone || "Asia/Kolkata",
                    },
                    create: {
                        companyId,
                        userId,
                        employeeId,
                        notificationType: pref.notificationType,
                        category: TYPE_CATEGORY_MAP[pref.notificationType] || "GENERAL",
                        inAppEnabled: pref.inAppEnabled ?? true,
                        emailEnabled: pref.emailEnabled ?? true,
                        pushEnabled: pref.pushEnabled ?? false,
                        smsEnabled: pref.smsEnabled ?? false,
                        whatsappEnabled: pref.whatsappEnabled ?? false,
                        emailDigest: pref.emailDigest || "INSTANT",
                        quietHoursStart: pref.quietHoursStart,
                        quietHoursEnd: pref.quietHoursEnd,
                        timezone: pref.timezone || "Asia/Kolkata",
                    },
                });
            })
        );

        logger.info(`Bulk updated ${results.length} preferences`);
        return { updated: results.length, preferences: results };
    } catch (error) {
        logger.error("Error bulk updating preferences:", error);
        throw error;
    }
}

export default {
    getDefaultPreferencesMatrix,
    initializeUserPreferences,
    initializeEmployeePreferences,
    ensurePreferencesExist,
    resetPreferencesToDefaults,
    bulkUpdatePreferences,
    DEFAULT_PREFERENCES,
    TYPE_CATEGORY_MAP,
};
