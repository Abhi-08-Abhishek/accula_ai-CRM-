
// src/routes/teamDataRoutes.js
import express from "express";
import { buildContext } from "../../middleware/team/permissionMiddleware.js";
import { requirePermission } from "../../services/team/permissionService.js";
import {
    getCustomersForEmployee,
    getProductsForEmployee,
    getInvoicesForEmployee,
    createCustomerForEmployee,
    updateCustomerForEmployee,
    deleteCustomerForEmployee,
    createProductForEmployee,
    createInvoiceForEmployee,
    getReportForEmployee,
    sendReportEmailForEmployee,
} from "../../controllers/team/teamDataController.js";

const router = express.Router();

router.use(buildContext);

// List endpoints
router.get("/customers", requirePermission("customer", "view"), getCustomersForEmployee);
router.get("/products", requirePermission("product", "view"), getProductsForEmployee);
router.get("/invoices", requirePermission("invoice", "view"), getInvoicesForEmployee);

// Customer CRUD endpoints
router.post("/customers", requirePermission("customer", "create"), createCustomerForEmployee);
router.put("/customers/:id", requirePermission("customer", "edit"), updateCustomerForEmployee);
router.delete("/customers/:id", requirePermission("customer", "edit"), deleteCustomerForEmployee);

// Create product endpoint
router.post("/products", requirePermission("product", "create"), createProductForEmployee);

// Create invoice endpoint
router.post("/invoices", requirePermission("invoice", "create"), createInvoiceForEmployee);

// Reports endpoints
router.get("/reports", requirePermission("report", "view"), getReportForEmployee);
router.post("/reports/email", requirePermission("report", "send"), sendReportEmailForEmployee);

export default router;
