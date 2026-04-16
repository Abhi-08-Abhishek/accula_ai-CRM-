import express from "express";
import dispatchController from "../../controllers/logistics/dispatchController.js";
import { requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Dispatch Queue
router.get("/queue", requirePermission("logistics", "read"), dispatchController.getQueue);

// Statistics
router.get("/stats", requirePermission("logistics", "read"), dispatchController.getDispatchStats);

// ETA Calculation
router.get("/eta", requirePermission("logistics", "read"), dispatchController.getETA);

// Driver Scores for a shipment
router.get("/scores/:shipmentId", requirePermission("logistics", "read"), dispatchController.getDriverScores);

// Driver Route
router.get("/route/:driverId", requirePermission("logistics", "read"), dispatchController.getRoute);

// Auto-assign single shipment
router.post("/auto-assign/:shipmentId", requirePermission("logistics", "update"), dispatchController.autoAssign);

// Batch dispatch
router.post("/batch", requirePermission("logistics", "update"), dispatchController.batchAssign);

// Reassign shipment
router.post("/reassign/:shipmentId", requirePermission("logistics", "update"), dispatchController.reassign);

export default router;
