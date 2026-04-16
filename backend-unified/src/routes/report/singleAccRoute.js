import express from "express";
import { getLedgerByAccount, downloadLedgerPDF, emailLedgerPDF } from "../../controllers/report/singleAccController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";

const router = express.Router();

// Ledger routes
router.use(unifiedAuth)

router.get("/ledge/:id", getLedgerByAccount);
router.get("/:id/pdf", downloadLedgerPDF);
router.get("/:id/email", emailLedgerPDF);

export default router;
