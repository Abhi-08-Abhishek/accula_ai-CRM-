import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("customerPortalNotification");

export const getNotifications = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { unreadOnly, page = 1, limit = 20 } = req.query;

        const where = { customerId, companyId };
        if (unreadOnly === 'true') {
            where.isRead = false;
        }

        const [notifications, total] = await Promise.all([
            prisma.customerNotification.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit)
            }),
            prisma.customerNotification.count({ where })
        ]);

        res.json({
            success: true,
            data: {
                notifications,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        logger.error("Get notifications error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch notifications",
            error: error.message
        });
    }
};

export const getUnreadCount = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        const count = await prisma.customerNotification.count({
            where: { customerId, companyId, isRead: false }
        });

        res.json({
            success: true,
            data: { unreadCount: count }
        });
    } catch (error) {
        logger.error("Get unread count error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get unread count",
            error: error.message
        });
    }
};

export const markAsRead = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const notification = await prisma.customerNotification.findFirst({
            where: { id, customerId, companyId }
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        await prisma.customerNotification.update({
            where: { id },
            data: { isRead: true }
        });

        res.json({
            success: true,
            message: "Notification marked as read"
        });
    } catch (error) {
        logger.error("Mark as read error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to mark as read",
            error: error.message
        });
    }
};

export const markAllAsRead = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        await prisma.customerNotification.updateMany({
            where: { customerId, companyId, isRead: false },
            data: { isRead: true }
        });

        res.json({
            success: true,
            message: "All notifications marked as read"
        });
    } catch (error) {
        logger.error("Mark all as read error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to mark all as read",
            error: error.message
        });
    }
};

export const deleteNotification = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const notification = await prisma.customerNotification.findFirst({
            where: { id, customerId, companyId }
        });

        if (!notification) {
            return res.status(404).json({
                success: false,
                message: "Notification not found"
            });
        }

        await prisma.customerNotification.delete({ where: { id } });

        res.json({
            success: true,
            message: "Notification deleted"
        });
    } catch (error) {
        logger.error("Delete notification error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to delete notification",
            error: error.message
        });
    }
};


export const createNotification = async (customerId, companyId, data) => {
    try {
        const notification = await prisma.customerNotification.create({
            data: {
                customerId,
                companyId,
                type: data.type,
                title: data.title,
                message: data.message,
                relatedType: data.relatedType,
                relatedId: data.relatedId
            }
        });
        return notification;
    } catch (error) {
        logger.error("Create notification error:", error);
        return null;
    }
};
