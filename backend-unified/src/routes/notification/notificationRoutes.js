// src/routes/notification/notificationRoutes.js
// Enhanced Notification Routes for Multi-Tenant SaaS
import express from "express";
import {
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
} from "../../controllers/notification/notificationController.js";
import { notificationMetrics } from "../../services/notification/notificationMetrics.js";
import { rateLimiter } from "../../services/notification/rateLimiter.js";
import { cleanupService } from "../../jobs/notificationCleanupJob.js";

const router = express.Router();

// ============================================================
// INDUSTRIAL-GRADE MONITORING ENDPOINTS (MUST BE BEFORE /:id)
// ============================================================

// Health check endpoint
router.get("/health", async (req, res) => {
    try {
        const health = await notificationMetrics.getHealthCheck();
        const statusCode = health.status === "healthy" ? 200 : health.status === "degraded" ? 200 : 503;
        res.status(statusCode).json({
            success: true,
            data: health,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Health check failed" });
    }
});

// Metrics endpoint (admin only)
router.get("/metrics", async (req, res) => {
    try {
        const { companyId } = req.auth || {};
        const metrics = await notificationMetrics.getSystemMetrics(companyId);
        res.json({
            success: true,
            data: metrics,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Failed to get metrics" });
    }
});

// Rate limit status endpoint
router.get("/rate-limit-status", (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth || {};
        const status = rateLimiter.getStatus({ companyId, userId, employeeId });
        res.json({
            success: true,
            data: status,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Failed to get rate limit status" });
    }
});

// Cleanup job status (admin only)
router.get("/cleanup-status", (req, res) => {
    try {
        const stats = cleanupService.getStats();
        res.json({
            success: true,
            data: stats,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Failed to get cleanup status" });
    }
});

// ============================================================
// READ OPERATIONS
// ============================================================

// Get all notifications (paginated)
// Supports: ?page=1&limit=20&unreadOnly=true&category=BILLING&includeArchived=false
router.get("/", listNotifications);

// Get unread count - MUST be before /:id to avoid conflict
router.get("/unread-count", getUnreadNotificationCount);

// Get user preferences - MUST be before /:id
router.get("/preferences", getNotificationPreferences);

// Get notification statistics
router.get("/stats", getStatsHandler);

// Get single notification by ID - MUST BE LAST among GET routes with paths
router.get("/:id", getNotification);

// ============================================================
// UPDATE OPERATIONS
// ============================================================

// Update preferences
router.put("/preferences", updateNotificationPreferences);

// Mark single notification as read
router.patch("/:id/read", markNotificationAsRead);

// Mark all as read
router.post("/mark-all-read", markAllNotificationsAsRead);

// Archive a notification
router.patch("/:id/archive", archiveNotificationHandler);

// ============================================================
// CREATE OPERATIONS
// ============================================================

// Create notification (admin/system)
router.post("/", createNewNotification);

// Broadcast to company
router.post("/broadcast", broadcastNotificationHandler);

// Send test notification
router.post("/test", sendTestNotification);

// Manual cleanup trigger (admin only)
router.post("/cleanup", async (req, res) => {
    try {
        const result = await cleanupService.run();
        res.json({
            success: true,
            data: result,
        });
    } catch (error) {
        res.status(500).json({ success: false, message: "Cleanup failed" });
    }
});

// ============================================================
// DELETE OPERATIONS
// ============================================================

// Delete notification
router.delete("/:id", removeNotification);

export default router;


