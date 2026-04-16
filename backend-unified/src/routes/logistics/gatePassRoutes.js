import express from "express";
import gatePassController from "../../controllers/logistics/gatePassController.js";
import { requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// CRUD Operations
router.get("/", requirePermission('logistics', 'view'), gatePassController.getAllGatePasses);
router.get("/:id", requirePermission('logistics', 'view'), gatePassController.getGatePassById);
router.post("/", requirePermission('logistics', 'create'), gatePassController.createGatePass);
router.put("/:id/exit", requirePermission('logistics', 'edit'), gatePassController.updateGatePassExit);

export default router;
