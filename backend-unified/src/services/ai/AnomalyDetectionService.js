import { createLogger } from '../../common/middleware/logger.js';
import prisma from '../../utils/prisma.js';
import { getBudgetForecast } from '../budget/BudgetForecastAIService.js';

const logger = createLogger('anomaly-detection-service');

/**
 * SaaS Multi-tenant Anomaly Detection
 * Analyzes patterns using database-only queries (No Redis required)
 */
export class AnomalyDetectionService {
    /**
     * Scan recent transactions for a company and flag anomalies
     */
    async scanForAnomalies(companyId) {
        logger.info(`🔍 [ANOMALY] Scanning for company: ${companyId}`);
        const findings = [];

        try {
            // 1. Detect Spending Spikes (Expense)
            const expenseFindings = await this._checkExpenseSpikes(companyId);
            findings.push(...expenseFindings);

            // 2. Detect New Vendor Outliers
            const vendorFindings = await this._checkVendorOutliers(companyId);
            findings.push(...vendorFindings);

            // 3. Detect Budget Risks
            const budgetFindings = await this._checkBudgetRisks(companyId);
            findings.push(...budgetFindings);

            // Persist finding to database
            if (findings.length > 0) {
                await prisma.aIAnomaly.createMany({
                    data: findings.map(f => ({
                        companyId,
                        ...f
                    }))
                });
                logger.info(`🚩 [ANOMALY] Detected ${findings.length} issues in company ${companyId}`);
            }

            return findings;
        } catch (error) {
            logger.error(`❌ Anomaly Scan Fail: ${error.message}`);
            return [];
        }
    }

    /**
     * Check for budgets at high risk of overrun
     */
    async _checkBudgetRisks(companyId) {
        const anomalies = [];
        try {
            const activeBudgets = await prisma.budget.findMany({
                where: { companyId, status: 'Active' },
                select: { id: true, name: true }
            });

            for (const b of activeBudgets) {
                const forecast = await getBudgetForecast(b.id, companyId);

                if (forecast.riskAssessment.overallRisk === 'High') {
                    anomalies.push({
                        type: 'BUDGET_OVERRUN_RISK',
                        severity: 'HIGH',
                        description: `Budget \"${b.name}\" is at high risk of exceeding its limit. Projected spend: ₹${forecast.financialSummary.totalProjected.toLocaleString()}.`,
                        referenceType: 'BUDGET',
                        referenceId: b.id,
                        metadata: {
                            budgetName: b.name,
                            projectedTotal: forecast.financialSummary.totalProjected,
                            riskLevel: forecast.riskAssessment.overallRisk
                        }
                    });
                }
            }
        } catch (error) {
            logger.warn(`Budget risk scan failed for ${companyId}: ${error.message}`);
        }
        return anomalies;
    }

    /**
     * Check for expenses that are significantly higher than the average for that category
     */
    async _checkExpenseSpikes(companyId) {
        const anomalies = [];
        const sevenDaysAgo = new Date();
        sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

        // Get latest expenses
        const recentExpenses = await prisma.expense.findMany({
            where: {
                companyId,
                date: { gte: sevenDaysAgo },
                status: { not: 'Rejected' }
            },
            include: { category: true }
        });

        for (const expense of recentExpenses) {
            if (!expense.categoryId) continue;

            // Calculate average for this company + category (last 6 months)
            const sixMonthsAgo = new Date();
            sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

            const stats = await prisma.expense.aggregate({
                where: {
                    companyId,
                    categoryId: expense.categoryId,
                    date: { gte: sixMonthsAgo },
                    id: { not: expense.id }
                },
                _avg: { amount: true },
                _count: { id: true }
            });

            const avg = stats._avg.amount || 0;
            const count = stats._count.id || 0;

            // Threshold: 3x the average and at least 5 previous records exist
            if (count >= 3 && expense.amount > (avg * 3)) {
                anomalies.push({
                    type: 'SPENDING_SPIKE',
                    severity: expense.amount > (avg * 10) ? 'HIGH' : 'MEDIUM',
                    description: `Unusual spending spike: ₹${expense.amount.toLocaleString()} for "${expense.description}". Category average is ₹${Math.round(avg).toLocaleString()}.`,
                    referenceType: 'EXPENSE',
                    referenceId: expense.id,
                    metadata: { actual: expense.amount, average: avg, multiplier: expense.amount / avg }
                });
            }
        }

        return anomalies;
    }

    /**
     * Check for first-time large payments to vendors
     */
    async _checkVendorOutliers(companyId) {
        const anomalies = [];
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        // Find large transactions to vendors in the last 30 days
        const largeBills = await prisma.vendorTransaction.findMany({
            where: {
                companyId,
                date: { gte: thirtyDaysAgo },
                totalAmount: { gte: 100000 } // ₹1 Lakh threshold
            }
        });

        for (const bill of largeBills) {
            if (!bill.vendorId) continue;

            // Check if this is one of the first 3 transactions with this vendor
            const prevCount = await prisma.vendorTransaction.count({
                where: {
                    companyId,
                    vendorId: bill.vendorId,
                    date: { lt: bill.date }
                }
            });

            if (prevCount < 3) {
                anomalies.push({
                    type: 'NEW_VENDOR_OUTLIER',
                    severity: 'MEDIUM',
                    description: `Large payment (₹${bill.totalAmount.toLocaleString()}) to a relatively new vendor. This is only the #${prevCount + 1} transaction with them.`,
                    referenceType: 'BILL',
                    referenceId: bill.id,
                    metadata: { vendorId: bill.vendorId, transactionSequence: prevCount + 1 }
                });
            }
        }

        return anomalies;
    }
}

export const anomalyDetectionService = new AnomalyDetectionService();
export default anomalyDetectionService;
