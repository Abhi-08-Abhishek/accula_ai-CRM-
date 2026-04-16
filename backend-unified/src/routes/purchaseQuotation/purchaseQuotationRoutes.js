import express from "express";
import purchaseQuotationController from "../../controllers/purchaseQuotation/purchaseQuotationController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";

const router = express.Router();

// All routes require authentication
router.use(unifiedAuth);

// CRUD
router.post("/", purchaseQuotationController.createPurchaseQuotation);
router.get("/", purchaseQuotationController.getAllPurchaseQuotations);
router.get("/:id", purchaseQuotationController.getPurchaseQuotationById);
router.put("/:id", purchaseQuotationController.updatePurchaseQuotation);

// SOP Actions
router.patch("/:id/verify", purchaseQuotationController.verifyPurchaseQuotation);
router.post("/:id/convert-to-po", purchaseQuotationController.convertToPurchaseOrder);

export default router;
