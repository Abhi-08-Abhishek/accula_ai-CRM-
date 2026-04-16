import express from "express";
import {
    getTrialBalance, getProfitAndLoss, getBalanceSheet,
    exportFullReport, emailFullReport,
    getLedger, downloadLedgerPDF, emailLedgerPDF,
    getReportHistory, downloadHistoryReport,
    getARAgingReport, getAPAgingReport, exportARAging, exportAPAging,
    getSalesByItemReport, getSalesByCustomerReport, exportSalesByItem, exportSalesByCustomer,
    getReportingPreferences, updateReportingPreferences,
    compareProfitLoss, getDashboardMetrics
} from "../../controllers/report/reportController.js";
import { getCashFlowStatement } from "../../controllers/report/cashFlowController.js";
import { getCustomerBalanceSummary } from "../../controllers/report/customerBalanceController.js";
import { getBenchmarkOverview } from "../../controllers/reporting/CFOBenchmarkController.js";
import { getDashboardSummary } from "../../controllers/dashboard/dashboardController.js";
import { requirePermission } from "../../middleware/report/permissionMiddleware.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";

const router = express.Router();

router.use(unifiedAuth)

// All report routes require view permission
router.get("/trial-balance", requirePermission('report', 'view'), getTrialBalance);
router.get("/profit-loss", requirePermission('report', 'view'), getProfitAndLoss);
router.get("/comparative-pl", requirePermission('report', 'view'), compareProfitLoss);
router.get("/dashboard/summary", requirePermission('dashboard', 'view'), getDashboardSummary);
router.get("/dashboard/metrics", requirePermission('report', 'view'), getDashboardMetrics);
router.get("/balance-sheet", requirePermission('report', 'view'), getBalanceSheet);
router.get("/export-all", requirePermission('report', 'view'), exportFullReport);
router.post("/email-report", requirePermission('report', 'view'), emailFullReport);

// AR/AP Aging Reports
router.get("/ar-aging", requirePermission('report', 'view'), getARAgingReport);
router.get("/ar-aging/export", requirePermission('report', 'view'), exportARAging);
router.get("/ap-aging", requirePermission('report', 'view'), getAPAgingReport);
router.get("/ap-aging/export", requirePermission('report', 'view'), exportAPAging);

// Sales Reports
router.get("/sales-by-item", requirePermission('report', 'view'), getSalesByItemReport);
router.get("/sales-by-item/export", requirePermission('report', 'view'), exportSalesByItem);
router.get("/sales-by-customer", requirePermission('report', 'view'), getSalesByCustomerReport);
router.get("/sales-by-customer/export", requirePermission('report', 'view'), exportSalesByCustomer);

// Cash Flow Statement
router.get("/cash-flow", requirePermission('report', 'view'), getCashFlowStatement);

// Customer Balance Summary
router.get("/customer-balance", requirePermission('report', 'view'), getCustomerBalanceSummary);

// Strategic CFO Benchmarks (Phase 8)
router.get("/benchmark-overview", requirePermission('report', 'view'), getBenchmarkOverview);

// History
router.get("/history", requirePermission('report', 'view'), getReportHistory);
router.get("/history/:historyId/download", requirePermission('report', 'view'), downloadHistoryReport);

// Preferences
router.get("/preferences", requirePermission('report', 'view'), getReportingPreferences);
router.patch("/preferences", requirePermission('report', 'edit'), updateReportingPreferences);

// Ledger Routes
router.get("/ledge/:accountId", requirePermission('report', 'view'), getLedger); // Typo maintained for frontend compatibility
router.get("/:accountId/pdf", requirePermission('report', 'view'), downloadLedgerPDF);
router.get("/:accountId/email", requirePermission('report', 'view'), emailLedgerPDF);

export default router;
