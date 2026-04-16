import express from "express";
import { handleRazorpayXWebhook } from "../../controllers/company/razorpayXWebhookController.js";

const router = express.Router();

// POST /v1/webhooks/razorpayx
router.post("/", handleRazorpayXWebhook);

export default router;
