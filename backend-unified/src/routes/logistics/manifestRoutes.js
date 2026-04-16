import express from "express";
import manifestController from "../../controllers/logistics/manifestController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// ============================================
// MANIFEST ROUTES
// ============================================

// Stats
router.get("/stats", requireAnyPermission('logistics'), manifestController.getManifestStats);

// CRUD Operations
router.get("/", requireAnyPermission('logistics'), manifestController.getManifests);
router.post("/", requirePermission('logistics', 'create'), manifestController.createManifest);
router.get("/:id", requirePermission('logistics', 'view'), manifestController.getManifestById);
router.get("/:id/download", requirePermission('logistics', 'view'), manifestController.getManifestDownloadUrl);

// Get or create open manifest for carrier
router.get("/carrier/:carrierId/open", requireAnyPermission('logistics'), manifestController.getOrCreateOpenManifest);

// Shipment operations
router.post("/:id/shipments", requirePermission('logistics', 'edit'), manifestController.addShipmentsToManifest);
router.delete("/:id/shipments/:shipmentId", requirePermission('logistics', 'edit'), manifestController.removeShipmentFromManifest);

// Workflow operations
router.post("/:id/close", requirePermission('logistics', 'edit'), manifestController.closeManifest);
router.post("/:id/schedule-pickup", requirePermission('logistics', 'edit'), manifestController.schedulePickup);
router.post("/:id/handover", requirePermission('logistics', 'edit'), manifestController.markHandover);

export default router;
