import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { ReportingEngine } from "./ReportingEngine.js";

const logger = createLogger("cfo-benchmark-service");

/**
 * CFOBenchmarkService - Strategic Financial Intelligence for CFOs
 * Provides benchmarking, runway analysis, and efficiency metrics.
 */
export class CFOBenchmarkService {
    /**
     * getCFOOverview - Consolidated benchmarks for the executive suite
     */
    static async getCFOOverview(companyId) {
        try {
            const now = new Date();
            const sixMonthsAgo = new Date(now.getFullYear(), now.getMonth() - 6, 1);

            // 1. Get Base Financials
            const [dashboard, cashFlow, bankAccounts] = await Promise.all([
                ReportingEngine.getDashboardMetrics(companyId),
                ReportingEngine.getCashFlowSummary(companyId, 6),
                prisma.bankAccount.findMany({ where: { companyId, isActive: true } })
            ]);

            const totalCash = bankAccounts.reduce((sum, acc) => sum + (acc.currentBalance || 0), 0);

            // 2. Calculate Burn Rate (Average of last 3 months expenses)
            const monthlyData = cashFlow.monthly || [];
            const last3Months = monthlyData.slice(-3);
            const avgBurn = last3Months.length > 0
                ? last3Months.reduce((sum, m) => sum + m.expense, 0) / last3Months.length
                : 0;
            const avgIncome = last3Months.length > 0
                ? last3Months.reduce((sum, m) => sum + m.income, 0) / last3Months.length
                : 0;

            const netBurn = Math.max(0, avgBurn - avgIncome);
            const runway = netBurn > 0 ? (totalCash / netBurn).toFixed(1) : "Infinite";

            // 3. Efficiency Benchmarks
            const arAging = await ReportingEngine.getARAging(companyId);
            const apAging = await ReportingEngine.getAPAging(companyId);

            const totalReceivables = arAging.totalOutstanding;
            const totalPayables = apAging.totalPayables;

            // DPO (Days Payable Outstanding)
            // (AP / Cost of Goods Sold) * Days
            // Using expenses as a proxy for COGS if not strictly separated
            const annualExpenses = monthlyData.reduce((sum, m) => sum + m.expense, 0) * 2; // Annualized from 6 months
            const dpo = annualExpenses > 0 ? ((totalPayables / annualExpenses) * 365).toFixed(0) : "0";

            // 4. Benchmarking Logic
            const benchmarks = [
                {
                    metric: "Quick Ratio",
                    value: dashboard.ratios.liquidity.quickRatio,
                    target: "1.2 - 2.0",
                    status: this.evaluateStatus(parseFloat(dashboard.ratios.liquidity.quickRatio), 1.2, 2.0),
                    insight: "Measures your ability to meet short-term obligations without selling inventory."
                },
                {
                    metric: "DSO (Days Sales Outstanding)",
                    value: dashboard.ratios.efficiency.dso,
                    target: "< 30 days",
                    status: this.evaluateStatus(parseFloat(dashboard.ratios.efficiency.dso), 0, 30, true),
                    insight: "How long it takes to collect money after a sale. Lower is better."
                },
                {
                    metric: "DPO (Days Payable Outstanding)",
                    value: dpo,
                    target: "30 - 45 days",
                    status: this.evaluateStatus(parseFloat(dpo), 30, 45),
                    insight: "How long you take to pay your vendors. Strategic延期 preserves cash."
                },
                {
                    metric: "Net Margin",
                    value: `${dashboard.ratios.profitability.netMargin}%`,
                    target: "15% - 25%",
                    status: this.evaluateStatus(parseFloat(dashboard.ratios.profitability.netMargin), 15, 25),
                    insight: "Profit after all expenses. Key indicator of long-term viability."
                },
                {
                    metric: "Cash Runway",
                    value: `${runway} Months`,
                    target: "> 12 Months",
                    status: runway === "Infinite" ? "Good" : this.evaluateStatus(parseFloat(runway), 6, 12),
                    insight: "Survival time at current burn rate without new investment/revenue growth."
                }
            ];

            return {
                companyId,
                generatedAt: now,
                totalCash,
                runway,
                avgMonthlyBurn: avgBurn,
                avgMonthlyIncome: avgIncome,
                benchmarks,
                healthScore: dashboard.healthScore,
                liquidity: dashboard.liquidity,
                // Strategic Action Items
                actionItems: this.generateActionItems(benchmarks)
            };

        } catch (error) {
            logger.error(`Error in getCFOOverview: ${error.message}`);
            throw error;
        }
    }

    /**
     * evaluateStatus - Helper to determine Status (Good, Caution, Critical)
     */
    static evaluateStatus(val, min, max, lowerIsBetter = false) {
        if (isNaN(val)) return "N/A";

        if (lowerIsBetter) {
            if (val <= min) return "Good";
            if (val <= max) return "Caution";
            return "Critical";
        } else {
            if (val >= max) return "Good";
            if (val >= min) return "Caution";
            return "Critical";
        }
    }

    /**
     * generateActionItems - AI-lite logic to suggest CFO actions
     */
    static generateActionItems(benchmarks) {
        const items = [];
        const dso = benchmarks.find(b => b.metric === "DSO (Days Sales Outstanding)");
        const runway = benchmarks.find(b => b.metric === "Cash Runway");
        const margin = benchmarks.find(b => b.metric === "Net Margin");

        if (dso?.status === "Critical") {
            items.push({
                priority: "High",
                task: "Optimize Collections",
                description: "DSO is above 30 days. Consider automated WhatsApp reminders or offering early payment discounts."
            });
        }

        if (runway?.status === "Critical") {
            items.push({
                priority: "Critical",
                task: "Capital Injection / Cost Cutting",
                description: "Cash runway is below 6 months. Urgent review of operating expenses required."
            });
        }

        if (margin?.status !== "Good" && margin?.value !== "N/A") {
            items.push({
                priority: "Medium",
                task: "Vendor Negotiation",
                description: "Net margins are below target. Renegotiate with top 5 vendors to reduce unit costs."
            });
        }

        if (items.length === 0) {
            items.push({
                priority: "Low",
                task: "Strategic Investment",
                description: "Financials are healthy. Consider expanding inventory or investing in market growth."
            });
        }

        return items;
    }
}
