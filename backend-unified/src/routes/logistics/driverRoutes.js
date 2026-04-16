// src/routes/logistics/driverRoutes.js
// Routes for driver/rider management

import express from "express";
import driverController from "../../controllers/logistics/driverController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// ============================================
// DRIVER CRUD ROUTES
// ============================================

// Get driver stats (before :id to avoid conflict)
router.get("/stats", requireAnyPermission('logistics'), driverController.getDriverStats);

// Get available drivers for assignment
router.get("/available", requireAnyPermission('logistics'), driverController.getAvailableDrivers);

// CRUD Operations
router.get("/", requireAnyPermission('logistics'), driverController.getAllDrivers);
router.post("/", requirePermission('logistics', 'create'), driverController.createDriver);
router.get("/:id", requirePermission('logistics', 'view'), driverController.getDriverById);
router.put("/:id", requirePermission('logistics', 'edit'), driverController.updateDriver);
router.delete("/:id", requirePermission('logistics', 'delete'), driverController.deleteDriver);

// ============================================
// STATUS & LOCATION ROUTES
// ============================================

// Update driver status
router.post("/:id/status", requirePermission('logistics', 'edit'), driverController.updateDriverStatus);

// Update driver location (from mobile app)
router.post("/:id/location", requirePermission('logistics', 'edit'), driverController.updateDriverLocation);

export default router;
