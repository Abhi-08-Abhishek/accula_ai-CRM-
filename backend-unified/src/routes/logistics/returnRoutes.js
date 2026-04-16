import express from "express";
import returnController from "../../controllers/logistics/returnController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// ============================================
// RETURN REQUEST ROUTES
// ============================================

// Stats
router.get("/stats", requireAnyPermission('logistics'), returnController.getReturnStats);

// CRUD Operations
router.get("/", requireAnyPermission('logistics'), returnController.getReturnRequests);
router.post("/", requirePermission('logistics', 'create'), returnController.createReturnRequest);
router.get("/:id", requirePermission('logistics', 'view'), returnController.getReturnRequestById);

// Approval workflow
router.post("/:id/approve", requirePermission('logistics', 'edit'), returnController.approveReturn);
router.post("/:id/reject", requirePermission('logistics', 'edit'), returnController.rejectReturn);

// Pickup & Shipment
router.post("/:id/schedule-pickup", requirePermission('logistics', 'edit'), returnController.scheduleReturnPickup);
router.post("/:id/create-shipment", requirePermission('logistics', 'create'), returnController.createReturnShipment);

// Warehouse operations
router.post("/:id/receive", requirePermission('logistics', 'edit'), returnController.markReceived);
router.post("/:id/qc", requirePermission('logistics', 'edit'), returnController.updateQCStatus);

// Resolution
router.post("/:id/resolve", requirePermission('logistics', 'edit'), returnController.processResolution);

export default router;
