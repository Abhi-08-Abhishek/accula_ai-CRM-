import express from "express";
import dispatchOrderController from "../../controllers/logistics/dispatchOrderController.js";
import { requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

router.post("/", requirePermission('logistics', 'create'), dispatchOrderController.createDispatchOrder);
router.put("/:id/quality-verify", requirePermission('logistics', 'edit'), dispatchOrderController.verifyQuality);

export default router;
