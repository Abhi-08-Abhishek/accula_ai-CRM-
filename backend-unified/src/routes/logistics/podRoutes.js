import express from "express";
import {
    generateDeliveryOtp,
    verifyDeliveryOtp,
    uploadProofOfDelivery,
    completeDeliveryWithPod,
    getProofOfDelivery,
    markDeliveryFailed,
    submitDeliveryRating,
} from "../../controllers/logistics/podController.js";
import { requirePermission } from "../../middleware/invoice/permissionMiddleware.js";

const router = express.Router();

// OTP routes
router.post("/:id/otp/generate", requirePermission("logistics", "update"), generateDeliveryOtp);
router.post("/:id/otp/verify", requirePermission("logistics", "update"), verifyDeliveryOtp);

// POD capture routes
router.post("/:id/pod", requirePermission("logistics", "update"), uploadProofOfDelivery);
router.get("/:id/pod", requirePermission("logistics", "read"), getProofOfDelivery);

// Delivery completion
router.post("/:id/complete", requirePermission("logistics", "update"), completeDeliveryWithPod);
router.post("/:id/failed", requirePermission("logistics", "update"), markDeliveryFailed);

// Customer rating (less restrictive - could be public)
router.post("/:id/rating", submitDeliveryRating);

export default router;
