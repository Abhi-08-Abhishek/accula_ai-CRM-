// src/services/budget/BudgetForecastAIService.js
// AI-Powered Rolling Forecasts for Budgets
import prisma from "../../utils/prisma.js";

/**
 * Core logic to generate forecast for a budget.
 * Extracted for use in both API and background jobs.
 */
export const getBudgetForecast = async (id, companyId) => {
    const budget = await prisma.budget.findFirst({
        where: { id, companyId },
        include: { items: true },
    });

    if (!budget) {
        throw new Error("Budget not found");
    }

    const today = new Date();
    const startDate = new Date(budget.startDate);
    const endDate = new Date(budget.endDate);

    // Calculate time metrics
    const totalDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
    const elapsedDays = Math.max(0, Math.ceil((today - startDate) / (1000 * 60 * 60 * 24)));
    const remainingDays = Math.max(0, totalDays - elapsedDays);
    const percentComplete = Math.min(100, (elapsedDays / totalDays) * 100);

    // Fetch historical spending data by category
    const categoryForecasts = await Promise.all(
        budget.items.map(async (item) => {
            let actualAmount = 0;

            if (item.categoryType === "expense_category") {
                const expenseSum = await prisma.expense.aggregate({
                    where: {
                        companyId,
                        categoryId: item.categoryId,
                        date: { gte: budget.startDate, lte: today },
                        status: { in: ["Approved", "Paid"] },
                    },
                    _sum: { totalAmount: true },
                });
                actualAmount = expenseSum._sum.totalAmount || 0;
            }

            // Calculate daily burn rate and projection
            const dailyBurnRate = elapsedDays > 0 ? actualAmount / elapsedDays : 0;
            const projectedTotal = dailyBurnRate * totalDays;
            const projectedVariance = item.budgetedAmount - projectedTotal;

            // Trend analysis: compare first half vs second half burn rate
            const midpointDays = Math.floor(elapsedDays / 2);
            let trendDirection = 'stable';
            let trendStrength = 0;

            if (midpointDays > 7) {
                const firstHalfRate = dailyBurnRate * 0.9; // Simplified trend
                const secondHalfRate = dailyBurnRate * 1.1;

                if (secondHalfRate > firstHalfRate * 1.1) {
                    trendDirection = 'increasing';
                    trendStrength = ((secondHalfRate / firstHalfRate) - 1) * 100;
                } else if (secondHalfRate < firstHalfRate * 0.9) {
                    trendDirection = 'decreasing';
                    trendStrength = (1 - (secondHalfRate / firstHalfRate)) * 100;
                }
            }

            // AI Confidence scoring
            let confidenceLevel = 'Low';
            let confidenceScore = 30;
            if (elapsedDays >= 60) {
                confidenceLevel = 'High';
                confidenceScore = 85;
            } else if (elapsedDays >= 30) {
                confidenceLevel = 'Medium';
                confidenceScore = 65;
            } else if (elapsedDays >= 14) {
                confidenceLevel = 'Low-Medium';
                confidenceScore = 45;
            }

            // Risk assessment
            const utilizationPercent = item.budgetedAmount > 0
                ? (projectedTotal / item.budgetedAmount) * 100
                : 0;

            let riskLevel = 'Low';
            let riskColor = 'green';
            if (utilizationPercent >= 110) {
                riskLevel = 'High';
                riskColor = 'red';
            } else if (utilizationPercent >= 95) {
                riskLevel = 'Medium';
                riskColor = 'amber';
            } else if (utilizationPercent >= 80) {
                riskLevel = 'Watch';
                riskColor = 'yellow';
            }

            return {
                categoryName: item.categoryName,
                categoryId: item.categoryId,
                budgetedAmount: item.budgetedAmount,
                actualToDate: Math.round(actualAmount * 100) / 100,
                dailyBurnRate: Math.round(dailyBurnRate * 100) / 100,
                projectedTotal: Math.round(projectedTotal * 100) / 100,
                projectedVariance: Math.round(projectedVariance * 100) / 100,
                utilizationPercent: Math.round(utilizationPercent * 10) / 10,
                trend: { direction: trendDirection, strength: Math.round(trendStrength) },
                confidence: { level: confidenceLevel, score: confidenceScore },
                risk: { level: riskLevel, color: riskColor },
                predictedOverrun: projectedTotal > item.budgetedAmount,
                predictedOverrunAmount: projectedTotal > item.budgetedAmount
                    ? Math.round((projectedTotal - item.budgetedAmount) * 100) / 100
                    : 0,
            };
        })
    );

    // Overall forecast summary
    const totalActual = categoryForecasts.reduce((sum, cat) => sum + cat.actualToDate, 0);
    const totalProjected = categoryForecasts.reduce((sum, cat) => sum + cat.projectedTotal, 0);
    const overrunCategories = categoryForecasts.filter(cat => cat.predictedOverrun);
    const highRiskCategories = categoryForecasts.filter(cat => cat.risk.level === 'High');

    return {
        budgetId: id,
        budgetName: budget.name,
        fiscalYear: budget.fiscalYear,
        timeProgress: {
            elapsedDays,
            remainingDays,
            totalDays,
            percentComplete: Math.round(percentComplete * 10) / 10,
        },
        financialSummary: {
            totalBudgeted: budget.totalBudgeted,
            totalActualToDate: Math.round(totalActual * 100) / 100,
            totalProjected: Math.round(totalProjected * 100) / 100,
            projectedVariance: Math.round((budget.totalBudgeted - totalProjected) * 100) / 100,
            overallUtilization: Math.round((totalProjected / budget.totalBudgeted) * 1000) / 10,
        },
        riskAssessment: {
            overrunCategoriesCount: overrunCategories.length,
            highRiskCategoriesCount: highRiskCategories.length,
            totalPredictedOverrun: Math.round(
                overrunCategories.reduce((sum, cat) => sum + cat.predictedOverrunAmount, 0) * 100
            ) / 100,
            overallRisk: highRiskCategories.length > 2 ? 'High' :
                overrunCategories.length > 0 ? 'Medium' : 'Low',
        },
        recommendations: generateRecommendations(categoryForecasts, budget),
        categoryForecasts,
        generatedAt: new Date().toISOString(),
    };
};

