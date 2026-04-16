import express from "express";
import {
    getAuditLogs,
    getAuditLogById,
    getActivitySummary,
    getUserActivity,
    getActionTypes,
    // New endpoints
    getEntityHistory,
    exportAuditLogs,
    searchAuditLogs,
    getActivityFeed,
} from "../../controllers/admin/auditLogController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Activity Feed & Export (must be before :id route)
router.get("/feed", requirePermission('auditLog', 'view'), getActivityFeed);
router.get("/export", requirePermission('auditLog', 'view'), exportAuditLogs);
router.get("/search", requirePermission('auditLog', 'view'), searchAuditLogs);

// Audit Log routes (read-only - logs are created by middleware/other controllers)
router.get("/", requirePermission('auditLog', 'view'), getAuditLogs);
router.get("/summary", requirePermission('auditLog', 'view'), getActivitySummary);
router.get("/action-types", requirePermission('auditLog', 'view'), getActionTypes);
router.get("/user/:userId", requirePermission('auditLog', 'view'), getUserActivity);
router.get("/employee/:employeeId", requirePermission('auditLog', 'view'), getUserActivity);

// Entity history
router.get("/history/:resource/:resourceId", requirePermission('auditLog', 'view'), getEntityHistory);

// Single log by ID (must be last)
router.get("/:id", requirePermission('auditLog', 'view'), getAuditLogById);

export default router;
