// src/controllers/notification/notificationController.js
// Enhanced Multi-Tenant Notification Controller - Production Grade
import {
    createNotification,
    broadcastNotification,
    getNotifications,
    getUnreadCount,
    getNotificationById,
    markAsRead,
    markAllAsRead,
    archiveNotification,
    deleteNotification,
    getPreferences,
    updatePreference,
    getNotificationStats,
    resetPreferencesToDefaults,
    bulkUpdatePreferences,
} from "../../services/notification/notificationService.js";
import { ensurePreferencesExist } from "../../services/notification/preferenceInitializer.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("notificationController");

// Notification system controllers

// ============================================================
// GET NOTIFICATIONS
// ============================================================

/**
 * Get all notifications for current user
 * GET /v1/notifications
 */
export async function listNotifications(req, res) {
    try {
        const { companyId, userId, employeeId } = req.auth || {};
        const {
            page = 1,
            limit = 20,
            unreadOnly = false,
            category = null,
            includeArchived = false,
        } = req.query;

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context. Please ensure you are logged in with an active company.",
            });
        }

        const result = await getNotifications({
            companyId,
            userId,
            employeeId,
            page: parseInt(page),
            limit: parseInt(limit),
            unreadOnly: unreadOnly === "true",
            category: category || null,
            includeArchived: includeArchived === "true",
        });

        res.json({
            success: true,
            data: result.notifications,
            pagination: result.pagination,
        });
    } catch (error) {
        logger.error("Error listing notifications:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch notifications",
        });
    }
}

/**
 * Get single notification
 * GET /v1/notifications/:id
 */
export async function getNotification(req, res) {
    try {
        const { id } = req.params;
        const { companyId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const notification = await getNotificationById({ notificationId: id, companyId });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found",
            });
        }

        res.json({
            success: true,
            data: notification,
        });
    } catch (error) {
        logger.error("Error getting notification:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get notification",
        });
    }
}

/**
 * Get unread notification count
 * GET /v1/notifications/unread-count
 */
export async function getUnreadNotificationCount(req, res) {
    try {
        const { companyId, userId, employeeId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const count = await getUnreadCount({ companyId, userId, employeeId });

        res.json({
            success: true,
            data: { count },
        });
    } catch (error) {
        logger.error("Error getting unread count:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get unread count",
        });
    }
}

// ============================================================
// UPDATE NOTIFICATIONS
// ============================================================

/**
 * Mark a notification as read
 * PATCH /v1/notifications/:id/read
 */
