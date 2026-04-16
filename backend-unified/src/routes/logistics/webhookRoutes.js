// src/routes/logistics/webhookRoutes.js
// Public webhook routes for carrier callbacks (no auth required)

import express from "express";
import webhookController from "../../controllers/logistics/webhookController.js";

const router = express.Router();

// Carrier webhook endpoint - public, no auth
// POST /api/v1/webhooks/logistics/:carrierId
router.post("/logistics/:carrierId", webhookController.handleCarrierWebhook);

// Health check for webhook endpoint
router.get("/logistics/health", (req, res) => {
    res.json({ status: "ok", service: "logistics-webhook" });
});

export default router;
