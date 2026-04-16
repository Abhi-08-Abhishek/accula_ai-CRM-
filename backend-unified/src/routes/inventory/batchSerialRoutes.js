import express from "express";
import {
    createBatch,
    getAllBatches,
    getBatchById,
    updateBatchQuantity,
    createSerialNumbers,
    getAllSerialNumbers,
    getSerialNumber,
    updateSerialStatus,
    getInventorySummary,
} from "../../controllers/inventory/batchSerialController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Summary
router.get("/summary", requireAnyPermission('inventory'), getInventorySummary);

// Batch routes
router.post("/batches", requirePermission('inventory', 'create'), createBatch);
router.get("/batches", requireAnyPermission('inventory'), getAllBatches);
router.get("/batches/:id", requirePermission('inventory', 'view'), getBatchById);
router.patch("/batches/:id/quantity", requirePermission('inventory', 'edit'), updateBatchQuantity);

// Serial Number routes
router.post("/serials", requirePermission('inventory', 'create'), createSerialNumbers);
router.get("/serials", requireAnyPermission('inventory'), getAllSerialNumbers);
router.get("/serials/:id", requirePermission('inventory', 'view'), getSerialNumber);
router.patch("/serials/:id/status", requirePermission('inventory', 'edit'), updateSerialStatus);

export default router;
