import prisma from "../../utils/prisma.js";
import { getBudgetSyncService } from "../../services/budget/BudgetSyncService.js";

// --------------------------------------
// Utility Functions
// --------------------------------------

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[Budget Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

// --------------------------------------
// CRUD Operations
// --------------------------------------

/**
 * Create a new budget
 */
export const createBudget = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const createdById = req.auth?.userId || req.auth?.employeeId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const {
            name,
            description,
            fiscalYear,
            startDate,
            endDate,
            type,
            warningThreshold,
            criticalThreshold,
            items,
        } = req.body;

        if (!name || !fiscalYear || !startDate || !endDate) {
            return res.status(400).json({
                success: false,
                message: "Name, fiscal year, start date, and end date are required",
            });
        }

        // Convert fiscalYear to string (Prisma schema expects String)
        const fiscalYearStr = String(fiscalYear);

        // Check for duplicate budget name in same fiscal year
        const existingBudget = await prisma.budget.findFirst({
            where: { companyId, name, fiscalYear: fiscalYearStr },
        });

        if (existingBudget) {
            return res.status(400).json({
                success: false,
                message: "A budget with this name already exists for this fiscal year",
            });
        }

        // Validate items have required fields
        if (items && items.length > 0) {
            const missingFields = items.some(item => !item.categoryId || !item.categoryName);
            if (missingFields) {
                return res.status(400).json({
                    success: false,
                    message: "Each budget item must have a categoryId and categoryName",
                });
            }

            // Optionally validate that expense category IDs exist
            const expenseCategoryItems = items.filter(item => item.categoryType === 'expense_category');
            if (expenseCategoryItems.length > 0) {
                const categoryIds = expenseCategoryItems.map(item => item.categoryId);
                const existingCategories = await prisma.expenseCategory.findMany({
                    where: {
                        id: { in: categoryIds },
                        companyId: companyId,
                    },
                    select: { id: true },
                });

                if (existingCategories.length !== categoryIds.length) {
                    return res.status(400).json({
                        success: false,
                        message: "One or more expense categories not found",
                    });
                }
            }
        }

        // Calculate total budgeted from items
        let totalBudgeted = 0;
        const processedItems = items?.map((item) => {
            totalBudgeted += item.budgetedAmount || 0;
            return {
                categoryType: item.categoryType || 'expense_category',
                categoryId: item.categoryId,
                categoryName: item.categoryName,
                budgetedAmount: item.budgetedAmount || 0,
                notes: item.notes,
            };
        }) || [];


        const budget = await prisma.budget.create({
            data: {
                companyId,
                name,
                description,
                fiscalYear: fiscalYearStr,
                startDate: new Date(startDate),
                endDate: new Date(endDate),
                type: type || "Annual",
                warningThreshold: warningThreshold || 80,
                criticalThreshold: criticalThreshold || 95,
                totalBudgeted,
                createdById,
                items: {
                    create: processedItems,
                },
            },
            include: {
                items: true,
            },
        });

        res.status(201).json({
            success: true,
            message: "Budget created successfully",
            data: budget,
        });
    } catch (err) {
        handleError(res, err, "Failed to create budget");
    }
};

/**
 * Get all budgets for company
 */
export const getAllBudgets = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { status, fiscalYear, type, page = 1, limit = 20 } = req.query;

        const where = { companyId };
        if (status) where.status = status;
        if (fiscalYear) where.fiscalYear = fiscalYear;
        if (type) where.type = type;

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [budgets, total] = await Promise.all([
            prisma.budget.findMany({
                where,
                include: {
                    items: true,
                    _count: { select: { items: true } },
                },
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.budget.count({ where }),
        ]);

        res.json({
            success: true,
            data: budgets,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch budgets");
    }
};

/**
 * Get single budget by ID
 */
export const getBudgetById = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
            include: {
                items: {
                    include: {
                        periods: true,
                    },
                },
                periods: true,
            },
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found",
            });
        }

        res.json({ success: true, data: budget });
    } catch (err) {
        handleError(res, err, "Failed to fetch budget");
    }
};

/**
 * Update budget
 */
