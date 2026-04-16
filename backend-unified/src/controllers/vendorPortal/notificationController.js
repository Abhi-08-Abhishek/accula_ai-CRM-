import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("VendorNotification");

// ============================================
// NOTIFICATION CONTROLLER
// ============================================

/**
 * Get vendor notifications
 */
export const getVendorNotifications = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { page = 1, limit = 20, unreadOnly = false } = req.query;

        const where = {
            vendorId: vendorPortalAccess.vendorId,
            companyId: vendorPortalAccess.companyId,
        };

        if (unreadOnly === "true") {
            where.isRead = false;
        }

        const [notifications, total] = await Promise.all([
            prisma.vendorNotification.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
            }),
            prisma.vendorNotification.count({ where }),
        ]);

        res.json({
            notifications,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    } catch (error) {
        logger.error("Error fetching vendor notifications:", error);
        res.status(500).json({ message: "Failed to fetch notifications" });
    }
};

/**
 * Get unread notification count
 */
export const getUnreadCount = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;

        const count = await prisma.vendorNotification.count({
            where: {
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
                isRead: false,
            },
        });

        res.json({ count });
    } catch (error) {
        logger.error("Error fetching unread count:", error);
        res.status(500).json({ message: "Failed to fetch unread count" });
    }
};

/**
 * Mark notification as read
 */
export const markAsRead = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { id } = req.params;

        const notification = await prisma.vendorNotification.findFirst({
            where: {
                id,
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
            },
        });

        if (!notification) {
            return res.status(404).json({ message: "Notification not found" });
        }

        await prisma.vendorNotification.update({
            where: { id },
            data: {
                isRead: true,
                readAt: new Date(),
            },
        });

        res.json({
            success: true,
            message: "Notification marked as read",
        });
    } catch (error) {
        logger.error("Error marking notification as read:", error);
        res.status(500).json({ message: "Failed to mark notification as read" });
    }
};

/**
 * Mark all notifications as read
 */
export const markAllAsRead = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;

        await prisma.vendorNotification.updateMany({
            where: {
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
                isRead: false,
            },
            data: {
                isRead: true,
                readAt: new Date(),
            },
        });

        res.json({
            success: true,
            message: "All notifications marked as read",
        });
    } catch (error) {
        logger.error("Error marking all notifications as read:", error);
        res.status(500).json({ message: "Failed to mark all notifications as read" });
    }
};

/**
 * Delete a notification
 */
export const deleteNotification = async (req, res) => {
    try {
        const { vendorPortalAccess } = req;
        const { id } = req.params;

        const notification = await prisma.vendorNotification.findFirst({
            where: {
                id,
                vendorId: vendorPortalAccess.vendorId,
                companyId: vendorPortalAccess.companyId,
            },
        });

        if (!notification) {
            return res.status(404).json({ message: "Notification not found" });
        }

        await prisma.vendorNotification.delete({ where: { id } });

        res.json({
            success: true,
            message: "Notification deleted",
        });
    } catch (error) {
        logger.error("Error deleting notification:", error);
        res.status(500).json({ message: "Failed to delete notification" });
    }
};

// ============================================
// HELPER: Create notification (for internal use)
// ============================================

export const createVendorNotification = async ({
    vendorId,
    companyId,
    type,
    title,
    message,
    referenceType = null,
    referenceId = null,
    actionUrl = null,
    data = null,
}) => {
    try {
        const notification = await prisma.vendorNotification.create({
            data: {
                vendorId,
                companyId,
                type,
                title,
                message,
                referenceType,
                referenceId,
                actionUrl,
                data,
            },
        });

        logger.info(`Notification created for vendor ${vendorId}: ${title}`);
        return notification;
    } catch (error) {
        logger.error("Error creating vendor notification:", error);
        throw error;
    }
};
