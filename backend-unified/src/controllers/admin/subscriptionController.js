// Keep repository imports consistent with actual folder name "Admin"
import subscriptionRepo from '../../repositories/admin/subscriptionRepository.js';
import historyRepo from '../../repositories/admin/historyRepository.js';
import invoiceRepo from '../../repositories/admin/invoiceRepository.js';
import planRepo from '../../repositories/admin/planRepository.js';
import { asyncHandler } from '../../utils/admin/helpers.js';

/**
 * Subscription Management Controller (Admin)
 */
class SubscriptionController {
    /**
     * Get all subscriptions with pagination and filters
     * GET /api/subscriptions
     */
    getAllSubscriptions = asyncHandler(async (req, res) => {
        const { status, planType, page = 1, limit = 20 } = req.query;

        // Build filter
        const where = {};
        if (status) where.status = status;
        if (planType) where.plan = { planType };

        // Get subscriptions with pagination
        const subscriptions = await subscriptionRepo.findMany({
            where,
            include: {
                plan: true,
                company: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        createdAt: true,
                    },
                },
            },
            orderBy: {
                createdAt: 'desc',
            },
            skip: (page - 1) * limit,
            take: parseInt(limit),
        });

        // Get total count
        const total = await subscriptionRepo.count(where);

        res.json({
            success: true,
            data: {
                subscriptions,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    pages: Math.ceil(total / limit),
                },
            },
        });
    });

    /**
     * Get subscription by ID
     * GET /api/subscriptions/:id
     */
    getSubscriptionById = asyncHandler(async (req, res) => {
        const { id } = req.params;

        const subscription = await subscriptionRepo.findById(id);

        if (!subscription) {
            return res.status(404).json({
                success: false,
                error: 'Subscription not found',
            });
        }

        res.json({
            success: true,
            data: subscription,
        });
    });

    /**
     * Get subscription statistics
     * GET /api/subscriptions/stats
     */
    getSubscriptionStats = asyncHandler(async (req, res) => {
        const stats = await subscriptionRepo.getStats();

        res.json({
            success: true,
            data: stats,
        });
    });

    /**
     * Get revenue analytics
     * GET /api/subscriptions/revenue
     */
    getRevenue = asyncHandler(async (req, res) => {
        const { startDate, endDate } = req.query;

        const revenue = await invoiceRepo.getRevenue({
            startDate: startDate ? new Date(startDate) : undefined,
            endDate: endDate ? new Date(endDate) : undefined,
        });

        res.json({
            success: true,
            data: revenue,
        });
    });

    /**
     * Activate subscription (admin override)
     * POST /api/subscriptions/:id/activate
     */
    activateSubscription = asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body || {};

        // Get current subscription
        const currentSubscription = await subscriptionRepo.findById(id);

        if (!currentSubscription) {
            return res.status(404).json({
                success: false,
                error: 'Subscription not found',
            });
        }

        // Update subscription
        const subscription = await subscriptionRepo.update(id, {
            status: 'Active',
        });

        // Log admin action
        await historyRepo.create({
            subscriptionId: id,
            action: 'Activated',
            fromStatus: currentSubscription.status,
            toStatus: 'Active',
            performedBy: req.admin?.adminId || 'admin',
            reason: reason || 'Admin override',
        });

        res.json({
            success: true,
            message: 'Subscription activated',
            data: subscription,
        });
    });

    /**
     * Suspend subscription
     * POST /api/subscriptions/:id/suspend
     */
    suspendSubscription = asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { reason } = req.body || {};

        // Get current subscription
        const currentSubscription = await subscriptionRepo.findById(id);

        if (!currentSubscription) {
            return res.status(404).json({
                success: false,
                error: 'Subscription not found',
            });
        }

        // Update subscription
        const subscription = await subscriptionRepo.update(id, {
            status: 'Suspended',
        });

        // Log admin action
        await historyRepo.create({
            subscriptionId: id,
            action: 'Suspended',
            fromStatus: currentSubscription.status,
            toStatus: 'Suspended',
            performedBy: req.admin?.adminId || 'admin',
            reason: reason || 'Admin action',
        });

        res.json({
            success: true,
            message: 'Subscription suspended',
            data: subscription,
        });
    });

    /**
     * Get recent subscription activity
     * GET /api/subscriptions/activity
     */
    getRecentActivity = asyncHandler(async (req, res) => {
        const { limit = 50 } = req.query;

        const activity = await historyRepo.findRecent(parseInt(limit));

        res.json({
            success: true,
            data: activity,
        });
    });

    /**
     * Change customer's subscription plan (Admin)
     * POST /api/subscriptions/:id/change-plan
     */
    changePlan = asyncHandler(async (req, res) => {
        const { id } = req.params;
        const { planId, reason } = req.body || {};

        if (!planId) {
            return res.status(400).json({
                success: false,
                error: 'Plan ID is required',
            });
        }

        // Get subscription
        const subscription = await subscriptionRepo.findById(id);
        if (!subscription) {
            return res.status(404).json({
                success: false,
                error: 'Subscription not found',
            });
        }

        // Get new plan
        const newPlan = await planRepo.findById(planId);
        if (!newPlan) {
            return res.status(404).json({
                success: false,
                error: 'Plan not found',
            });
        }

        const oldPlan = subscription.plan;
        const isUpgrade = newPlan.price > oldPlan.price;

        // Update subscription
        const updatedSubscription = await subscriptionRepo.update(id, {
            planId: planId,
        });

        // Log admin action
        await historyRepo.create({
            subscriptionId: id,
            action: isUpgrade ? 'Upgraded' : 'Downgraded',
            fromStatus: subscription.status,
            toStatus: subscription.status,
            performedBy: req.admin?.adminId || 'admin',
            reason: reason || `Plan changed from ${oldPlan.name} to ${newPlan.name}`,
            metadata: {
                oldPlanId: oldPlan.id,
                oldPlanName: oldPlan.name,
                oldPlanPrice: oldPlan.price,
                newPlanId: newPlan.id,
                newPlanName: newPlan.name,
                newPlanPrice: newPlan.price,
            },
        });

        res.json({
            success: true,
            message: `Subscription ${isUpgrade ? 'upgraded' : 'downgraded'} successfully`,
            data: {
                subscription: updatedSubscription,
                oldPlan: { id: oldPlan.id, name: oldPlan.name, price: oldPlan.price },
                newPlan: { id: newPlan.id, name: newPlan.name, price: newPlan.price },
                isUpgrade,
            },
        });
    });

    /**
     * Get all available plans for subscription change
     * GET /api/subscriptions/:id/available-plans
     */
    getAvailablePlans = asyncHandler(async (req, res) => {
        const { id } = req.params;

        // Get subscription
        const subscription = await subscriptionRepo.findById(id);
        if (!subscription) {
            return res.status(404).json({
                success: false,
                error: 'Subscription not found',
            });
        }

        // Get all active plans
        const plans = await planRepo.findAll({ isActive: true, isPublic: true });

        // Mark current plan and categorize
        const categorizedPlans = plans.map(plan => ({
            ...plan,
            isCurrent: plan.id === subscription.planId,
            isUpgrade: plan.price > subscription.plan.price,
            isDowngrade: plan.price < subscription.plan.price,
            priceDifference: plan.price - subscription.plan.price,
        }));

        res.json({
            success: true,
            data: {
                currentPlan: subscription.plan,
                availablePlans: categorizedPlans,
            },
        });
    });

    /**
     * Bulk update subscriptions (Admin)
     * POST /api/subscriptions/bulk-update
     */
    bulkUpdateSubscriptions = asyncHandler(async (req, res) => {
        const { subscriptionIds, updates } = req.body || {};

        if (!subscriptionIds || !Array.isArray(subscriptionIds) || subscriptionIds.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'Subscription IDs array is required',
            });
        }

        if (!updates || typeof updates !== 'object') {
            return res.status(400).json({
                success: false,
                error: 'Updates object is required',
            });
        }

        const results = {
            success: [],
            failed: [],
        };

        for (const id of subscriptionIds) {
            try {
                await subscriptionRepo.update(id, updates);

                // Log admin action
                await historyRepo.create({
                    subscriptionId: id,
                    action: 'Updated',
                    performedBy: req.admin?.adminId || 'admin',
                    reason: 'Bulk update',
                    metadata: updates,
                });

                results.success.push(id);
            } catch (error) {
                results.failed.push({ id, error: error.message });
            }
        }

        res.json({
            success: true,
            message: `Updated ${results.success.length} subscriptions`,
            data: results,
        });
    });
}

export default new SubscriptionController();
