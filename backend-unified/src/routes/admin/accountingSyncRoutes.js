/**
 * Accounting Sync Routes
 * Admin endpoints for deep scan and auto-reconciliation
 */

import express from 'express';
import {
    getAccountingHealth,
    runAccountingSync,
    recalculateBalances
} from '../../controllers/admin/accountingSyncController.js';

const router = express.Router();

// Health check - GET /v1/admin/accounting/health
router.get('/accounting/health', getAccountingHealth);

// Deep scan and sync - POST /v1/admin/accounting/sync?dryRun=true
router.post('/accounting/sync', runAccountingSync);

// Recalculate account balances - POST /v1/admin/accounting/recalculate-balances
router.post('/accounting/recalculate-balances', recalculateBalances);

export default router;
