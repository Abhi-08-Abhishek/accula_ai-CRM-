/**
 * Company Banking Settings Controller
 * Per-tenant configuration for banking and reconciliation features
 */

import prisma from '../../utils/prisma.js';
import { getTenantContext } from '../../utils/tenantContext.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('bankingSettingsController');

/**
 * Default settings for new companies
 */
const DEFAULT_SETTINGS = {
    autoReconcileEnabled: false,
    autoReconcileThreshold: 95.0,
    matchToleranceDays: 3,
    matchTolerancePercent: 1.0,
    syncFrequency: 'manual',
    notifyOnUnreconciled: true,
    unreconciledThreshold: 50,
    baseCurrency: 'INR',
    supportedCurrencies: ['INR']
};

/**
 * Get banking settings for the company
 * Creates default settings if not exist
 * GET /api/banking/settings
 */
export const getBankingSettings = async (req, res) => {
    try {
        const { companyId } = getTenantContext(req);

        // Try to get existing settings
        let settings = await prisma.companyBankingSettings?.findUnique({
            where: { companyId }
        });

        // If table doesn't exist or no settings, return defaults
        if (!settings) {
            settings = {
                companyId,
                ...DEFAULT_SETTINGS,
                lastSyncAt: null,
                createdAt: new Date(),
                updatedAt: new Date()
            };

            // Try to create settings in DB if table exists
            try {
                settings = await prisma.companyBankingSettings.create({
                    data: { companyId, ...DEFAULT_SETTINGS }
                });
            } catch (dbErr) {
                // Table might not exist yet - that's okay, return defaults
                logger.debug('CompanyBankingSettings table may not exist, using defaults');
            }
        }

        res.json({ success: true, data: settings });
    } catch (error) {
        logger.error('Get banking settings error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Update banking settings for the company
 * PUT /api/banking/settings
 */
export const updateBankingSettings = async (req, res) => {
    try {
        const { companyId } = getTenantContext(req);
        const updates = req.body;

        // Validate numeric fields
        if (updates.autoReconcileThreshold !== undefined) {
            const threshold = parseFloat(updates.autoReconcileThreshold);
            if (isNaN(threshold) || threshold < 0 || threshold > 100) {
                return res.status(400).json({
                    success: false,
                    error: 'autoReconcileThreshold must be between 0 and 100'
                });
            }
            updates.autoReconcileThreshold = threshold;
        }

        if (updates.matchToleranceDays !== undefined) {
            const days = parseInt(updates.matchToleranceDays, 10);
            if (isNaN(days) || days < 0 || days > 30) {
                return res.status(400).json({
                    success: false,
                    error: 'matchToleranceDays must be between 0 and 30'
                });
            }
            updates.matchToleranceDays = days;
        }

        if (updates.matchTolerancePercent !== undefined) {
            const percent = parseFloat(updates.matchTolerancePercent);
            if (isNaN(percent) || percent < 0 || percent > 10) {
                return res.status(400).json({
                    success: false,
                    error: 'matchTolerancePercent must be between 0 and 10'
                });
            }
            updates.matchTolerancePercent = percent;
        }

        // Validate syncFrequency
        if (updates.syncFrequency) {
            const validFrequencies = ['manual', 'hourly', 'daily', 'weekly'];
            if (!validFrequencies.includes(updates.syncFrequency)) {
                return res.status(400).json({
                    success: false,
                    error: `syncFrequency must be one of: ${validFrequencies.join(', ')}`
                });
            }
        }

        // Validate currency
        if (updates.baseCurrency) {
            const validCurrencies = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'AUD'];
            if (!validCurrencies.includes(updates.baseCurrency)) {
                return res.status(400).json({
                    success: false,
                    error: `baseCurrency must be one of: ${validCurrencies.join(', ')}`
                });
            }
        }

        // Upsert settings
        const settings = await prisma.companyBankingSettings.upsert({
            where: { companyId },
            create: {
                companyId,
                ...DEFAULT_SETTINGS,
                ...updates
            },
            update: updates
        });

        logger.info(`Banking settings updated for company ${companyId}`);

        res.json({ success: true, data: settings });
    } catch (error) {
        logger.error('Update banking settings error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Get reconciliation summary/stats
 * GET /api/banking/settings/stats
 */
export const getReconciliationStats = async (req, res) => {
    try {
        const { companyId } = getTenantContext(req);
        const { days = 30 } = req.query;

        // 1. Identify primary account for this tenant
        const primaryAccount = await prisma.bankAccount.findFirst({
            where: { companyId, isPrimary: true, isActive: true }
        });

        // 2. Determine base filter (Primary Account or all if no primary set)
        const baseWhere = { companyId };
        if (primaryAccount) {
            baseWhere.bankAccountId = primaryAccount.id;
        }

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days, 10));

        const [
            totalTransactions,
            reconciledCount,
            unreconciledCount,
            autoReconciledCount,
            manualReconciledCount,
            bankAccounts
        ] = await Promise.all([
            prisma.bankTransaction.count({
                where: baseWhere
            }),
            prisma.bankTransaction.count({
                where: { ...baseWhere, isReconciled: true }
            }),
            prisma.bankTransaction.count({
                where: { ...baseWhere, isReconciled: false }
            }),
            prisma.bankTransaction.count({
                where: {
                    ...baseWhere,
                    isReconciled: true,
                    importedFrom: { startsWith: 'auto_' }
                }
            }),
            prisma.bankTransaction.count({
                where: {
                    ...baseWhere,
                    isReconciled: true,
                    NOT: { importedFrom: { startsWith: 'auto_' } }
                }
            }),
            prisma.bankAccount.findMany({
                where: { companyId, isActive: true },
                select: {
                    id: true,
                    accountName: true,
                    bankName: true,
                    currentBalance: true,
                    isPrimary: true,
                    _count: {
                        select: {
                            transactions: {
                                where: { isReconciled: false }
                            }
                        }
                    }
                }
            })
        ]);

        const reconciliationRate = totalTransactions > 0
            ? ((reconciledCount / totalTransactions) * 100).toFixed(1)
            : 0;

        const automationRate = reconciledCount > 0
            ? ((autoReconciledCount / reconciledCount) * 100).toFixed(1)
            : 0;

        res.json({
            success: true,
            data: {
                overview: {
                    totalTransactions,
                    reconciledCount,
                    unreconciledCount,
                    reconciliationRate: parseFloat(reconciliationRate)
                },
                automation: {
                    autoReconciledCount,
                    manualReconciledCount,
                    automationRate: parseFloat(automationRate)
                },
                accounts: bankAccounts.map(acc => ({
                    id: acc.id,
                    name: acc.accountName,
                    bank: acc.bankName,
                    balance: acc.currentBalance,
                    unreconciledCount: acc._count.transactions
                }))
            }
        });
    } catch (error) {
        logger.error('Get reconciliation stats error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
};

/**
 * Initialize chart of accounts for a company
 * POST /api/banking/settings/init-accounts
 */
export const initializeAccounts = async (req, res) => {
    try {
        const { companyId } = getTenantContext(req);

        // Dynamic import to avoid circular dependencies
        const { doubleEntryService } = await import('../../services/accounting/doubleEntryService.js');

        const result = await doubleEntryService.initializeChartOfAccounts(companyId);

        res.json({
            success: true,
            data: result,
            message: result.created > 0
                ? `Created ${result.created} accounts`
                : 'Chart of accounts already initialized'
        });
    } catch (error) {
        logger.error('Initialize accounts error:', error.message);
        res.status(500).json({ success: false, error: error.message });
    }
};

export default {
    getBankingSettings,
    updateBankingSettings,
    getReconciliationStats,
    initializeAccounts
};
