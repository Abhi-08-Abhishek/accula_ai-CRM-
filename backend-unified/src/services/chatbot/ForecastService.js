import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { cashFlowForecastService } from "../banking/cashFlowForecastService.js";
import { CFOBenchmarkService } from "../reporting/CFOBenchmarkService.js";

const logger = createLogger('ForecastService');

export class ForecastService {
    constructor(llmService) {
        this.llmService = llmService;
    }

    /**
     * Generate a financial forecast for a company
     */
    async generateForecast(companyId, monthsForward = 6) {
        logger.info(`🔮 Generating financial forecast for company: ${companyId}`);

        try {
            // 1. Gather historical data (Last 12 months)
            const historicalData = await this._gatherHistoricalData(companyId);

            // 2. Gather Statistical Patterns (Phase 9 Consolidation)
            const statisticalPatterns = await cashFlowForecastService.generateForecast(companyId, 90);

            // 3. Gather Strategic Benchmarks (Phase 9 Consolidation)
            const benchmarks = await CFOBenchmarkService.getCFOOverview(companyId);

            // 4. Prepare analysis prompt for LLM
            const forecastPrompt = `You are a Senior Strategic Financial Advisor. Analyze this comprehensive historical, statistical, and benchmarking data to predict the next ${monthsForward} months.
            
HISTORICAL PERFORMANCE (Last 12 Months):
${JSON.stringify(historicalData, null, 2)}

STATISTICAL PATTERNS (Bank Transaction Analysis):
- Recurring Inflows detected: ${statisticalPatterns.recurringDetected}
- Monthly Inflow Trend: ${statisticalPatterns.monthlyTrends.avgMonthlyInflow}
- Monthly Outflow Trend: ${statisticalPatterns.monthlyTrends.avgMonthlyOutflow}

EXECUTIVE BENCHMARKS (CFO Intelligence):
- Current Cash: ${benchmarks.totalCash}
- Current Runway: ${benchmarks.runway} months
- Health Score: ${benchmarks.healthScore}/100
- Critical Action Items: ${benchmarks.actionItems.map(i => i.task).join(', ')}

INSTRUCTIONS:
1. Synthesize historical growth with statistical transaction patterns.
2. Consider the current CFO Action Items (e.g., if "Optimize Collections" is high priority, predict improved DSO/Income).
3. Predict the next ${monthsForward} months of "predictedIncome" and "predictedExpenses".
4. Provide high-level "businessInsights" that specifically reference the benchmarks.
5. Identify any "anomalies" or risks in the cash flow forecast.

RESPONSE FORMAT:
Return ONLY a JSON array of monthly objects:
[
  {
    "month": "YYYY-MM",
    "predictedIncome": 125000.50,
    "predictedExpenses": 95000.00,
    "roi": 31.5,
    "confidence": 0.85,
    "businessInsights": "Concise reasoning linked to benchmarks",
    "riskLevel": "Low/Medium/High"
  }
]`;

            // 3. Call LLM to generate projections
            const result = await this.llmService._callOpenRouter(forecastPrompt, false, companyId); // Use standard model for deep analysis

            // Robust JSON extraction
            let jsonText = result.text;
            const jsonMatch = jsonText.match(/\[[\s\S]*\]/);
            if (jsonMatch) {
                jsonText = jsonMatch[0];
            } else {
                // Try to clean markdown
                jsonText = jsonText.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();
            }

            // Validate that we have JSON-like content before parsing
            if (!jsonText.startsWith('[') && !jsonText.startsWith('{')) {
                logger.warn(`LLM returned non-JSON response: "${jsonText.substring(0, 50)}..."`);
                throw new Error('LLM did not return valid JSON forecast data. Insufficient historical data or model limitation.');
            }

            let monthlyForecasts;
            try {
                monthlyForecasts = JSON.parse(jsonText);
            } catch (parseError) {
                logger.warn(`JSON parse failed: ${parseError.message}`);
                throw new Error(`Invalid JSON from LLM: ${parseError.message}`);
            }

            // 4. Upsert forecasts in database
            for (const forecast of monthlyForecasts) {
                // Calculate ROI if not provided by LLM or for verification
                const income = forecast.predictedIncome || 0;
                const expenses = forecast.predictedExpenses || 0;
                const calculatedRoi = expenses > 0 ? ((income - expenses) / expenses) * 100 : 0;

                await prisma.forecast.upsert({
                    where: {
                        companyId_month: {
                            companyId,
                            month: forecast.month
                        }
                    },
                    update: {
                        predictedIncome: income,
                        predictedExpenses: expenses,
                        roi: forecast.roi || calculatedRoi,
                        businessInsights: forecast.businessInsights || '',
                        confidence: forecast.confidence || 0.5,
                        metadata: {
                            riskLevel: forecast.riskLevel || 'Low'
                        }
                    },
                    create: {
                        companyId,
                        month: forecast.month,
                        predictedIncome: income,
                        predictedExpenses: expenses,
                        roi: forecast.roi || calculatedRoi,
                        businessInsights: forecast.businessInsights || '',
                        confidence: forecast.confidence || 0.5,
                        metadata: {
                            riskLevel: forecast.riskLevel || 'Low'
                        }
                    }
                });
            }

            return monthlyForecasts;
        } catch (error) {
            logger.error(`Forecast generation failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Run a "What-if" financial simulation
     * @param {string} companyId - The tenant ID
     * @param {object} scenario - { adjustments: [{ type, amount, percentage, mode, description }] }
     */
    async runSimulation(companyId, scenario = {}, monthsForward = 6) {
        logger.info(`🧪 Running financial simulation for company: ${companyId} - Scenario: ${scenario.description || 'Custom'}`);

        try {
            // 1. Gather baseline data
            const historicalData = await this._gatherHistoricalData(companyId);
            const statisticalPatterns = await cashFlowForecastService.generateForecast(companyId, 90);
            const benchmarks = await CFOBenchmarkService.getCFOOverview(companyId);

            // 2. Format adjustments for the prompt
            const adjustmentsText = (scenario.adjustments || []).map(adj => {
                const change = adj.amount ? `₹${adj.amount}` : `${adj.percentage}%`;
                return `- ${adj.description}: ${adj.mode === 'add' ? 'Increase' : 'Multiply'} ${adj.type} by ${change}`;
            }).join('\n');

            // 3. Prepare Simulation Prompt
            const simulationPrompt = `You are a Senior Strategic Financial Advisor. Perform a "WHAT-IF" simulation based on the provided scenario.
            
SCENARIO ADJUSTMENTS:
${adjustmentsText || "No adjustments - generating baseline simulation."}

BASELINE DATA (Historical):
${JSON.stringify(historicalData, null, 2)}

STATISTICAL PATTERNS:
- Recurring Inflows: ${statisticalPatterns.recurringDetected}
- Avg Monthly Inflow: ${statisticalPatterns.monthlyTrends.avgMonthlyInflow}
- Avg Monthly Outflow: ${statisticalPatterns.monthlyTrends.avgMonthlyOutflow}

CURRENT BENCHMARKS:
- Cash: ${benchmarks.totalCash}
- Runway: ${benchmarks.runway} months
- Health Score: ${benchmarks.healthScore}/100

INSTRUCTIONS:
1. Apply the SCENARIO ADJUSTMENTS to the baseline data mathematicaly.
2. Predict the next ${monthsForward} months of "predictedIncome" and "predictedExpenses" under this specific scenario.
3. Compare this simulation vs standard projections in your "businessInsights".
4. Identify if this scenario increases or decreases the "Health Score" or "Runway".

RESPONSE FORMAT:
Return ONLY a JSON array of monthly objects:
[
  {
    "month": "YYYY-MM",
    "predictedIncome": 125000,
    "predictedExpenses": 95000,
    "confidence": 0.8,
    "businessInsights": "Impact analysis of the scenario",
    "riskLevel": "Low/Medium/High",
    "scenarioImpact": "Positive/Negative/Neutral"
  }
]`;

            // 4. Call LLM (standard model for deep reasoning)
            const result = await this.llmService._callOpenRouter(simulationPrompt, false, companyId);

            // Robust JSON extraction
            let jsonText = result.text.match(/\[[\s\S]*\]/)?.[0] || result.text.replace(/```json\n?|```/g, '').trim();
            const simulationForecast = JSON.parse(jsonText);

            return {
                scenario: scenario.description || 'Custom Simulation',
                adjustments: scenario.adjustments,
                forecast: simulationForecast,
                summary: simulationForecast[0]?.businessInsights || "Simulation completed successfully."
            };
        } catch (error) {
            logger.error(`Simulation failed: ${error.message}`);
            throw error;
        }
    }

    /**
     * Gather historical monthly aggregates
     */
    async _gatherHistoricalData(companyId) {
        const twelveMonthsAgo = new Date();
        twelveMonthsAgo.setMonth(twelveMonthsAgo.getMonth() - 12);
        twelveMonthsAgo.setDate(1);

        // Fetch Invoices (Income)
        const invoices = await prisma.invoice.findMany({
            where: {
                companyId,
                issueDate: { gte: twelveMonthsAgo },
                status: { in: ['Paid', 'PartiallyPaid', 'Unpaid', 'sent'] }
            },
            select: { totalAmount: true, issueDate: true }
        });

        // Fetch Expenses
        const expenses = await prisma.expense.findMany({
            where: {
                companyId,
                date: { gte: twelveMonthsAgo },
                status: 'Paid'
            },
            select: { amount: true, date: true }
        });

        // Group by month
        const monthlyData = {};

        // Process Invoices
        invoices.forEach(inv => {
            const month = inv.issueDate.toISOString().substring(0, 7);
            if (!monthlyData[month]) monthlyData[month] = { income: 0, expenses: 0 };
            monthlyData[month].income += inv.totalAmount;
        });

        // Process Expenses
        expenses.forEach(exp => {
            const month = exp.date.toISOString().substring(0, 7);
            if (!monthlyData[month]) monthlyData[month] = { income: 0, expenses: 0 };
            monthlyData[month].expenses += exp.amount;
        });

        return Object.entries(monthlyData)
            .sort(([a], [b]) => a.localeCompare(b))
            .map(([month, data]) => ({ month, ...data }));
    }
}

// Singleton helper
let forecastService = null;
export const getForecastService = (llmService) => {
    if (!forecastService && llmService) {
        forecastService = new ForecastService(llmService);
    }
    return forecastService;
};

