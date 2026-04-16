import express from "express";
import * as insightsController from "../../controllers/banking/financialInsightsController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

router.use(unifiedAuth);

/**
 * @route GET /api/v1/insights/projects/:projectId/profitability
 * @desc Get project profitability report
 */
router.get("/projects/:projectId/profitability", requirePermission("reports", "view"), insightsController.getProjectProfitability);

/**
 * @route GET /api/v1/insights/projects/summary
 * @desc Get summary of all projects
 */
router.get("/projects/summary", requirePermission("reports", "view"), insightsController.getProjectsSummary);

/**
 * @route GET /api/v1/insights/cash-flow/forecast
 * @desc Get AI-driven cash flow forecast
 */
router.get("/cash-flow/forecast", requirePermission("reports", "view"), insightsController.getCashFlowForecast);

export default router;
