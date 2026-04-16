// routes/tax/tdsRoutes.js
import { Router } from "express";
import {
    getTDSSections,
    getTDSReport,
    export26Q,
    export26QExcel,
    exportTDSReportExcel
} from "../../controllers/tax/tdsController.js";
import {
    recordChallan,
    getChallans,
    linkTransactionsToChallan
} from "../../controllers/tax/tdsChallanController.js";
import { runTDSDeepScan } from "../../controllers/tax/tdsDeepScanController.js";
import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";

const router = Router();

// All routes require authentication
router.use(tenantAuth);

// GET /tds/sections — TDS section lookup (for dropdowns)
router.get("/tds/sections", getTDSSections);

// GET /tds/report — TDS report with filters
router.get("/tds/report", requirePermission("report:read"), getTDSReport);

// --- Challan Management ---
// POST /tds/challans — Record a new challan
router.post("/tds/challans", requirePermission("report:read"), recordChallan);

// GET /tds/challans — Get challan history
router.get("/tds/challans", requirePermission("report:read"), getChallans);

// POST /tds/challans/link — Link transactions to challan
router.post("/tds/challans/link", requirePermission("report:read"), linkTransactionsToChallan);

// POST /tds/deep-scan — Trigger AI compliance audit
router.post("/tds/deep-scan", requirePermission("report:read"), runTDSDeepScan);

// GET /tds/export-26q — Download Form 26Q text file
router.get("/tds/export-26q", requirePermission("report:read"), export26Q);

// GET /tds/export-excel — Download Form 26Q Audit Excel
router.get("/tds/export-excel", requirePermission("report:read"), export26QExcel);

// GET /tds/export-report-excel — Export the full TDS report with current filters
router.get("/tds/export-report-excel", requirePermission("report:read"), exportTDSReportExcel);

export default router;
