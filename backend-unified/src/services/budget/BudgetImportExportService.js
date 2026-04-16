// src/services/budget/BudgetImportExportService.js
// Budget Import/Export Service for CSV/Excel handling
import prisma from "../../utils/prisma.js";

/**
 * Export budget to JSON format (for Excel conversion in frontend)
 */
export const exportBudget = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;
        const { format = 'json' } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
            include: {
                items: true,
                periods: { include: { items: true } },
            },
        });

        if (!budget) {
            return res.status(404).json({ success: false, message: "Budget not found" });
        }

        // Prepare export data
        const exportData = {
            budgetInfo: {
                name: budget.name,
                description: budget.description,
                fiscalYear: budget.fiscalYear,
                startDate: budget.startDate,
                endDate: budget.endDate,
                type: budget.type,
                budgetFor: budget.budgetFor,
                totalBudgeted: budget.totalBudgeted,
                totalActual: budget.totalActual,
                variance: budget.variance,
            },
            categories: budget.items.map(item => ({
                categoryName: item.categoryName,
                categoryType: item.categoryType,
                categoryId: item.categoryId,
                budgetedAmount: item.budgetedAmount,
                actualAmount: item.actualAmount,
                variance: item.variance,
                notes: item.notes,
            })),
            periods: budget.periods.map(period => ({
                period: period.period,
                startDate: period.startDate,
                endDate: period.endDate,
                totalBudgeted: period.totalBudgeted,
                totalActual: period.totalActual,
            })),
        };

        // CSV format conversion
        if (format === 'csv') {
            const csvRows = [
                ['Category Name', 'Category Type', 'Budgeted Amount', 'Actual Amount', 'Variance', 'Notes'],
                ...exportData.categories.map(cat => [
                    cat.categoryName,
                    cat.categoryType,
                    cat.budgetedAmount,
                    cat.actualAmount,
                    cat.variance,
                    cat.notes || '',
                ]),
            ];

            const csvContent = csvRows.map(row => row.join(',')).join('\n');

            res.setHeader('Content-Type', 'text/csv');
            res.setHeader('Content-Disposition', `attachment; filename="budget-${budget.name}-${budget.fiscalYear}.csv"`);
            return res.send(csvContent);
        }

        res.json({
            success: true,
            data: exportData,
            metadata: {
                exportedAt: new Date().toISOString(),
                budgetId: id,
            },
        });
    } catch (err) {
        console.error('[Budget Export] Error:', err);
        res.status(500).json({ success: false, message: "Failed to export budget", error: err.message });
    }
};

/**
 * Import budget from uploaded data
 */
export const importBudget = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const createdById = req.auth?.userId || req.auth?.employeeId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { budgetInfo, categories } = req.body;

        if (!budgetInfo || !budgetInfo.name || !budgetInfo.fiscalYear) {
            return res.status(400).json({
                success: false,
                message: "Budget info with name and fiscal year is required"
            });
        }

        // Check for duplicate
        const existing = await prisma.budget.findFirst({
            where: {
                companyId,
                name: budgetInfo.name,
                fiscalYear: String(budgetInfo.fiscalYear)
            },
        });

        if (existing) {
            return res.status(400).json({
                success: false,
                message: `Budget "${budgetInfo.name}" already exists for FY ${budgetInfo.fiscalYear}`,
            });
        }

        // Calculate total budgeted
        let totalBudgeted = 0;
        const processedItems = (categories || []).map(item => {
            totalBudgeted += item.budgetedAmount || 0;
            return {
                categoryType: item.categoryType || 'expense_category',
                categoryId: item.categoryId || `imported-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
                categoryName: item.categoryName,
                budgetedAmount: item.budgetedAmount || 0,
                notes: item.notes,
            };
        });

        // Create budget with items
        const budget = await prisma.budget.create({
            data: {
                companyId,
                name: budgetInfo.name,
                description: budgetInfo.description || `Imported budget`,
                fiscalYear: String(budgetInfo.fiscalYear),
                startDate: new Date(budgetInfo.startDate || new Date().getFullYear() + '-04-01'),
                endDate: new Date(budgetInfo.endDate || (new Date().getFullYear() + 1) + '-03-31'),
                type: budgetInfo.type || 'Annual',
                budgetFor: budgetInfo.budgetFor || 'Expense',
                totalBudgeted,
                createdById,
                items: {
                    create: processedItems,
                },
            },
            include: { items: true },
        });

        res.status(201).json({
            success: true,
            message: `Budget imported successfully with ${processedItems.length} categories`,
            data: budget,
        });
    } catch (err) {
        console.error('[Budget Import] Error:', err);
        res.status(500).json({ success: false, message: "Failed to import budget", error: err.message });
    }
};

/**
 * Get import template structure
 */
export const getImportTemplate = async (req, res) => {
    try {
        const template = {
            budgetInfo: {
                name: "FY 2025-26 Operating Budget",
                description: "Annual operating budget",
                fiscalYear: "2025-2026",
                startDate: "2025-04-01",
                endDate: "2026-03-31",
                type: "Annual",
                budgetFor: "Expense",
            },
            categories: [
                {
                    categoryName: "Salaries & Wages",
                    categoryType: "expense_category",
                    budgetedAmount: 500000,
                    notes: "Full-time employees",
                },
                {
                    categoryName: "Office Rent",
                    categoryType: "expense_category",
                    budgetedAmount: 120000,
                    notes: "Monthly lease",
                },
                {
                    categoryName: "Utilities",
                    categoryType: "expense_category",
                    budgetedAmount: 24000,
                    notes: "Electricity, water, internet",
                },
            ],
        };

        res.json({ success: true, template });
    } catch (err) {
        console.error('[Budget Template] Error:', err);
        res.status(500).json({ success: false, message: "Failed to get template" });
    }
};

export default {
    exportBudget,
    importBudget,
    getImportTemplate,
};