export async function markNotificationAsRead(req, res) {
    try {
        const { id } = req.params;
        const { companyId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const notification = await markAsRead({ notificationId: id, companyId });

        res.json({
            success: true,
            data: notification,
        });
    } catch (error) {
        logger.error("Error marking notification as read:", error);
        res.status(500).json({
            success: false,
            message: "Failed to mark notification as read",
        });
    }
}

/**
 * Mark all notifications as read
 * POST /v1/notifications/mark-all-read
 */
export async function markAllNotificationsAsRead(req, res) {
    try {
        const { companyId, userId, employeeId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const result = await markAllAsRead({ companyId, userId, employeeId });

        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        logger.error("Error marking all notifications as read:", error);
        res.status(500).json({
            success: false,
            message: "Failed to mark all notifications as read",
        });
    }
}

/**
 * Archive a notification
 * PATCH /v1/notifications/:id/archive
 */
export async function archiveNotificationHandler(req, res) {
    try {
        const { id } = req.params;
        const { companyId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const notification = await archiveNotification({ notificationId: id, companyId });

        res.json({
            success: true,
            data: notification,
        });
    } catch (error) {
        logger.error("Error archiving notification:", error);
        res.status(500).json({
            success: false,
            message: "Failed to archive notification",
        });
    }
}

/**
 * Delete a notification
 * DELETE /v1/notifications/:id
 */
export async function removeNotification(req, res) {
    try {
        const { id } = req.params;
        const { companyId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        await deleteNotification({ notificationId: id, companyId });

        res.json({
            success: true,
            message: "Notification deleted",
        });
    } catch (error) {
        logger.error("Error deleting notification:", error);
        res.status(500).json({
            success: false,
            message: "Failed to delete notification",
        });
    }
}

// ============================================================
// PREFERENCES
// ============================================================

/**
 * Get notification preferences
 * GET /v1/notifications/preferences
 */
export async function getNotificationPreferences(req, res) {
    try {
        const { companyId, userId, employeeId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const preferences = await getPreferences({ companyId, userId, employeeId });

        res.json({
            success: true,
            data: preferences,
        });
    } catch (error) {
        logger.error("Error getting preferences:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get notification preferences",
        });
    }
}

/**
 * Update notification preferences
 * PUT /v1/notifications/preferences
 */
export async function updateNotificationPreferences(req, res) {
    try {
        const { companyId, userId, employeeId } = req.auth || {};
        const {
            notificationType,
            inAppEnabled,
            emailEnabled,
            pushEnabled,
            smsEnabled,
            emailDigest,
            quietHoursStart,
            quietHoursEnd,
            timezone,
        } = req.body;

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        if (!notificationType) {
            return res.status(400).json({
                success: false,
                message: "notificationType is required",
            });
        }

        const preference = await updatePreference({
            companyId,
            userId,
            employeeId,
            notificationType,
            inAppEnabled,
            emailEnabled,
            pushEnabled,
            smsEnabled,
            emailDigest,
            quietHoursStart,
            quietHoursEnd,
            timezone,
        });

        res.json({
            success: true,
            data: preference,
        });
    } catch (error) {
        logger.error("Error updating preferences:", error);
        res.status(500).json({
            success: false,
            message: "Failed to update notification preferences",
        });
    }
}

// ============================================================
// CREATE NOTIFICATIONS (Admin/System use)
// ============================================================

/**
 * Create a notification (admin/system use)
 * POST /v1/notifications
 */
export async function createNewNotification(req, res) {
    try {
        const { companyId, isAdmin } = req.auth || {};
        const {
            targetUserId,
            targetEmployeeId,
            type,
            title,
            message,
            priority,
            data,
            actionUrl,
            actionLabel,
            richContent,
            sendEmail,
            sendPush,
        } = req.body;

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        if (!type || !title || !message) {
            return res.status(400).json({
                success: false,
                message: "type, title, and message are required",
            });
        }

        if (!targetUserId && !targetEmployeeId) {
            return res.status(400).json({
                success: false,
                message: "Either targetUserId or targetEmployeeId is required",
            });
        }

        const notification = await createNotification({
            companyId,
            userId: targetUserId,
            employeeId: targetEmployeeId,
            type,
            title,
            message,
            priority,
            data,
            actionUrl,
            actionLabel,
            richContent,
            source: "api",
            sendEmail,
            sendPush,
        });

        res.status(201).json({
            success: true,
            data: notification,
        });
    } catch (error) {
        logger.error("Error creating notification:", error);
        res.status(500).json({
            success: false,
            message: "Failed to create notification",
        });
    }
}

/**
 * Broadcast notification to company
 * POST /v1/notifications/broadcast
 */
export async function broadcastNotificationHandler(req, res) {
    try {
        const { companyId, isAdmin } = req.auth || {};
        const {
            type = "BROADCAST",
            title,
            message,
            priority,
            data,
            actionUrl,
            targetType, // ALL, USERS, EMPLOYEES
            sendWhatsApp,
        } = req.body;

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        if (!title || !message) {
            return res.status(400).json({
                success: false,
                message: "title and message are required",
            });
        }

        const result = await broadcastNotification({
            companyId,
            type,
            title,
            message,
            priority,
            data,
            actionUrl,
            targetType,
            sendWhatsApp,
        });

        res.status(201).json({
            success: true,
            message: `Broadcast sent to ${result.count} recipients`,
            data: result,
        });
    } catch (error) {
        logger.error("Error broadcasting notification:", error);
        res.status(500).json({
            success: false,
            message: "Failed to broadcast notification",
        });
    }
}

/**
 * Get notification statistics
 * GET /v1/notifications/stats
 */
export async function getStatsHandler(req, res) {
    try {
        const { companyId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const stats = await getNotificationStats({ companyId });

        res.json({
            success: true,
            data: stats,
        });
    } catch (error) {
        logger.error("Error getting notification stats:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get notification statistics",
        });
    }
}

/**
 * Send test notification
 * POST /v1/notifications/test
 */
export async function sendTestNotification(req, res) {
    try {
        const { companyId, userId, employeeId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const notification = await createNotification({
            companyId,
            userId,
            employeeId,
            type: "SYSTEM_ALERT",
            title: "Test Notification",
            message: "This is a test notification to verify your notification system is working correctly.",
            priority: "NORMAL",
            source: "test",
            actionUrl: "/settings/notifications",
            actionLabel: "View Settings",
        });

        res.status(201).json({
            success: true,
            message: "Test notification sent successfully",
            data: notification,
        });
    } catch (error) {
        logger.error("Error sending test notification:", error);
        res.status(500).json({
            success: false,
            message: "Failed to send test notification",
        });
    }
}

// ============================================================
// PREFERENCE MANAGEMENT (Production-Grade)
// ============================================================

/**
 * Initialize preferences for current user
 * POST /v1/notifications/preferences/initialize
 */
export async function initializePreferencesHandler(req, res) {
    try {
        const { companyId, userId, employeeId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const result = await ensurePreferencesExist({ companyId, userId, employeeId });

        res.json({
            success: true,
            message: "Preferences initialized",
            data: result,
        });
    } catch (error) {
        logger.error("Error initializing preferences:", error);
        res.status(500).json({
            success: false,
            message: "Failed to initialize preferences",
        });
    }
}

/**
 * Bulk update multiple preferences at once
 * POST /v1/notifications/preferences/bulk
 */
export async function bulkUpdatePreferencesHandler(req, res) {
    try {
        const { companyId, userId, employeeId } = req.auth || {};
        const { preferences } = req.body;

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        if (!Array.isArray(preferences) || preferences.length === 0) {
            return res.status(400).json({
                success: false,
                message: "preferences array is required",
            });
        }

        const result = await bulkUpdatePreferences({
            companyId,
            userId,
            employeeId,
            preferences,
        });

        res.json({
            success: true,
            message: `Updated ${result.updated} preferences`,
            data: result,
        });
    } catch (error) {
        logger.error("Error bulk updating preferences:", error);
        res.status(500).json({
            success: false,
            message: "Failed to bulk update preferences",
        });
    }
}

/**
 * Reset preferences to defaults
 * POST /v1/notifications/preferences/reset
 */
export async function resetPreferencesHandler(req, res) {
    try {
        const { companyId, userId, employeeId } = req.auth || {};

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: "Company ID not found in auth context",
            });
        }

        const result = await resetPreferencesToDefaults({ companyId, userId, employeeId });

        res.json({
            success: true,
            message: "Preferences reset to defaults",
            data: result,
        });
    } catch (error) {
        logger.error("Error resetting preferences:", error);
        res.status(500).json({
            success: false,
            message: "Failed to reset preferences",
        });
    }
}

export default {
    listNotifications,
    getNotification,
    getUnreadNotificationCount,
    markNotificationAsRead,
    markAllNotificationsAsRead,
    archiveNotificationHandler,
    removeNotification,
    getNotificationPreferences,
    updateNotificationPreferences,
    createNewNotification,
    broadcastNotificationHandler,
    getStatsHandler,
    sendTestNotification,
    initializePreferencesHandler,
    bulkUpdatePreferencesHandler,
    resetPreferencesHandler,
};
