// routes/dashboard/dashboardRoutes.js
import express from "express";
import { getDashboardSummary, getUpcomingDues, getCashFlowSummary } from "../../controllers/dashboard/dashboardController.js";
import { tenantAuth } from "../../middleware/company/authMiddleware.js";

const router = express.Router();
router.use(tenantAuth);

// Dashboard endpoints
router.get("/summary", getDashboardSummary);
router.get("/upcoming-dues", getUpcomingDues);
router.get("/cash-flow", getCashFlowSummary);

export default router;
