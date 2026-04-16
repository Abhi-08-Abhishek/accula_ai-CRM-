import prisma from '../../utils/prisma.js';
import { doubleEntryService, STANDARD_ACCOUNTS } from './doubleEntryService.js';
import { getExchangeRate } from '../../utils/formatCurrency.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('revaluationService');

class RevaluationService {
    /**
     * Preview revaluation impact for a company
     * @param {string} companyId 
     * @param {string} asOfDate 
     * @param {object} customRates - Optional custom rates { USD: 82.5, EUR: 90 }
     */
    async previewRevaluation(companyId, asOfDate, customRates = {}) {
        const accounts = await prisma.account.findMany({
            where: {
                companyId,
                currency: { not: 'INR' }, // Only foreign currency accounts
                isActive: true
            }
        });

        const report = [];
        let totalGainLoss = 0;

        for (const account of accounts) {
            const currentExchangeRate = customRates[account.currency] ||
                await getExchangeRate(account.currency, 'INR');

            const foreignBalance = Number(account.foreignBalance) || 0;
            const currentBookValue = Number(account.balance) || 0;
            const newMarketValue = foreignBalance * currentExchangeRate;
            const unrealizedGainLoss = newMarketValue - currentBookValue;

            report.push({
                accountId: account.id,
                accountName: account.name,
                accountCode: account.code,
                currency: account.currency,
                foreignBalance,
                currentBookValue,
                currentRate: currentExchangeRate,
                newMarketValue,
                unrealizedGainLoss
            });

            totalGainLoss += unrealizedGainLoss;
        }

        return {
            asOfDate,
            totalGainLoss,
            accounts: report
        };
    }

    /**
     * Run revaluation and post journal entries
     */
    async runRevaluation(companyId, asOfDate, customRates = {}, userId) {
        const preview = await this.previewRevaluation(companyId, asOfDate, customRates);

        if (preview.accounts.length === 0 || Math.abs(preview.totalGainLoss) < 0.01) {
            return { success: true, message: "No revaluation needed.", postedEntries: [] };
        }

        const postedEntries = [];

        // Create a single journal entry for all revaluations
        const entries = [];
        let grandTotalGainLoss = 0;

        for (const item of preview.accounts) {
            if (Math.abs(item.unrealizedGainLoss) < 0.01) continue;

            const isGain = item.unrealizedGainLoss > 0;
            const amount = Math.abs(item.unrealizedGainLoss);

            // Entry for the specific foreign account
            // If Gain (isGain=true): DR Account (Asset up), CR Exchange Gain (Income)
            // If Loss (isGain=false): DR Exchange Loss (Expense), CR Account (Asset down)

            // Note: Standard normal side depends on account type. 
            // Here we assume adjusting toward market value.

            if (isGain) {
                // Debit Account (Increase Value), Credit Exchange Gain
                entries.push({
                    accountCode: item.accountCode,
                    debit: amount,
                    credit: 0,
                    description: `Unrealized Exchange Gain revaluation @ ${item.currentRate}`
                });
            } else {
                // Credit Account (Decrease Value), Debit Exchange Loss
                entries.push({
                    accountCode: item.accountCode,
                    debit: 0,
                    credit: amount,
                    description: `Unrealized Exchange Loss revaluation @ ${item.currentRate}`
                });
            }

            grandTotalGainLoss += item.unrealizedGainLoss;
        }

        // Balancing entry for Exchange Gain/Loss
        if (grandTotalGainLoss !== 0) {
            const isGrandGain = grandTotalGainLoss > 0;
            const totalAmount = Math.abs(grandTotalGainLoss);

            entries.push({
                accountCode: STANDARD_ACCOUNTS.EXCHANGE_GAIN_LOSS.code,
                debit: isGrandGain ? 0 : totalAmount, // Loss is Debit, Gain is Credit
                credit: isGrandGain ? totalAmount : 0,
                description: `Total Unrealized Exchange ${isGrandGain ? 'Gain' : 'Loss'} for ${asOfDate}`
            });
        }

        if (entries.length > 0) {
            const journal = await doubleEntryService.createJournalEntry({
                companyId,
                date: new Date(asOfDate),
                reference: `REVAL-${new Date(asOfDate).toISOString().split('T')[0]}`,
                description: `Currency Revaluation as of ${asOfDate}`,
                entries,
                sourceType: 'revaluation',
                sourceId: `reval-${Date.now()}`,
                createdBy: userId
            });
            postedEntries.push(journal);
        }

        return {
            success: true,
            totalGainLoss: grandTotalGainLoss,
            postedEntries
        };
    }
}

export default new RevaluationService();
