// src/services/budget/BudgetScenarioService.js
// What-If Scenario Service for Budget Simulations
import prisma from "../../utils/prisma.js";

/**
 * Create a What-If scenario from an existing budget
 */
export const createScenario = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;
        const createdById = req.auth?.userId || req.auth?.employeeId;
        const { name, description, adjustments } = req.body;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const sourceBudget = await prisma.budget.findFirst({
            where: { id, companyId },
            include: { items: true },
        });

        if (!sourceBudget) {
            return res.status(404).json({ success: false, message: "Source budget not found" });
        }

        const scenarioName = name || `${sourceBudget.name} - Scenario`;

        // Check for duplicate scenario name
        const existing = await prisma.budget.findFirst({
            where: { companyId, name: scenarioName, fiscalYear: sourceBudget.fiscalYear },
        });

        if (existing) {
            return res.status(400).json({
                success: false,
                message: `Scenario "${scenarioName}" already exists for FY ${sourceBudget.fiscalYear}`,
            });
        }

        // Apply adjustments to items
        let totalBudgeted = 0;
        const scenarioItems = sourceBudget.items.map(item => {
            let adjustedAmount = item.budgetedAmount;

            if (adjustments) {
                // Check for category-specific adjustment
                const catAdjustment = adjustments.categories?.find(
                    adj => adj.categoryId === item.categoryId || adj.categoryName === item.categoryName
                );

                if (catAdjustment) {
                    if (catAdjustment.percentChange !== undefined) {
                        adjustedAmount = item.budgetedAmount * (1 + catAdjustment.percentChange / 100);
                    } else if (catAdjustment.absoluteChange !== undefined) {
                        adjustedAmount = item.budgetedAmount + catAdjustment.absoluteChange;
                    } else if (catAdjustment.newAmount !== undefined) {
                        adjustedAmount = catAdjustment.newAmount;
                    }
                } else if (adjustments.globalPercentChange !== undefined) {
                    // Apply global adjustment if no category-specific one
                    adjustedAmount = item.budgetedAmount * (1 + adjustments.globalPercentChange / 100);
                }
            }

            adjustedAmount = Math.max(0, adjustedAmount); // No negative budgets
            totalBudgeted += adjustedAmount;

            return {
                categoryType: item.categoryType,
                categoryId: item.categoryId,
                categoryName: item.categoryName,
                budgetedAmount: Math.round(adjustedAmount * 100) / 100,
                notes: `Scenario: ${item.notes || 'No notes'}`,
            };
        });

        // Create scenario budget
        const scenario = await prisma.budget.create({
            data: {
                companyId,
                name: scenarioName,
                description: description || `What-If scenario based on ${sourceBudget.name}`,
                fiscalYear: sourceBudget.fiscalYear,
                startDate: sourceBudget.startDate,
                endDate: sourceBudget.endDate,
                type: 'Project', // Use Project type for scenarios
                budgetFor: sourceBudget.budgetFor,
                status: 'Draft',
                totalBudgeted: Math.round(totalBudgeted * 100) / 100,
                warningThreshold: sourceBudget.warningThreshold,
                criticalThreshold: sourceBudget.criticalThreshold,
                createdById,
                linkedProjectId: id, // Link to source budget
                items: { create: scenarioItems },
            },
            include: { items: true },
        });

        res.status(201).json({
            success: true,
            message: "Scenario created successfully",
            data: {
                scenario,
                comparison: {
                    sourceBudgetTotal: sourceBudget.totalBudgeted,
                    scenarioTotal: totalBudgeted,
                    difference: totalBudgeted - sourceBudget.totalBudgeted,
                    percentChange: ((totalBudgeted - sourceBudget.totalBudgeted) / sourceBudget.totalBudgeted * 100).toFixed(2),
                },
            },
        });
    } catch (err) {
        console.error('[Budget Scenario] Error:', err);
        res.status(500).json({ success: false, message: "Failed to create scenario", error: err.message });
    }
};

/**
 * Compare two budgets side-by-side
 */
export const compareBudgets = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;
        const { compareToId } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        if (!compareToId) {
            return res.status(400).json({ success: false, message: "compareToId query parameter is required" });
        }

        const [budgetA, budgetB] = await Promise.all([
            prisma.budget.findFirst({ where: { id, companyId }, include: { items: true } }),
            prisma.budget.findFirst({ where: { id: compareToId, companyId }, include: { items: true } }),
        ]);

        if (!budgetA) {
            return res.status(404).json({ success: false, message: "First budget not found" });
        }
        if (!budgetB) {
            return res.status(404).json({ success: false, message: "Second budget not found" });
        }

        // Build comparison
        const categoryComparison = [];
        const allCategoryIds = new Set([
            ...budgetA.items.map(i => i.categoryId),
            ...budgetB.items.map(i => i.categoryId),
        ]);

        for (const categoryId of allCategoryIds) {
            const itemA = budgetA.items.find(i => i.categoryId === categoryId);
            const itemB = budgetB.items.find(i => i.categoryId === categoryId);

            const amountA = itemA?.budgetedAmount || 0;
            const amountB = itemB?.budgetedAmount || 0;
            const difference = amountB - amountA;
            const percentChange = amountA > 0 ? ((amountB - amountA) / amountA * 100) : (amountB > 0 ? 100 : 0);

            categoryComparison.push({
                categoryId,
                categoryName: itemA?.categoryName || itemB?.categoryName,
                budgetA: { name: budgetA.name, amount: amountA },
                budgetB: { name: budgetB.name, amount: amountB },
                difference,
                percentChange: Math.round(percentChange * 100) / 100,
                status: difference === 0 ? 'unchanged' : difference > 0 ? 'increased' : 'decreased',
            });
        }

        const summary = {
            budgetA: {
                id: budgetA.id,
                name: budgetA.name,
                fiscalYear: budgetA.fiscalYear,
                totalBudgeted: budgetA.totalBudgeted,
                categoriesCount: budgetA.items.length,
            },
            budgetB: {
                id: budgetB.id,
                name: budgetB.name,
                fiscalYear: budgetB.fiscalYear,
                totalBudgeted: budgetB.totalBudgeted,
                categoriesCount: budgetB.items.length,
            },
            comparison: {
                totalDifference: budgetB.totalBudgeted - budgetA.totalBudgeted,
                totalPercentChange: ((budgetB.totalBudgeted - budgetA.totalBudgeted) / budgetA.totalBudgeted * 100).toFixed(2),
                increasedCategories: categoryComparison.filter(c => c.status === 'increased').length,
                decreasedCategories: categoryComparison.filter(c => c.status === 'decreased').length,
                unchangedCategories: categoryComparison.filter(c => c.status === 'unchanged').length,
            },
        };

        res.json({
            success: true,
            data: {
                summary,
                categoryComparison: categoryComparison.sort((a, b) => b.difference - a.difference),
            },
        });
    } catch (err) {
        console.error('[Budget Compare] Error:', err);
        res.status(500).json({ success: false, message: "Failed to compare budgets", error: err.message });
    }
};

/**
 * Get all scenarios for a source budget
 */
export const getScenarios = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const scenarios = await prisma.budget.findMany({
            where: {
                companyId,
                linkedProjectId: id,
                type: 'Project',
            },
            include: { items: true },
            orderBy: { createdAt: 'desc' },
        });

        res.json({
            success: true,
            data: scenarios,
            total: scenarios.length,
        });
    } catch (err) {
        console.error('[Budget Scenarios] Error:', err);
        res.status(500).json({ success: false, message: "Failed to get scenarios", error: err.message });
    }
};

export default {
    createScenario,
    compareBudgets,
    getScenarios,
};
