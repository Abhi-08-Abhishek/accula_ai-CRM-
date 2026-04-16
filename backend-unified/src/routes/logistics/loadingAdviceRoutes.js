import express from "express";
import loadingAdviceController from "../../controllers/logistics/loadingAdviceController.js";
import { requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

router.get("/", requirePermission('logistics', 'view'), loadingAdviceController.getLoadingAdvices);
router.post("/", requirePermission('logistics', 'create'), loadingAdviceController.createLoadingAdvice);
router.put("/:id/verify", requirePermission('logistics', 'edit'), loadingAdviceController.verifyLoading);

export default router;
