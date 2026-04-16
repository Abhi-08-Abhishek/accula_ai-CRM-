// src/routes/subscriptionRoutes.js - Admin subscription management routes
import express from "express";
import subscriptionController from "../../controllers/admin/subscriptionController.js";

const router = express.Router();

// All routes require admin authentication (unifiedAuth must be called first)

// Admin subscription management routes (mounted at /api/admin/subscriptions)
router.get("/subscriptions", subscriptionController.getAllSubscriptions);
router.get("/subscriptions/stats", subscriptionController.getSubscriptionStats);
router.get("/subscriptions/revenue", subscriptionController.getRevenue);
router.get("/subscriptions/activity", subscriptionController.getRecentActivity);

router.get("/subscriptions/:id", subscriptionController.getSubscriptionById);
router.post("/subscriptions/:id/activate", subscriptionController.activateSubscription);
router.post("/subscriptions/:id/suspend", subscriptionController.suspendSubscription);

// Plan Management
router.post("/subscriptions/:id/change-plan", subscriptionController.changePlan);
router.get("/subscriptions/:id/available-plans", subscriptionController.getAvailablePlans);
router.post("/subscriptions/bulk-update", subscriptionController.bulkUpdateSubscriptions);

export default router;
