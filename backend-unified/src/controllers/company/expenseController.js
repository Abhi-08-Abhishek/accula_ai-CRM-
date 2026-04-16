// controllers/expenseController.js
import prisma from "../../utils/prisma.js";
import bankTransactionAutoService from "../../services/banking/bankTransactionAutoService.js";
import doubleEntryService from "../../services/accounting/doubleEntryService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger('expenseController');

// CREATE EXPENSE
export const createExpense = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const {
            categoryId,
            description,
            amount,
            gstAmount = 0,
            date,
            vendor,
            invoiceNumber,
            paymentMethod,
            receiptUrl,
            gstin,
            hsnCode,
            gstRate,
            notes,
            costCenterId
        } = req.body;

        if (!companyId)
            return res.status(400).json({ success: false, message: "No active company selected" });

        if (!description || !amount)
            return res.status(400).json({ success: false, message: "Description and amount are required" });

        // Get createdBy
        let createdBy = userId;
        if (!createdBy) {
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { createdById: true }
            });
            if (!company) return res.status(400).json({ success: false, message: "Company not found" });
            createdBy = company.createdById;
        }

        // Calculate total
        const totalAmount = parseFloat(amount) + parseFloat(gstAmount || 0);

        const expense = await prisma.expense.create({
            data: {
                companyId,
                categoryId: categoryId || null,
                description,
                amount: parseFloat(amount),
                gstAmount: parseFloat(gstAmount || 0),
                totalAmount,
                date: new Date(date || Date.now()),
                vendor,
                invoiceNumber,
                paymentMethod,
                receiptUrl,
                gstin,
                hsnCode,
                gstRate: gstRate ? parseFloat(gstRate) : null,
                status: "Pending",
                createdBy,
                costCenterId: costCenterId || null
            },
            include: { category: true, costCenter: true }
        });

        res.status(201).json({ success: true, expense });
    } catch (err) {
        console.error("❌ createExpense error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET ALL EXPENSES
export const getAllExpenses = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { status, categoryId, from, to, costCenterId } = req.query;

        if (!companyId)
            return res.status(401).json({ success: false, message: "Unauthorized" });

        const where = { companyId };

        if (status) where.status = status;
        if (categoryId) where.categoryId = categoryId;
        if (costCenterId) where.costCenterId = costCenterId;
        if (from || to) {
            where.date = {};
            if (from) where.date.gte = new Date(from);
            if (to) where.date.lte = new Date(to);
        }

        const expenses = await prisma.expense.findMany({
            where,
            orderBy: { date: "desc" },
            include: {
                category: { select: { id: true, name: true, color: true } },
                costCenter: { select: { id: true, name: true, code: true } }
            }
        });

        // Get summary stats
        const totalExpenses = expenses.reduce((sum, e) => sum + e.totalAmount, 0);
        const pendingCount = expenses.filter(e => e.status === "Pending").length;
        const approvedCount = expenses.filter(e => e.status === "Approved").length;

        res.json({
            success: true,
            expenses,
            summary: {
                total: expenses.length,
                totalAmount: totalExpenses,
                pending: pendingCount,
                approved: approvedCount
            }
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET EXPENSE BY ID
export const getExpenseById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const expense = await prisma.expense.findFirst({
            where: { id, companyId },
            include: { category: true, costCenter: true }
        });

        if (!expense)
            return res.status(404).json({ success: false, message: "Expense not found" });

        res.json({ success: true, expense });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// UPDATE EXPENSE
export const updateExpense = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const updateData = req.body;

        const existing = await prisma.expense.findFirst({
            where: { id, companyId }
        });
        if (!existing)
            return res.status(404).json({ success: false, message: "Expense not found" });

        // Recalculate total if amount or gst changed
        if (updateData.amount !== undefined || updateData.gstAmount !== undefined) {
            const amount = parseFloat(updateData.amount ?? existing.amount);
            const gstAmount = parseFloat(updateData.gstAmount ?? existing.gstAmount);
            updateData.totalAmount = amount + gstAmount;
            updateData.amount = amount;
            updateData.gstAmount = gstAmount;
        }

        if (updateData.date) {
            updateData.date = new Date(updateData.date);
        }

        const expense = await prisma.expense.update({
            where: { id },
            data: updateData,
            include: { category: true }
        });

        res.json({ success: true, expense });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// DELETE EXPENSE
export const deleteExpense = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const expense = await prisma.expense.findFirst({
            where: { id, companyId }
        });
        if (!expense)
            return res.status(404).json({ success: false, message: "Expense not found" });

        await prisma.expense.delete({ where: { id } });
        res.json({ success: true, message: "Expense deleted" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// APPROVE EXPENSE
export const approveExpense = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized - no company context" });
        }

        const expense = await prisma.expense.findFirst({
            where: { id, companyId },
            include: { category: true }
        });

        if (!expense) {
            return res.status(404).json({ success: false, message: "Expense not found" });
        }

        if (expense.status === "Approved") {
            return res.status(400).json({ success: false, message: "Expense already approved" });
        }

        const updated = await prisma.expense.update({
            where: { id },
            data: {
                status: "Approved",
                approvedBy: userId,
                approvedAt: new Date()
            },
            include: { category: true }
        });

        // Auto-create bank withdrawal transaction
        try {
            await bankTransactionAutoService.createFromExpense(
                {
                    ...updated,
                    expenseDate: updated.date,
                    reference: updated.invoiceNumber || `EXP-${updated.id.slice(-8)}`
                },
                companyId
            );
            logger.info(`Bank transaction created for expense ${id}`);
        } catch (bankErr) {
            logger.error(`Failed to create bank transaction for expense ${id}:`, bankErr.message);
            // Continue - don't fail the approval
        }

        // Auto-create journal entry for accounting
        try {
            await doubleEntryService.createExpenseEntry(updated, companyId);
            logger.info(`Journal entry created for expense ${id}`);
        } catch (journalErr) {
            logger.error(`Failed to create journal entry for expense ${id}:`, journalErr.message);
            // Continue - don't fail the approval
        }

        res.json({
            success: true,
            expense: updated,
            message: "Expense approved and recorded in books"
        });
    } catch (err) {
        logger.error("Approve expense error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// REJECT EXPENSE
export const rejectExpense = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { reason } = req.body;

        const expense = await prisma.expense.findFirst({
            where: { id, companyId }
        });
        if (!expense)
            return res.status(404).json({ success: false, message: "Expense not found" });

        const updated = await prisma.expense.update({
            where: { id },
            data: {
                status: "Rejected",
                notes: reason || expense.notes
            },
            include: { category: true }
        });

        res.json({ success: true, expense: updated, message: "Expense rejected" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============ EXPENSE CATEGORIES ============

// GET ALL CATEGORIES
export const getAllCategories = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const categories = await prisma.expenseCategory.findMany({
            where: { companyId },
            orderBy: { name: "asc" },
            include: {
                _count: { select: { expenses: true } }
            }
        });

        res.json({ success: true, categories });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// CREATE CATEGORY
export const createCategory = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { name, description, gstRate, hsnCode, color, icon, keywords } = req.body;

        if (!name)
            return res.status(400).json({ success: false, message: "Category name is required" });

        const category = await prisma.expenseCategory.create({
            data: {
                companyId,
                name,
                description,
                gstRate: gstRate ? parseFloat(gstRate) : null,
                hsnCode,
                color,
                icon,
                keywords: keywords || []
            }
        });

        res.status(201).json({ success: true, category });
    } catch (err) {
        if (err.code === "P2002") {
            return res.status(400).json({ success: false, message: "Category name already exists" });
        }
        res.status(500).json({ success: false, message: err.message });
    }
};

// UPDATE CATEGORY
export const updateCategory = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.expenseCategory.findFirst({
            where: { id, companyId }
        });
        if (!existing)
            return res.status(404).json({ success: false, message: "Category not found" });

        const category = await prisma.expenseCategory.update({
            where: { id },
            data: req.body
        });

        res.json({ success: true, category });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// DELETE CATEGORY
export const deleteCategory = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const category = await prisma.expenseCategory.findFirst({
            where: { id, companyId },
            include: { _count: { select: { expenses: true } } }
        });
        if (!category)
            return res.status(404).json({ success: false, message: "Category not found" });

        if (category._count.expenses > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete: ${category._count.expenses} expenses use this category`
            });
        }

        await prisma.expenseCategory.delete({ where: { id } });
        res.json({ success: true, message: "Category deleted" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET EXPENSE SUMMARY BY CATEGORY
export const getExpenseSummary = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { from, to } = req.query;

        const where = { companyId };
        if (from || to) {
            where.date = {};
            if (from) where.date.gte = new Date(from);
            if (to) where.date.lte = new Date(to);
        }

        const expenses = await prisma.expense.findMany({
            where,
            include: { category: { select: { name: true, color: true } } }
        });

        // Group by category
        const byCategory = {};
        expenses.forEach(e => {
            const catName = e.category?.name || "Uncategorized";
            if (!byCategory[catName]) {
                byCategory[catName] = { name: catName, color: e.category?.color, total: 0, count: 0 };
            }
            byCategory[catName].total += e.totalAmount;
            byCategory[catName].count += 1;
        });

        const summary = {
            totalExpenses: expenses.reduce((sum, e) => sum + e.totalAmount, 0),
            totalGst: expenses.reduce((sum, e) => sum + e.gstAmount, 0),
            count: expenses.length,
            byCategory: Object.values(byCategory)
        };

        res.json({ success: true, summary });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// AI-POWERED EXPENSE CATEGORIZATION
export const categorizeExpense = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { description, amount, vendor } = req.body;

        if (!description) {
            return res.status(400).json({
                success: false,
                message: 'Description is required for categorization'
            });
        }

        // Import AI service
        const { getUnifiedLLMService } = await import('../../services/chatbot/UnifiedLLMService.js');
        const llmService = getUnifiedLLMService();

        logger.info(`Categorizing expense: "${description}" for company ${companyId}`);

        const categorization = await llmService.categorizeExpense({
            description,
            amount: amount || 0,
            vendor: vendor || '',
            companyId,
            userId: req.auth?.id || req.auth?.userId
        });

        res.json(categorization);
    } catch (err) {
        logger.error(`Expense categorization failed: ${err.message}`);
        res.status(500).json({
            success: false,
            message: 'Failed to categorize expense',
            error: err.message
        });
    }
};
