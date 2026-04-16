import express from "express";
import analyticsController from "../../controllers/logistics/analyticsController.js";
import { requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Dashboard overview (combines all metrics)
router.get("/overview", requirePermission("logistics", "read"), analyticsController.dashboardOverview);

// Individual metric endpoints
router.get("/delivery", requirePermission("logistics", "read"), analyticsController.deliveryMetrics);
router.get("/drivers", requirePermission("logistics", "read"), analyticsController.driverScorecards);
router.get("/costs", requirePermission("logistics", "read"), analyticsController.costAnalytics);
router.get("/trends", requirePermission("logistics", "read"), analyticsController.volumeTrends);

export default router;
