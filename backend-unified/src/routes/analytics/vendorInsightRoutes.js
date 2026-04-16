import express from "express";
import {
    calculateVendorInsights,
    getVendorInsight,
} from "../../controllers/analytics/vendorInsightController.js";
import { buildContext, requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

router.use(buildContext);

// Individual vendor insights
router.post("/:vendorId/calculate", requirePermission('vendor', 'edit'), calculateVendorInsights);
router.get("/:vendorId", requirePermission('vendor', 'view'), getVendorInsight);

export default router;
