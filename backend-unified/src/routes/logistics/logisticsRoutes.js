import express from "express";
import shipmentController from "../../controllers/logistics/shipmentController.js";
import carrierController from "../../controllers/logistics/carrierController.js";
import locationController from "../../controllers/logistics/locationController.js";
import rateController from "../../controllers/logistics/rateController.js";
import driverController from "../../controllers/logistics/driverController.js";
import driverRoutes from "./driverRoutes.js";
import deliverySlotRoutes from "./deliverySlotRoutes.js";
import podRoutes from "./podRoutes.js";
import dispatchRoutes from "./dispatchRoutes.js";
import analyticsRoutes from "./analyticsRoutes.js";
import manifestRoutes from "./manifestRoutes.js";
import returnRoutes from "./returnRoutes.js";
import gatePassRoutes from "./gatePassRoutes.js";
import loadingAdviceRoutes from "./loadingAdviceRoutes.js";
import dispatchOrderRoutes from "./dispatchOrderRoutes.js";
import qualityVerificationRoutes from "./qualityVerificationRoutes.js";
import printController from "../../controllers/logistics/printController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// ============================================
// DRIVER ROUTES (sub-router)
// ============================================
router.use("/drivers", driverRoutes);

// ============================================
// DELIVERY SLOT ROUTES (sub-router)
// ============================================
router.use("/delivery-slots", deliverySlotRoutes);

// ============================================
// PROOF OF DELIVERY ROUTES (sub-router)
// ============================================
router.use("/pod", podRoutes);

// ============================================
// DISPATCH / AUTO-ASSIGN ROUTES (sub-router)
// ============================================
router.use("/dispatch", dispatchRoutes);

// ============================================
// ANALYTICS ROUTES (sub-router)
// ============================================
router.use("/analytics", analyticsRoutes);

// ============================================
// MANIFEST ROUTES (sub-router)
// ============================================
router.use("/manifests", manifestRoutes);
router.use("/returns", returnRoutes);
router.use("/gate-passes", gatePassRoutes);
router.use("/loading-advice", loadingAdviceRoutes);
router.use("/dispatch-orders", dispatchOrderRoutes);
router.use("/quality-verifications", qualityVerificationRoutes);

// ============================================
// PRINTING ROUTES
// ============================================
router.get("/print/:type/:id", requireAnyPermission('logistics'), printController.generateSOPDocument);

// ============================================
// SHIPMENT ROUTES
// ============================================

// Dashboard & Summary
router.get("/shipments/summary", requireAnyPermission('logistics'), shipmentController.getShipmentSummary);

// CRUD Operations
router.get("/shipments", requireAnyPermission('logistics'), shipmentController.getAllShipments);
router.post("/shipments", requirePermission('logistics', 'create'), shipmentController.createShipment);
router.get("/shipments/:id", requirePermission('logistics', 'view'), shipmentController.getShipmentById);
router.put("/shipments/:id", requirePermission('logistics', 'edit'), shipmentController.updateShipment);
router.delete("/shipments/:id", requirePermission('logistics', 'delete'), shipmentController.deleteShipment);

// Status & Workflow
router.post("/shipments/:id/status", requirePermission('logistics', 'edit'), shipmentController.updateShipmentStatus);
router.post("/shipments/:id/events", requirePermission('logistics', 'edit'), shipmentController.addShipmentEvent);
router.get("/shipments/:id/timeline", requirePermission('logistics', 'view'), shipmentController.getShipmentTimeline);

// Document Generation
router.get("/shipments/:id/label", requirePermission('logistics', 'view'), shipmentController.generateLabel);

// Real-Time Location Tracking
router.get("/shipments/locations", requireAnyPermission('logistics'), locationController.getCurrentLocations);
router.post("/shipments/:id/location", requirePermission('logistics', 'edit'), locationController.updateLocation);
router.get("/shipments/:id/locations", requirePermission('logistics', 'view'), locationController.getLocationHistory);
router.post("/shipments/:id/stop-tracking", requirePermission('logistics', 'edit'), locationController.stopTracking);

// Driver Assignment
router.post("/shipments/:shipmentId/assign-driver", requirePermission('logistics', 'edit'), driverController.assignDriverToShipment);
router.post("/shipments/:shipmentId/unassign-driver", requirePermission('logistics', 'edit'), driverController.unassignDriverFromShipment);

// Bulk Operations
router.post("/shipments/bulk/status", requirePermission('logistics', 'edit'), shipmentController.bulkUpdateStatus);

// Create from Orders
router.post("/shipments/from-sales-order/:salesOrderId", requirePermission('logistics', 'create'), shipmentController.createFromSalesOrder);
router.post("/shipments/from-purchase-order/:purchaseOrderId", requirePermission('logistics', 'create'), shipmentController.createFromPurchaseOrder);

// Carrier Integration - Push to carrier & sync tracking
router.post("/shipments/:id/push-to-carrier", requirePermission('logistics', 'edit'), shipmentController.pushToCarrier);
router.post("/shipments/:id/sync-tracking", requirePermission('logistics', 'edit'), shipmentController.syncTrackingFromCarrier);

// ============================================
// RATE SHOPPING ROUTES
// ============================================

router.get("/rates/compare", requireAnyPermission('logistics'), rateController.compareRates);
router.get("/rates/:carrierId", requireAnyPermission('logistics'), rateController.getRate);

// ============================================
// CARRIER ROUTES
// ============================================

// CRUD Operations
router.get("/carriers", requireAnyPermission('logistics'), carrierController.getAllCarriers);
router.post("/carriers", requirePermission('logistics', 'create'), carrierController.createCarrier);
router.get("/carriers/stats", requireAnyPermission('logistics'), carrierController.getCarrierStats);
router.get("/carriers/serviceability", requireAnyPermission('logistics'), carrierController.checkServiceability);
router.get("/carriers/rate-estimate", requireAnyPermission('logistics'), carrierController.getRateEstimate);
router.get("/carriers/:id", requirePermission('logistics', 'view'), carrierController.getCarrierById);
router.put("/carriers/:id", requirePermission('logistics', 'edit'), carrierController.updateCarrier);
router.delete("/carriers/:id", requirePermission('logistics', 'delete'), carrierController.deleteCarrier);

// Carrier Actions
router.post("/carriers/:id/default", requirePermission('logistics', 'edit'), carrierController.setDefaultCarrier);
router.post("/carriers/:id/toggle-status", requirePermission('logistics', 'edit'), carrierController.toggleCarrierStatus);
router.post("/carriers/:id/test-connection", requirePermission('logistics', 'edit'), carrierController.testCarrierConnection);

export default router;
