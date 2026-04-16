// routes/company/accountingSyncRoutes.js
// Company-level endpoints for accounting health and sync
import express from "express";
import {
    getAccountingHealth,
    runAccountingSync,
    recalculateBalances
} from "../../controllers/admin/accountingSyncController.js";
import { tenantAuth } from "../../middleware/company/authMiddleware.js";

const router = express.Router();

// Apply company auth - allows company users to access their own data
router.use(tenantAuth);

// Health check - GET /v1/accounting/health
router.get("/health", getAccountingHealth);

// Deep scan and sync - POST /v1/accounting/sync?dryRun=true
router.post("/sync", runAccountingSync);

// Recalculate account balances - POST /v1/accounting/recalculate-balances
router.post("/recalculate-balances", recalculateBalances);

export default router;
