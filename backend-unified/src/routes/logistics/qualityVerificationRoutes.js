import express from "express";
import qualityVerificationController from "../../controllers/logistics/qualityVerificationController.js";
import { requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

router.get("/", requirePermission('logistics', 'view'), qualityVerificationController.getVerificationsByReference);
router.get("/:id", requirePermission('logistics', 'view'), qualityVerificationController.getVerificationById);
router.post("/", requirePermission('logistics', 'create'), qualityVerificationController.createQualityVerification);

export default router;
