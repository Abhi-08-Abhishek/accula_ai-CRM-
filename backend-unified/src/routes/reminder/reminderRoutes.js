// src/routes/reminderRoutes.js
import express from "express";
import { requirePermission } from "../../middleware/reminder/permissionMiddleware.js";
import { requireService } from "../../common/middleware/subscriptionMiddleware.js";

import {
  remindInvoiceController,
  getPendingRemindersController,
  getReminderStatusController,
  resetReminderController,
  triggerJobController,
  getReminderConfigController,
  updateReminderConfigController,
  previewReminderController,
} from "../../controllers/reminder/reminderController.js";

import {
  createScheduleController,
  createMultipleSchedulesController,
  getSchedulesController,
  getScheduleByIdController,
  cancelScheduleController,
  deleteAllSchedulesController,
  executeScheduleController,
} from "../../controllers/reminder/scheduleController.js";

import {
  autoScheduleInvoiceController,
  createSchedulePatternController,
  getAvailablePatternsController,
} from "../../controllers/reminder/autoScheduleController.js";

import { sendBulkOverdueReminders } from "../../controllers/reminder/bulkReminderController.js";

// Analytics and Escalation imports
import {
  getCustomerProfileController,
  getSmartSuggestionController,
  getEffectivenessDashboardController,
  getCashFlowForecastController,
  getConsolidatedDashboardController,
  getVendorBillRemindersController,
  getContractExpiryController,
  createEscalationController,
  executeEscalationStepController,
  getEscalationStatusController,
  getAllEscalationsController,
  cancelEscalationController,
  getLegalCandidatesController,
  triggerFormalNoticeController,
  getCustomerActivityFeedController,
} from "../../controllers/reminder/analyticsController.js";

const router = express.Router();

// Protect all routes - auth context first

// Permissions
// Require reminder-service to be enabled in subscription plan
router.use(requireService("reminder-service"));

// Multi-entity reminders (consolidated view)
router.get("/multi-entity/dashboard", requirePermission('reminder', 'view'), getConsolidatedDashboardController);
router.get("/multi-entity/vendor-bills", requirePermission('reminder', 'view'), getVendorBillRemindersController);
router.get("/multi-entity/contracts", requirePermission('reminder', 'view'), getContractExpiryController);

// Analytics routes (must come before parameterized routes)
router.get("/analytics/dashboard", requirePermission('reminder', 'view'), getEffectivenessDashboardController);
router.get("/analytics/customer/:customerId", requirePermission('reminder', 'view'), getCustomerProfileController);
router.get("/analytics/suggestion/:invoiceId", requirePermission('reminder', 'view'), getSmartSuggestionController);
router.get("/analytics/cash-flow", requirePermission('reminder', 'view'), getCashFlowForecastController);
router.get("/analytics/legal-candidates", requirePermission('reminder', 'view'), getLegalCandidatesController);
router.get("/analytics/activity-feed", requirePermission('reminder', 'view'), getCustomerActivityFeedController);

// Bulk reminder route (must come before parameterized routes)
router.post("/bulk/overdue", requirePermission('reminder', 'create'), sendBulkOverdueReminders);

// Reminder routes
router.post("/trigger", requirePermission('reminder', 'create'), triggerJobController);
router.post("/:id/remind", requirePermission('reminder', 'create'), remindInvoiceController);
router.post("/:id/preview", requirePermission('reminder', 'create'), previewReminderController);
router.get("/pending", requirePermission('reminder', 'view'), getPendingRemindersController);
router.get("/:id/reminder-status", requirePermission('reminder', 'view'), getReminderStatusController);
router.post("/:id/reset-reminder", requirePermission('reminder', 'edit'), resetReminderController);

// Automation Configuration
router.get("/config", requirePermission('reminder', 'view'), getReminderConfigController);
router.post("/config", requirePermission('reminder', 'edit'), updateReminderConfigController);

// Escalation workflow routes
router.get("/escalation/all", requirePermission('reminder', 'view'), getAllEscalationsController);
router.post("/escalation/:invoiceId", requirePermission('reminder', 'create'), createEscalationController);
router.post("/escalation/:invoiceId/execute", requirePermission('reminder', 'create'), executeEscalationStepController);
router.get("/escalation/:invoiceId/status", requirePermission('reminder', 'view'), getEscalationStatusController);
router.post("/escalation/:invoiceId/formal-notice", requirePermission('reminder', 'create'), triggerFormalNoticeController);
router.post("/escalation/:invoiceId/cancel", requirePermission('reminder', 'delete'), cancelEscalationController);
router.delete("/escalation/:invoiceId", requirePermission('reminder', 'delete'), cancelEscalationController);

// Schedule routes tied to invoice
router.get("/:id/schedules", requirePermission('reminder', 'view'), getSchedulesController);
router.post("/:id/schedule", requirePermission('reminder', 'create'), createScheduleController);
router.post("/:id/schedules", requirePermission('reminder', 'create'), createMultipleSchedulesController);
router.delete("/:id/schedules", requirePermission('reminder', 'delete'), deleteAllSchedulesController);

// Schedule-specific routes
router.get("/schedules/:scheduleId", requirePermission('reminder', 'view'), getScheduleByIdController);
router.post("/schedules/:scheduleId/execute", requirePermission('reminder', 'create'), executeScheduleController);
router.delete("/schedules/:scheduleId", requirePermission('reminder', 'delete'), cancelScheduleController);

// Auto scheduling / patterns
router.post("/:id/auto-schedule", requirePermission('reminder', 'create'), autoScheduleInvoiceController);
router.post("/:id/schedule-pattern", requirePermission('reminder', 'create'), createSchedulePatternController);
router.get("/patterns", requirePermission('reminder', 'view'), getAvailablePatternsController);

export default router;
