// routes/proforma/proformaRoutes.js
import express from "express";
import {
    createProforma,
    getAllProformas,
    getProformaById,
    updateProforma,
    deleteProforma,
    convertToInvoice,
    downloadProforma,
    sendProforma
} from "../../controllers/proforma/proformaController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

const router = express.Router();
router.use(tenantAuth);

// CRUD
router.get("/proforma", requireAnyPermission("invoice"), getAllProformas);

router.post("/proforma/create",
    requirePermission("invoice", "create"),
    createProforma
);

router.get("/proforma/:id", requirePermission("invoice", "view"), getProformaById);

router.put("/proforma/:id",
    requirePermission("invoice", "edit"),
    updateProforma
);

router.delete("/proforma/:id", requirePermission("invoice", "delete"), deleteProforma);

// Convert to Invoice
router.post("/proforma/:id/convert",
    requirePermission("invoice", "create"),
    convertToInvoice
);

// Actions
router.get("/proforma/:id/download", requirePermission("invoice", "view"), downloadProforma);

router.post("/proforma/:id/send",
    requirePermission("invoice", "view"), // 'view' permission is enough to send copy
    sendProforma
);

export default router;