export const updateBudget = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const existingBudget = await prisma.budget.findFirst({
            where: { id, companyId },
        });

        if (!existingBudget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found",
            });
        }

        // Only allow updates when in Draft or Active status
        if (!["Draft", "Active"].includes(existingBudget.status)) {
            return res.status(400).json({
                success: false,
                message: "Cannot update a closed or archived budget",
            });
        }

        const {
            name,
            description,
            startDate,
            endDate,
            warningThreshold,
            criticalThreshold,
            items,
        } = req.body;

        let updateData = {
            name: name || existingBudget.name,
            description,
            startDate: startDate ? new Date(startDate) : existingBudget.startDate,
            endDate: endDate ? new Date(endDate) : existingBudget.endDate,
            warningThreshold: warningThreshold ?? existingBudget.warningThreshold,
            criticalThreshold: criticalThreshold ?? existingBudget.criticalThreshold,
        };

        if (items && items.length > 0) {
            let totalBudgeted = 0;
            const processedItems = items.map((item) => {
                totalBudgeted += item.budgetedAmount || 0;
                return {
                    categoryType: item.categoryType,
                    categoryId: item.categoryId,
                    categoryName: item.categoryName,
                    budgetedAmount: item.budgetedAmount || 0,
                    notes: item.notes,
                };
            });

            updateData.totalBudgeted = totalBudgeted;

            // Delete existing items and create new ones
            await prisma.budgetItem.deleteMany({
                where: { budgetId: id },
            });

            await prisma.budgetItem.createMany({
                data: processedItems.map((item) => ({
                    ...item,
                    budgetId: id,
                })),
            });
        }

        const updatedBudget = await prisma.budget.update({
            where: { id },
            data: updateData,
            include: {
                items: true,
            },
        });

        res.json({
            success: true,
            message: "Budget updated successfully",
            data: updatedBudget,
        });
    } catch (err) {
        handleError(res, err, "Failed to update budget");
    }
};

/**
 * Delete budget
 */
export const deleteBudget = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found",
            });
        }

        // Only allow deletion of Draft budgets
        if (budget.status !== "Draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft budgets can be deleted",
            });
        }

        await prisma.budget.delete({ where: { id } });

        res.json({
            success: true,
            message: "Budget deleted successfully",
        });
    } catch (err) {
        handleError(res, err, "Failed to delete budget");
    }
};

// --------------------------------------
// Budget Item Operations
// --------------------------------------

/**
 * Add item to budget
 */
export const addBudgetItem = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found",
            });
        }

        const { categoryType, categoryId, categoryName, budgetedAmount, notes } = req.body;

        if (!categoryType || !categoryId || !categoryName) {
            return res.status(400).json({
                success: false,
                message: "Category type, ID, and name are required",
            });
        }

        const item = await prisma.budgetItem.create({
            data: {
                budgetId: id,
                categoryType,
                categoryId,
                categoryName,
                budgetedAmount: budgetedAmount || 0,
                notes,
            },
        });

        // Update budget total
        await prisma.budget.update({
            where: { id },
            data: {
                totalBudgeted: { increment: budgetedAmount || 0 },
            },
        });

        res.status(201).json({
            success: true,
            message: "Budget item added successfully",
            data: item,
        });
    } catch (err) {
        handleError(res, err, "Failed to add budget item");
    }
};

/**
 * Update budget item
 */
export const updateBudgetItem = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id, itemId } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found",
            });
        }

        const existingItem = await prisma.budgetItem.findFirst({
            where: { id: itemId, budgetId: id },
        });

        if (!existingItem) {
            return res.status(404).json({
                success: false,
                message: "Budget item not found",
            });
        }

        const { budgetedAmount, notes } = req.body;

        const amountDiff = (budgetedAmount || 0) - existingItem.budgetedAmount;

        const updatedItem = await prisma.budgetItem.update({
            where: { id: itemId },
            data: {
                budgetedAmount: budgetedAmount ?? existingItem.budgetedAmount,
                notes,
            },
        });

        // Update budget total if amount changed
        if (amountDiff !== 0) {
            await prisma.budget.update({
                where: { id },
                data: {
                    totalBudgeted: { increment: amountDiff },
                },
            });
        }

        res.json({
            success: true,
            message: "Budget item updated successfully",
            data: updatedItem,
        });
    } catch (err) {
        handleError(res, err, "Failed to update budget item");
    }
};

// --------------------------------------
// Reports & Analytics
// --------------------------------------

/**
 * Get Budget vs Actual report
 */
