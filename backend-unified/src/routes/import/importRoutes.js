import express from "express";
import {
    previewImport,
    executeImport,
    parseTallyXML,
    getHistory,
    getBatch,
    rollbackImport,
    getTemplate
} from "../../controllers/import/importController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";
import rateLimit from "express-rate-limit";

const router = express.Router();

// Rate limiter for import execution (prevent abuse)
const importExecuteLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 5, // Limit each IP to 5 execution requests per 15 mins
    message: { success: false, message: "Too many import requests. Please try again later." }
});

// Apply company-scoped auth to all import routes
router.use(unifiedAuth);

/**
 * @route POST /v1/companies/import/preview
 * @desc Preview and validate data before actual import
 */
router.post("/preview", requirePermission("import", "create"), previewImport);

/**
 * @route POST /v1/companies/import/execute
 * @desc Execute the final import into the database
 */
router.post("/execute", importExecuteLimiter, requirePermission("import", "create"), executeImport);

/**
 * @route POST /v1/companies/import/parse-tally
 * @desc Parse Tally XML raw data into structured JSON
 */
router.post("/parse-tally", requirePermission("import", "create"), parseTallyXML);

/**
 * @route GET /v1/companies/import/history
 * @desc Get import history for the current company
 */
router.get("/history", requirePermission("import", "view"), getHistory);

/**
 * @route POST /v1/companies/import/rollback/:batchId
 * @desc Rollback a specific import batch
 */
router.post("/rollback/:batchId", requirePermission("import", "delete"), rollbackImport);

/**
 * @route GET /v1/companies/import/template/:dataType
 * @desc Download CSV template for a specific data type
 */
router.get("/template/:dataType", getTemplate);

/**
 * @route GET /v1/companies/import/batch/:batchId
 * @desc Get details and progress of a specific import batch
 */
router.get("/batch/:batchId", requirePermission("import", "view"), getBatch);

export default router;
