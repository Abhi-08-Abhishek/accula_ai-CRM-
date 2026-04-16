import express from 'express';
import userSubscriptionController from '../../controllers/admin/userSubscriptionController.js';
import { tenantAuth } from '../../middleware/admin/tenantAuth.js';

const router = express.Router();

// All routes require tenant authentication
router.use(tenantAuth);

// User-facing subscription routes (mounted at /api/subscriptions)
// Get current subscription
router.get('/current', userSubscriptionController.getCurrentSubscription);

// Create trial subscription
router.post('/trial', userSubscriptionController.createTrial);

// Upgrade subscription
router.post('/upgrade', userSubscriptionController.upgradeSubscription);

// Cancel subscription
router.post('/cancel', userSubscriptionController.cancelSubscription);

// Get subscription history
router.get('/history', userSubscriptionController.getHistory);

// Check subscription status
router.get('/status', userSubscriptionController.checkStatus);

// Get subscription usage vs limits
router.get('/usage', userSubscriptionController.getUsage);

export default router;