export const getBudgetVsActual = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
            include: {
                items: true,
            },
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found",
            });
        }

        // Get actual expenses for each category
        const itemsWithActual = await Promise.all(
            budget.items.map(async (item) => {
                let actualAmount = 0;

                if (item.categoryType === "expense_category") {
                    // Sum expenses for this category
                    const expenseSum = await prisma.expense.aggregate({
                        where: {
                            companyId,
                            categoryId: item.categoryId,
                            date: {
                                gte: budget.startDate,
                                lte: budget.endDate,
                            },
                            status: { in: ["Approved", "Paid"] },
                        },
                        _sum: { totalAmount: true },
                    });
                    actualAmount = expenseSum._sum.totalAmount || 0;
                }

                const variance = item.budgetedAmount - actualAmount;
                const percentUsed = item.budgetedAmount > 0
                    ? (actualAmount / item.budgetedAmount) * 100
                    : 0;

                return {
                    ...item,
                    actualAmount,
                    variance,
                    percentUsed: Math.round(percentUsed * 100) / 100,
                    status: percentUsed >= budget.criticalThreshold
                        ? "Critical"
                        : percentUsed >= budget.warningThreshold
                            ? "Warning"
                            : "OnTrack",
                };
            })
        );

        const totalActual = itemsWithActual.reduce((sum, item) => sum + item.actualAmount, 0);
        const totalVariance = budget.totalBudgeted - totalActual;
        const overallPercentUsed = budget.totalBudgeted > 0
            ? (totalActual / budget.totalBudgeted) * 100
            : 0;

        res.json({
            success: true,
            data: {
                budget: {
                    id: budget.id,
                    name: budget.name,
                    fiscalYear: budget.fiscalYear,
                    startDate: budget.startDate,
                    endDate: budget.endDate,
                    status: budget.status,
                },
                summary: {
                    totalBudgeted: budget.totalBudgeted,
                    totalActual,
                    totalVariance,
                    percentUsed: Math.round(overallPercentUsed * 100) / 100,
                    status: overallPercentUsed >= budget.criticalThreshold
                        ? "Critical"
                        : overallPercentUsed >= budget.warningThreshold
                            ? "Warning"
                            : "OnTrack",
                },
                items: itemsWithActual,
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to generate budget vs actual report");
    }
};

/**
 * Get budget alerts (items exceeding thresholds)
 */
export const getBudgetAlerts = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        // Get active budgets
        const activeBudgets = await prisma.budget.findMany({
            where: { companyId, status: "Active" },
            include: { items: true },
        });

        const alerts = [];

        for (const budget of activeBudgets) {
            for (const item of budget.items) {
                let actualAmount = 0;

                if (item.categoryType === "expense_category") {
                    const expenseSum = await prisma.expense.aggregate({
                        where: {
                            companyId,
                            categoryId: item.categoryId,
                            date: {
                                gte: budget.startDate,
                                lte: budget.endDate,
                            },
                            status: { in: ["Approved", "Paid"] },
                        },
                        _sum: { totalAmount: true },
                    });
                    actualAmount = expenseSum._sum.totalAmount || 0;
                }

                const percentUsed = item.budgetedAmount > 0
                    ? (actualAmount / item.budgetedAmount) * 100
                    : 0;

                if (percentUsed >= budget.warningThreshold) {
                    alerts.push({
                        budgetId: budget.id,
                        budgetName: budget.name,
                        itemId: item.id,
                        categoryName: item.categoryName,
                        budgetedAmount: item.budgetedAmount,
                        actualAmount,
                        percentUsed: Math.round(percentUsed * 100) / 100,
                        severity: percentUsed >= budget.criticalThreshold ? "Critical" : "Warning",
                    });
                }
            }
        }

        // Sort by severity and percent used
        alerts.sort((a, b) => {
            if (a.severity === "Critical" && b.severity !== "Critical") return -1;
            if (a.severity !== "Critical" && b.severity === "Critical") return 1;
            return b.percentUsed - a.percentUsed;
        });

        res.json({
            success: true,
            data: alerts,
            total: alerts.length,
        });
    } catch (err) {
        handleError(res, err, "Failed to get budget alerts");
    }
};

/**
 * Activate budget
 */
