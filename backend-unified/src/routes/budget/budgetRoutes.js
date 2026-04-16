import express from "express";
import {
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
} from "../../controllers/budget/budgetController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Budget CRUD routes
router.post("/", requirePermission('budget', 'create'), createBudget);
router.get("/", requireAnyPermission('budget'), getAllBudgets);
router.get("/alerts", requireAnyPermission('budget'), getBudgetAlerts);

// Budget detail routes
router.get("/:id", requirePermission('budget', 'view'), getBudgetById);
router.put("/:id", requirePermission('budget', 'edit'), updateBudget);
router.delete("/:id", requirePermission('budget', 'delete'), deleteBudget);

// Budget item routes
router.post("/:id/items", requirePermission('budget', 'edit'), addBudgetItem);
router.put("/:id/items/:itemId", requirePermission('budget', 'edit'), updateBudgetItem);

// Reports and workflow
router.get("/:id/vs-actual", requirePermission('budget', 'view'), getBudgetVsActual);
router.post("/:id/activate", requirePermission('budget', 'edit'), activateBudget);

// NEW: Forecasting and analytics
router.get("/:id/forecast", requirePermission('budget', 'view'), getBudgetForecast);
router.get("/:id/monthly", requirePermission('budget', 'view'), getMonthlyBreakdown);
router.post("/:id/clone", requirePermission('budget', 'create'), cloneBudget);

// Real-time Accounting Integration
router.post("/:id/sync", requirePermission('budget', 'edit'), syncActuals);
router.get("/:id/realtime", requirePermission('budget', 'view'), getRealtimeActuals);

export default router;

