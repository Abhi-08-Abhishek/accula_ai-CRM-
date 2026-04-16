
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger('cash-flow-forecast');

class CashFlowForecastService {
    /**
     * Generate cash flow forecast for a company
     * @param {string} companyId 
     * @param {number} days - Forecast horizon (30, 60, 90)
     */
    async generateForecast(companyId, days = 30) {
        // 1. Get current liquid balance (sum of all bank accounts)
        const bankAccounts = await prisma.bankAccount.findMany({
            where: { companyId, isActive: true }
        });

        const startingBalance = bankAccounts.reduce((sum, acc) => sum + (acc.currentBalance || 0), 0);

        // 2. Fetch historical transactions (last 6 months) for pattern detection
        const sixMonthsAgo = new Date();
        sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

        const history = await prisma.bankTransaction.findMany({
            where: {
                companyId,
                date: { gte: sixMonthsAgo }
            },
            orderBy: { date: 'asc' }
        });

        // 3. Detect Recurring Transactions
        const recurringPatterns = this.detectRecurringTransactions(history);

        // 4. Calculate Average Burn Rate / Growth Rate
        const monthlyStats = this.calculateMonthlyTrends(history);

        // 5. Project Forward
        const forecast = [];
        let currentProjectedBalance = startingBalance;
        const now = new Date();

        for (let i = 1; i <= days; i++) {
            const forecastDate = new Date(now);
            forecastDate.setDate(now.getDate() + i);

            let dayInflow = 0;
            let dayOutflow = 0;

            // Apply recurring patterns
            for (const pattern of recurringPatterns) {
                if (this.isTransactionDueOn(pattern, forecastDate)) {
                    if (pattern.type === 'Deposit') dayInflow += pattern.averageAmount;
                    else dayOutflow += pattern.averageAmount;
                }
            }

            // Apply general baseline (daily average of non-recurring)
            const dailyInflowBaseline = (monthlyStats.avgMonthlyInflow - this.sumRecurring(recurringPatterns, 'Deposit')) / 30;
            const dailyOutflowBaseline = (monthlyStats.avgMonthlyOutflow - this.sumRecurring(recurringPatterns, 'Withdrawal')) / 30;

            dayInflow += Math.max(0, dailyInflowBaseline);
            dayOutflow += Math.max(0, dailyOutflowBaseline);

            currentProjectedBalance += (dayInflow - dayOutflow);

            forecast.push({
                date: forecastDate.toISOString().split('T')[0],
                inflow: Number(dayInflow.toFixed(2)),
                outflow: Number(dayOutflow.toFixed(2)),
                balance: Number(currentProjectedBalance.toFixed(2))
            });
        }

        return {
            startingBalance,
            endingBalance: currentProjectedBalance,
            recurringDetected: recurringPatterns.length,
            monthlyTrends: monthlyStats,
            forecast
        };
    }

    /**
     * Group transactions by description and find patterns
     */
    detectRecurringTransactions(history) {
        const groups = {};
        for (const txn of history) {
            // Normalize description for better grouping
            const key = txn.description.substring(0, 15).toLowerCase().trim();
            if (!groups[key]) groups[key] = [];
            groups[key].push(txn);
        }

        const patterns = [];
        for (const key in groups) {
            const txns = groups[key];
            if (txns.length < 3) continue; // Need at least 3 occurrences

            // Check for consistency in amount and timing
            const averageAmount = txns.reduce((sum, t) => sum + t.amount, 0) / txns.length;
            const amounts = txns.map(t => t.amount);
            const stdDev = Math.sqrt(amounts.map(x => Math.pow(x - averageAmount, 2)).reduce((a, b) => a + b) / amounts.length);

            // If amount is consistent (within 10% CV)
            if (stdDev / averageAmount < 0.1) {
                // Check frequency
                const intervals = [];
                for (let i = 1; i < txns.length; i++) {
                    const diff = (new Date(txns[i].date) - new Date(txns[i - 1].date)) / (1000 * 60 * 60 * 24);
                    intervals.push(diff);
                }
                const avgInterval = intervals.reduce((a, b) => a + b) / intervals.length;

                if (avgInterval >= 25 && avgInterval <= 35) {
                    patterns.push({
                        description: txns[0].description,
                        type: txns[0].type,
                        averageAmount,
                        frequency: 'monthly',
                        lastDate: txns[txns.length - 1].date,
                        dayOfMonth: new Date(txns[txns.length - 1].date).getDate()
                    });
                }
            }
        }
        return patterns;
    }

    isTransactionDueOn(pattern, date) {
        if (pattern.frequency === 'monthly') {
            return date.getDate() === pattern.dayOfMonth;
        }
        return false;
    }

    calculateMonthlyTrends(history) {
        if (history.length === 0) return { avgMonthlyInflow: 0, avgMonthlyOutflow: 0 };

        const months = {};
        for (const txn of history) {
            const key = `${txn.date.getFullYear()}-${txn.date.getMonth()}`;
            if (!months[key]) months[key] = { inflow: 0, outflow: 0 };
            if (txn.type === 'Deposit') months[key].inflow += txn.amount;
            else months[key].outflow += txn.amount;
        }

        const monthKeys = Object.keys(months);
        const totalInflow = monthKeys.reduce((sum, k) => sum + months[k].inflow, 0);
        const totalOutflow = monthKeys.reduce((sum, k) => sum + months[k].outflow, 0);

        return {
            avgMonthlyInflow: totalInflow / monthKeys.length,
            avgMonthlyOutflow: totalOutflow / monthKeys.length,
            count: monthKeys.length
        };
    }

    sumRecurring(patterns, type) {
        return patterns.filter(p => p.type === type).reduce((sum, p) => sum + p.averageAmount, 0);
    }
}

export const cashFlowForecastService = new CashFlowForecastService();
export default cashFlowForecastService;
