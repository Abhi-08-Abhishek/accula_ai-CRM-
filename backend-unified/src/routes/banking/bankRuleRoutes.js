import express from "express";
import {
    createBankRule,
    getAllBankRules,
    getBankRuleById,
    updateBankRule,
    deleteBankRule,
    applyRulesToTransaction,
    toggleRuleStatus,
} from "../../controllers/banking/bankRuleController.js";
import { buildContext, requirePermission, requireAnyPermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// Apply auth middleware to all routes
router.use(buildContext);

// Bank Rule CRUD routes
router.post("/", requirePermission('bankRule', 'create'), createBankRule);
router.get("/", requireAnyPermission('bankRule'), getAllBankRules);

// Apply rules to transaction
router.post("/apply", requirePermission('bankRule', 'view'), applyRulesToTransaction);

// Detail routes
router.get("/:id", requirePermission('bankRule', 'view'), getBankRuleById);
router.put("/:id", requirePermission('bankRule', 'edit'), updateBankRule);
router.delete("/:id", requirePermission('bankRule', 'delete'), deleteBankRule);
router.post("/:id/toggle", requirePermission('bankRule', 'edit'), toggleRuleStatus);

export default router;