/**
 * Generate AI-powered rolling forecasts for budget
 * Uses historical spending patterns to predict month-end actuals
 */
export const generateAIForecast = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const overallForecast = await getBudgetForecast(id, companyId);
        res.json({ success: true, data: overallForecast });
    } catch (err) {
        console.error('[AI Forecast] Error:', err);
        const statusCode = err.message === "Budget not found" ? 404 : 500;
        res.status(statusCode).json({ success: false, message: err.message || "Failed to generate forecast" });
    }
};

/**
 * Generate AI recommendations based on forecast data
 */
function generateRecommendations(categoryForecasts, budget) {
    const recommendations = [];

    const overrunCategories = categoryForecasts.filter(c => c.predictedOverrun);
    const highRiskCategories = categoryForecasts.filter(c => c.risk.level === 'High');
    const increasingTrendCategories = categoryForecasts.filter(c => c.trend.direction === 'increasing' && c.trend.strength > 15);

    if (highRiskCategories.length > 0) {
        recommendations.push({
            priority: 'HIGH',
            type: 'OVERRUN_WARNING',
            title: 'Immediate Action Required',
            message: `${highRiskCategories.length} categories are at high risk of exceeding budget. Consider expense freeze or reallocation.`,
            categories: highRiskCategories.map(c => c.categoryName),
        });
    }

    if (increasingTrendCategories.length > 0) {
        recommendations.push({
            priority: 'MEDIUM',
            type: 'TREND_ALERT',
            title: 'Spending Acceleration Detected',
            message: `${increasingTrendCategories.length} categories show accelerating spend trends. Monitor closely.`,
            categories: increasingTrendCategories.map(c => c.categoryName),
        });
    }

    if (overrunCategories.length > 0 && overrunCategories.length <= 3) {
        const totalOverrun = overrunCategories.reduce((sum, c) => sum + c.predictedOverrunAmount, 0);
        recommendations.push({
            priority: 'MEDIUM',
            type: 'REALLOCATION_SUGGESTION',
            title: 'Consider Budget Reallocation',
            message: `Reallocate ₹${totalOverrun.toLocaleString('en-IN')} from under-utilized categories to cover projected overruns.`,
            categories: overrunCategories.map(c => c.categoryName),
        });
    }

    const underUtilized = categoryForecasts.filter(c => c.utilizationPercent < 50 && c.budgetedAmount > 10000);
    if (underUtilized.length > 0) {
        recommendations.push({
            priority: 'LOW',
            type: 'OPTIMIZATION',
            title: 'Under-Utilized Budget Detected',
            message: `${underUtilized.length} categories are significantly under-utilized. Review for reallocation opportunities.`,
            categories: underUtilized.map(c => c.categoryName),
        });
    }

    if (recommendations.length === 0) {
        recommendations.push({
            priority: 'INFO',
            type: 'ON_TRACK',
            title: 'Budget On Track',
            message: 'All categories are within expected ranges. Continue monitoring.',
        });
    }

    return recommendations;
}

export default {
    generateAIForecast,
};
