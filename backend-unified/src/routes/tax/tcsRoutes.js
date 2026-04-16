import express from "express";
import {
    getTCSReport,
    getTCSSections,
    exportTCSReportExcel,
    recordTCSChallan,
    runTCSDeepScan
} from "../../controllers/tax/tcsController.js";
import { generateForm27D } from "../../controllers/tax/tcsCertificateController.js";
import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();

router.use(tenantAuth);

/**
 * TCS Report Routes
 */
router.get("/report", requirePermission("tax", "view"), getTCSReport);
router.get("/sections", getTCSSections);
router.get("/export-excel", requirePermission("tax", "view"), exportTCSReportExcel);
router.get("/certificate", requirePermission("tax", "view"), generateForm27D);

/**
 * TCS Compliance & Audit
 */
router.post("/challans", requirePermission("tax", "edit"), recordTCSChallan);
router.post("/deep-scan", requirePermission("tax", "view"), runTCSDeepScan);

export default router;