export const activateBudget = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
        });

        if (!budget) {
            return res.status(404).json({
                success: false,
                message: "Budget not found",
            });
        }

        if (budget.status !== "Draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft budgets can be activated",
            });
        }

        const userId = req.auth?.userId || req.auth?.employeeId;

        const updatedBudget = await prisma.budget.update({
            where: { id },
            data: {
                status: "Active",
                approvedBy: userId,
                approvedAt: new Date(),
            },
            include: { items: true },
        });

        res.json({
            success: true,
            message: "Budget activated successfully",
            data: updatedBudget,
        });
    } catch (err) {
        handleError(res, err, "Failed to activate budget");
    }
};

// --------------------------------------
// Forecasting & Analytics
// --------------------------------------

/**
 * Get budget forecast - predicts if budget will be exceeded
 */
export const getBudgetForecast = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
            include: { items: true },
        });

        if (!budget) {
            return res.status(404).json({ success: false, message: "Budget not found" });
        }

        // Calculate time progress
        const today = new Date();
        const startDate = new Date(budget.startDate);
        const endDate = new Date(budget.endDate);
        const totalDays = Math.ceil((endDate - startDate) / (1000 * 60 * 60 * 24));
        const elapsedDays = Math.max(0, Math.ceil((today - startDate) / (1000 * 60 * 60 * 24)));
        const remainingDays = Math.max(0, totalDays - elapsedDays);
        const percentComplete = Math.min(100, (elapsedDays / totalDays) * 100);

        // Get actual spending
        let totalActual = 0;
        for (const item of budget.items) {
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
                totalActual += expenseSum._sum.totalAmount || 0;
            }
        }

        // Calculate forecast
        const dailyBurnRate = elapsedDays > 0 ? totalActual / elapsedDays : 0;
        const projectedTotal = dailyBurnRate * totalDays;
        const forecastVariance = budget.totalBudgeted - projectedTotal;
        const forecastStatus = projectedTotal > budget.totalBudgeted ? "OverBudget" : "OnTrack";

        // Confidence level based on data points
        let confidenceLevel = "Low";
        if (elapsedDays >= 30) confidenceLevel = "High";
        else if (elapsedDays >= 14) confidenceLevel = "Medium";

        res.json({
            success: true,
            data: {
                budgetId: id,
                budgetName: budget.name,
                totalBudgeted: budget.totalBudgeted,
                actualSpent: Math.round(totalActual * 100) / 100,
                daysElapsed: elapsedDays,
                daysRemaining: remainingDays,
                totalDays,
                percentComplete: Math.round(percentComplete * 100) / 100,
                dailyBurnRate: Math.round(dailyBurnRate * 100) / 100,
                projectedTotal: Math.round(projectedTotal * 100) / 100,
                forecastVariance: Math.round(forecastVariance * 100) / 100,
                forecastStatus,
                confidenceLevel,
                projectedOverspend: forecastStatus === "OverBudget" ? Math.abs(forecastVariance) : 0,
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to generate budget forecast");
    }
};

/**
 * Get monthly breakdown of budget vs actual
 */
export const getMonthlyBreakdown = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
            include: { items: true },
        });

        if (!budget) {
            return res.status(404).json({ success: false, message: "Budget not found" });
        }

        // Generate months between start and end date
        const startDate = new Date(budget.startDate);
        const endDate = new Date(budget.endDate);
        const months = [];

        let current = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
        while (current <= endDate) {
            months.push(new Date(current));
            current.setMonth(current.getMonth() + 1);
        }

        // Pro-rated monthly budget
        const monthlyBudget = budget.totalBudgeted / months.length;

        // Get actual for each month
        const breakdown = await Promise.all(months.map(async (month) => {
            const monthStart = new Date(month.getFullYear(), month.getMonth(), 1);
            const monthEnd = new Date(month.getFullYear(), month.getMonth() + 1, 0, 23, 59, 59);

            // Get category-wise spending
            const categoryIds = budget.items.map(i => i.categoryId);

            const monthlyExpenses = await prisma.expense.aggregate({
                where: {
                    companyId,
                    categoryId: { in: categoryIds },
                    date: { gte: monthStart, lte: monthEnd },
                    status: { in: ["Approved", "Paid"] },
                },
                _sum: { totalAmount: true },
            });

            const actual = monthlyExpenses._sum.totalAmount || 0;
            const variance = monthlyBudget - actual;
            const percentUsed = monthlyBudget > 0 ? (actual / monthlyBudget) * 100 : 0;

            return {
                month: month.toLocaleString('default', { month: 'short', year: 'numeric' }),
                monthDate: month.toISOString(),
                budgeted: Math.round(monthlyBudget * 100) / 100,
                actual: Math.round(actual * 100) / 100,
                variance: Math.round(variance * 100) / 100,
                percentUsed: Math.round(percentUsed * 100) / 100,
                status: percentUsed >= budget.criticalThreshold ? "Critical"
                    : percentUsed >= budget.warningThreshold ? "Warning" : "OnTrack",
            };
        }));

        // Calculate cumulative totals
        let cumulativeBudget = 0;
        let cumulativeActual = 0;
        const cumulativeBreakdown = breakdown.map(m => {
            cumulativeBudget += m.budgeted;
            cumulativeActual += m.actual;
            return {
                ...m,
                cumulativeBudget: Math.round(cumulativeBudget * 100) / 100,
                cumulativeActual: Math.round(cumulativeActual * 100) / 100,
            };
        });

        res.json({
            success: true,
            data: {
                budgetId: id,
                budgetName: budget.name,
                fiscalYear: budget.fiscalYear,
                totalMonths: months.length,
                monthlyBudget: Math.round(monthlyBudget * 100) / 100,
                breakdown: cumulativeBreakdown,
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to generate monthly breakdown");
    }
};

/**
 * Copy/clone a budget for new period
 */
export const cloneBudget = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const createdById = req.auth?.userId || req.auth?.employeeId;
        const { id } = req.params;
        const { name, fiscalYear, startDate, endDate, adjustmentPercent = 0 } = req.body;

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

        // Calculate adjusted amounts
        const adjustmentMultiplier = 1 + (adjustmentPercent / 100);
        const newItems = sourceBudget.items.map(item => ({
            categoryType: item.categoryType,
            categoryId: item.categoryId,
            categoryName: item.categoryName,
            budgetedAmount: Math.round(item.budgetedAmount * adjustmentMultiplier * 100) / 100,
            notes: item.notes,
        }));

        const totalBudgeted = newItems.reduce((sum, item) => sum + item.budgetedAmount, 0);

        // Create new budget
        const newBudget = await prisma.budget.create({
            data: {
                companyId,
                name: name || `${sourceBudget.name} (Copy)`,
                description: sourceBudget.description,
                fiscalYear: fiscalYear || sourceBudget.fiscalYear,
                startDate: startDate ? new Date(startDate) : sourceBudget.startDate,
                endDate: endDate ? new Date(endDate) : sourceBudget.endDate,
                type: sourceBudget.type,
                warningThreshold: sourceBudget.warningThreshold,
                criticalThreshold: sourceBudget.criticalThreshold,
                totalBudgeted,
                status: "Draft",
                createdById,
                items: {
                    create: newItems,
                },
            },
            include: { items: true },
        });

        res.status(201).json({
            success: true,
            message: "Budget cloned successfully",
            data: newBudget,
        });
    } catch (err) {
        handleError(res, err, "Failed to clone budget");
    }
};

