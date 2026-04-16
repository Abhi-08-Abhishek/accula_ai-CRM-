/**
 * Accounting Sync Controller
 * Admin endpoints for triggering deep scan and auto-reconciliation
 */

import { accountingSyncService } from '../../services/accounting/accountingSyncService.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('accountingSyncController');

/**
 * Health check - quick overview of data integrity status
 * GET /v1/admin/accounting/health
 */
export const getAccountingHealth = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const health = await accountingSyncService.healthCheck(companyId);

        res.json({
            success: true,
            data: health,
            recommendation: health.needsSync
                ? "Some transactions are missing journal entries. Run sync to fix."
                : "All transactions have proper journal entries."
        });
    } catch (err) {
        logger.error("Health check error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Deep scan and sync - creates missing journal entries and recalculates balances
 * POST /v1/admin/accounting/sync
 * Query params: ?dryRun=true for preview mode
 */
export const runAccountingSync = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const dryRun = req.query.dryRun === 'true';

        logger.info(`Starting accounting sync for company ${companyId} (dryRun: ${dryRun})`);

        const result = await accountingSyncService.deepScanAndSync(companyId, { dryRun });

        res.json({
            success: result.success,
            message: dryRun
                ? `Preview complete. ${result.invoicesMissingJE + result.paymentsMissingJE + result.vendorPaymentsMissingJE} journal entries would be created.`
                : `Sync complete. Created ${result.journalEntriesCreated} journal entries, recalculated ${result.accountsRecalculated} account balances.`,
            data: result
        });
    } catch (err) {
        logger.error("Sync error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Recalculate account balances only (without creating new JEs)
 * POST /v1/admin/accounting/recalculate-balances
 */
export const recalculateBalances = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const results = { accountsRecalculated: 0 };
        await accountingSyncService.recalculateAccountBalances(companyId, results);

        res.json({
            success: true,
            message: `Recalculated ${results.accountsRecalculated} account balances`,
            data: results
        });
    } catch (err) {
        logger.error("Recalculate error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};
