// routes/creditNote/creditNoteRoutes.js
import express from "express";
import {
    createCreditNote,
    getAllCreditNotes,
    getCreditNoteById,
    updateCreditNote,
    deleteCreditNote,
    applyCreditNote
} from "../../controllers/creditNote/creditNoteController.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission, requireAnyPermission } from "../../middleware/company/permissionMiddleware.js";

import {
    creditNoteCreationLimiter,
    creditNoteUpdateLimiter,
    creditNoteApplyLimiter
} from "../../middleware/rateLimiter.js";

const router = express.Router();
router.use(tenantAuth);

// CRUD
router.get("/credit-note",
    requireAnyPermission("creditNote"),
    getAllCreditNotes
);

router.post("/credit-note/create",
    creditNoteCreationLimiter,                  // Rate limiting: 10 req/min (stricter for financial docs)
    requirePermission("creditNote", "create"),
    createCreditNote
);

router.get("/credit-note/:id", requirePermission("creditNote", "view"), getCreditNoteById);

router.put("/credit-note/:id",
    creditNoteUpdateLimiter,                    // Rate limiting: 20 req/min
    requirePermission("creditNote", "edit"),
    updateCreditNote
);

router.delete("/credit-note/:id", requirePermission("creditNote", "delete"), deleteCreditNote);

// Apply to Invoice
router.post("/credit-note/:id/apply",
    creditNoteApplyLimiter,                     // Rate limiting: 5 req/min (very strict for financial accuracy)
    requirePermission("creditNote", "edit"),
    applyCreditNote
);

export default router;

