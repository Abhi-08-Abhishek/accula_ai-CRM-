/**
 * AI Reconciliation Routes
 * Endpoints for AI-powered bank reconciliation features
 */

import { Router } from 'express';
import {
    getSuggestions,
    bulkAutoReconcile,
    getStatus,
    reconcileTransaction,
    getPatterns
} from '../../controllers/banking/aiReconciliationController.js';
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = Router();

// Apply auth middleware to all routes
router.use(unifiedAuth);

// Get AI reconciliation status and health
router.get('/status', requireAnyPermission('banking'), getStatus);

// Get AI match suggestions for a transaction
router.get('/suggestions/:transactionId', requirePermission('banking', 'view'), getSuggestions);

// Reconcile a transaction with a match
router.post('/reconcile', requirePermission('banking', 'edit'), reconcileTransaction);

// Bulk auto-reconcile transactions
router.post('/bulk-reconcile', requirePermission('banking', 'edit'), bulkAutoReconcile);

// Get learned patterns
router.get('/patterns', requirePermission('banking', 'view'), getPatterns);

export default router;