/**
 * Sync actuals from transactions (real-time accounting integration)
 */
export const syncActuals = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
        });

        if (!budget) {
            return res.status(404).json({ success: false, message: "Budget not found" });
        }

        const syncService = getBudgetSyncService();
        const result = await syncService.syncActualsFromTransactions(id);

        res.json({
            success: true,
            message: "Budget actuals synced successfully",
            data: result,
        });
    } catch (err) {
        handleError(res, err, "Failed to sync budget actuals");
    }
};

/**
 * Get real-time actuals without storing (for dashboard widgets)
 */
export const getRealtimeActuals = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const budget = await prisma.budget.findFirst({
            where: { id, companyId },
        });

        if (!budget) {
            return res.status(404).json({ success: false, message: "Budget not found" });
        }

        const syncService = getBudgetSyncService();
        const result = await syncService.getRealtimeActuals(id);

        res.json({
            success: true,
            data: result,
        });
    } catch (err) {
        handleError(res, err, "Failed to get realtime actuals");
    }
};

export default {
    createBudget,
    getAllBudgets,
    getBudgetById,
    updateBudget,
    deleteBudget,
    addBudgetItem,
    updateBudgetItem,
    getBudgetVsActual,
    getBudgetAlerts,
    activateBudget,
    getBudgetForecast,
    getMonthlyBreakdown,
    cloneBudget,
    syncActuals,
    getRealtimeActuals,
};
