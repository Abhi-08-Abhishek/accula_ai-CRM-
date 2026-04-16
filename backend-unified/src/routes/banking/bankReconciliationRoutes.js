import { Router } from "express";
import bankController from "../../controllers/banking/bankReconciliationController.js";
import bankingSettings from "../../controllers/banking/bankingSettingsController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = Router();

// All routes require authentication
router.use(unifiedAuth);

// Banking Settings (per-tenant configuration)
router.get("/settings", requireAnyPermission("banking"), bankingSettings.getBankingSettings);
router.put("/settings", requirePermission("banking", "edit"), bankingSettings.updateBankingSettings);
router.get("/settings/stats", requireAnyPermission("banking"), bankingSettings.getReconciliationStats);
router.post("/settings/init-accounts", requirePermission("banking", "create"), bankingSettings.initializeAccounts);

// Bank Account CRUD
router.get("/accounts", requireAnyPermission("banking"), bankController.getAllBankAccounts);
router.post("/accounts", requirePermission("banking", "create"), bankController.createBankAccount);
router.put("/accounts/:id", requirePermission("banking", "edit"), bankController.updateBankAccount);
router.delete("/accounts/:id", requirePermission("banking", "delete"), bankController.deleteBankAccount);

// Transactions
router.get("/accounts/:accountId/transactions", requireAnyPermission("banking"), bankController.getAccountTransactions);
router.post("/accounts/:accountId/transactions", requirePermission("banking", "create"), bankController.addTransaction);
router.post("/accounts/:accountId/transactions/import", requirePermission("banking", "create"), bankController.importTransactions);

// Import with duplicate detection
router.post("/accounts/:accountId/transactions/import-smart", requirePermission("banking", "create"), bankController.importTransactionsWithDupeCheck);

// Balance verification
router.post("/accounts/:accountId/verify-balance", requirePermission("banking", "view"), bankController.verifyBalance);

// Reconciliation
router.get("/accounts/:accountId/unreconciled", requirePermission("banking", "view"), bankController.getUnreconciledWithMatches);
router.get("/accounts/:accountId/summary", requirePermission("banking", "view"), bankController.getReconciliationSummary);
router.post("/transactions/:transactionId/reconcile", requirePermission("banking", "edit"), bankController.reconcileTransaction);
router.post("/transactions/:transactionId/unreconcile", requirePermission("banking", "edit"), bankController.unreconcileTransaction);

// Batch reconciliation
router.post("/transactions/batch-reconcile", requirePermission("banking", "edit"), bankController.batchReconcile);
router.post("/accounts/:accountId/magic-reconcile", requirePermission("banking", "edit"), bankController.magicReconcile);

// Split transaction
router.post("/transactions/:transactionId/split", requirePermission("banking", "edit"), bankController.splitTransaction);

// Transaction CRUD
router.put("/transactions/:transactionId", requirePermission("banking", "edit"), bankController.updateTransaction);
router.delete("/transactions/:transactionId", requirePermission("banking", "delete"), bankController.deleteTransaction);

export default router;
