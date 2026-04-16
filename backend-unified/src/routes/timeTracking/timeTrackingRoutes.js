import express from "express";
import {
    createTimeEntry,
    getAllTimeEntries,
    getTimeEntryById,
    updateTimeEntry,
    deleteTimeEntry,
    startTimer,
    stopTimer,
    getRunningTimer,
    getTimeByProject,
    // Timesheet management
    getTimesheets,
    getCurrentTimesheet,
    submitTimesheet,
    approveTimesheet,
    rejectTimesheet,
    getTimeDashboard,
} from "../../controllers/timeTracking/timeTrackingController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Dashboard
router.get("/dashboard", requireAnyPermission('timeTracking'), getTimeDashboard);

// Timesheet routes
router.get("/timesheets", requireAnyPermission('timeTracking'), getTimesheets);
router.get("/timesheets/current", requireAnyPermission('timeTracking'), getCurrentTimesheet);
router.post("/timesheets/:id/submit", requirePermission('timeTracking', 'edit'), submitTimesheet);
router.post("/timesheets/:id/approve", requirePermission('timeTracking', 'approve'), approveTimesheet);
router.post("/timesheets/:id/reject", requirePermission('timeTracking', 'approve'), rejectTimesheet);

// Time Entry CRUD routes
router.post("/", requirePermission('timeTracking', 'create'), createTimeEntry);
router.get("/", requireAnyPermission('timeTracking'), getAllTimeEntries);

// Timer operations
router.get("/timer/running", requireAnyPermission('timeTracking'), getRunningTimer);
router.post("/timer/start", requirePermission('timeTracking', 'create'), startTimer);
router.post("/timer/:id/stop", requirePermission('timeTracking', 'edit'), stopTimer);

// Reports
router.get("/reports/by-project", requireAnyPermission('timeTracking'), getTimeByProject);

// Time Entry detail routes
router.get("/:id", requirePermission('timeTracking', 'view'), getTimeEntryById);
router.put("/:id", requirePermission('timeTracking', 'edit'), updateTimeEntry);
router.delete("/:id", requirePermission('timeTracking', 'delete'), deleteTimeEntry);

export default router;
