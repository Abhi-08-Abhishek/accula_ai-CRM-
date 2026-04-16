import express from "express";
import {
    calculateCustomerInsights,
    getCustomerInsights,
    getAllCustomerInsights,
    getSegmentSummary,
    getAtRiskCustomers,
    batchCalculateInsights,
} from "../../controllers/analytics/customerInsightController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Customer Insights routes
router.get("/", requireAnyPermission('customerInsight'), getAllCustomerInsights);
router.get("/segments", requireAnyPermission('customerInsight'), getSegmentSummary);
router.get("/at-risk", requireAnyPermission('customerInsight'), getAtRiskCustomers);
router.post("/batch-calculate", requirePermission('customerInsight', 'edit'), batchCalculateInsights);

// Individual customer insights
router.post("/:customerId/calculate", requirePermission('customerInsight', 'edit'), calculateCustomerInsights);
router.get("/:customerId", requirePermission('customerInsight', 'view'), getCustomerInsights);

export default router;
