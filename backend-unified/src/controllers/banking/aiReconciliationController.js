/**
 * AI Reconciliation Controller
 * Exposes AI-powered reconciliation features via API
 */

import { aiReconciliationEngine } from '../../services/banking/aiReconciliationEngine.js';
import prisma from '../../utils/prisma.js';
import { getTenantContext } from '../../utils/tenantContext.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('aiReconciliationController');

/**
 * Get AI-powered match suggestions for a transaction
 * GET /api/banking/ai-reconciliation/suggestions/:transactionId
 */
export const getSuggestions = async (req, res) => {
    try {
        const { companyId } = getTenantContext(req);
        const { transactionId } = req.params;
        const { useAI = 'false', maxMatches = '5', minConfidence = '50' } = req.query;

        const suggestions = await aiReconciliationEngine.getSuggestions(
            transactionId,
            companyId,
            {
                useAI: useAI === 'true',
                maxMatches: parseInt(maxMatches, 10),
                minConfidence: parseInt(minConfidence, 10)
            }
        );

        res.json({
            success: true,
            data: suggestions
        });
    } catch (error) {
        logger.error('Get suggestions error:', error.message);
        res.status(error.message === 'Transaction not found' ? 404 : 500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Bulk auto-reconcile transactions
 * POST /api/banking/ai-reconciliation/bulk-reconcile
 */
export const bulkAutoReconcile = async (req, res) => {
    try {
        const { companyId } = getTenantContext(req);
        const {
            accountId,
            confidenceThreshold = 95,
            maxTransactions = 50,
            dryRun = false,
            useAI = false
        } = req.body;

        if (!accountId) {
            return res.status(400).json({
                success: false,
                error: 'accountId is required'
            });
        }

        // Verify account belongs to company
        const account = await prisma.bankAccount.findFirst({
            where: { id: accountId, companyId }
        });

        if (!account) {
            return res.status(404).json({
                success: false,
                error: 'Bank account not found'
            });
        }

        const results = await aiReconciliationEngine.bulkAutoReconcile(
            companyId,
            accountId,
            {
                confidenceThreshold,
                maxTransactions,
                dryRun,
                useAI
            }
        );

        res.json({
            success: true,
            processed: results.processed,
            reconciled: results.autoReconciled.length,
            skipped: results.noMatch.length + results.needsReview.length,
            errors: results.errors.length,
            data: {
                ...results,
                dryRun,
                message: dryRun
                    ? `Preview: ${results.autoReconciled.length} transactions would be auto-reconciled`
                    : `${results.autoReconciled.length} transactions auto-reconciled`
            }
        });
    } catch (error) {
        logger.error('Bulk reconcile error:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Get AI reconciliation status and health
 * GET /api/banking/ai-reconciliation/status
 */
export const getStatus = async (req, res) => {
    try {
        const { companyId } = getTenantContext(req);

        const isAIAvailable = aiReconciliationEngine.isAvailable();

        // Get reconciliation stats
        const [totalUnreconciled, totalReconciled, recentAutoReconciled] = await Promise.all([
            prisma.bankTransaction.count({
                where: { companyId, isReconciled: false }
            }),
            prisma.bankTransaction.count({
                where: { companyId, isReconciled: true }
            }),
            prisma.bankTransaction.count({
                where: {
                    companyId,
                    isReconciled: true,
                    importedFrom: { startsWith: 'auto_' },
                    reconciledAt: {
                        gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) // Last 30 days
                    }
                }
            })
        ]);

        res.json({
            success: true,
            data: {
                aiEnabled: isAIAvailable,
                provider: isAIAvailable ? 'OpenRouter' : null,
                model: isAIAvailable ? process.env.OPENROUTER_MODEL || 'meta-llama/llama-3.2-3b-instruct:free' : null,
                stats: {
                    totalUnreconciled,
                    totalReconciled,
                    recentAutoReconciled,
                    reconciliationRate: totalReconciled + totalUnreconciled > 0
                        ? ((totalReconciled / (totalReconciled + totalUnreconciled)) * 100).toFixed(1)
                        : 0
                }
            }
        });
    } catch (error) {
        logger.error('Get status error:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Reconcile a transaction with a suggested match
 * POST /api/banking/ai-reconciliation/reconcile
 */
export const reconcileTransaction = async (req, res) => {
    try {
        const { companyId, actorId } = getTenantContext(req);
        const { transactionId, matchedType, matchedId } = req.body;

        if (!transactionId || !matchedType || !matchedId) {
            return res.status(400).json({
                success: false,
                error: 'transactionId, matchedType, and matchedId are required'
            });
        }

        // Verify transaction belongs to company
        const transaction = await prisma.bankTransaction.findFirst({
            where: { id: transactionId, companyId }
        });

        if (!transaction) {
            return res.status(404).json({
                success: false,
                error: 'Transaction not found'
            });
        }

        if (transaction.isReconciled) {
            return res.status(400).json({
                success: false,
                error: 'Transaction already reconciled'
            });
        }

        // Update transaction
        const updated = await prisma.bankTransaction.update({
            where: { id: transactionId },
            data: {
                isReconciled: true,
                reconciledAt: new Date(),
                matchedType,
                matchedId
            }
        });

        // Learn from this reconciliation
        await aiReconciliationEngine.learnFromReconciliation(
            companyId,
            transaction,
            { type: matchedType, id: matchedId },
            actorId
        );

        logger.info(`Transaction ${transactionId} reconciled with ${matchedType}:${matchedId}`);

        res.json({
            success: true,
            data: updated,
            message: 'Transaction reconciled successfully'
        });
    } catch (error) {
        logger.error('Reconcile error:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

/**
 * Get learned patterns for a company
 * GET /api/banking/ai-reconciliation/patterns
 */
export const getPatterns = async (req, res) => {
    try {
        const { companyId } = getTenantContext(req);

        const patterns = await aiReconciliationEngine.getLearnedPatterns(companyId);

        res.json({
            success: true,
            data: {
                count: patterns.length,
                patterns: patterns.map(p => ({
                    id: p.id,
                    pattern: p.pattern,
                    matchedType: p.matchedType,
                    usageCount: p.usageCount,
                    lastUsedAt: p.lastUsedAt,
                    createdAt: p.createdAt
                }))
            }
        });
    } catch (error) {
        logger.error('Get patterns error:', error.message);
        res.status(500).json({
            success: false,
            error: error.message
        });
    }
};

export default {
    getSuggestions,
    bulkAutoReconcile,
    getStatus,
    reconcileTransaction,
    getPatterns
};
