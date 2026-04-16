// routes/expenseRoutes.js
import express from "express";
import {
    getAllExpenses,
    createExpense,
    getExpenseById,
    updateExpense,
    deleteExpense,
    approveExpense,
    rejectExpense,
    getAllCategories,
    createCategory,
    updateCategory,
    deleteCategory,
    getExpenseSummary,
    categorizeExpense
} from "../../controllers/company/expenseController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();
router.use(tenantAuth);

// Expense CRUD
router.get("/expense", requireAnyPermission("expense"), getAllExpenses);
router.post("/expense/create", requirePermission("expense", "create"), createExpense);
router.get("/expense/summary", requireAnyPermission("expense"), getExpenseSummary);
router.get("/expense/:id", requirePermission("expense", "view"), getExpenseById);
router.put("/expense/:id", requirePermission("expense", "edit"), updateExpense);
router.delete("/expense/:id", requirePermission("expense", "delete"), deleteExpense);

// AI Categorization
router.post("/expense/categorize", requireAnyPermission("expense"), categorizeExpense);

// Expense Workflow
router.post("/expense/:id/approve", requirePermission("expense", "edit"), approveExpense);
router.post("/expense/:id/reject", requirePermission("expense", "edit"), rejectExpense);

// Expense Categories
router.get("/expense-category", requireAnyPermission("expense"), getAllCategories);
router.post("/expense-category", requirePermission("expense", "create"), createCategory);
router.put("/expense-category/:id", requirePermission("expense", "edit"), updateCategory);
router.delete("/expense-category/:id", requirePermission("expense", "delete"), deleteCategory);

export default router;
