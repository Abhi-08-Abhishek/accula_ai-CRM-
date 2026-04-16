import subscriptionRepo from '../../repositories/admin/subscriptionRepository.js';
import planRepo from '../../repositories/admin/planRepository.js';
import historyRepo from '../../repositories/admin/historyRepository.js';
import { calculateTrialEnd, calculatePeriodEnd, calculateGracePeriodEnd } from '../../utils/admin/helpers.js';
import { SUBSCRIPTION_STATUS, SUBSCRIPTION_ACTIONS } from '../../utils/admin/constants.js';
import { SubscriptionNotFoundError, TrialAlreadyUsedError, PlanNotFoundError } from '../../utils/admin/errors.js';
import config from '../../config/admin/index.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('subscription-service');

/**
 * Subscription Service - Core business logic
 */

class SubscriptionService {
    /**
     * Get subscription by company ID
     * Returns null if not found (instead of throwing error)
     */
    async getByCompanyId(companyId) {
        if (!companyId) {
            return null;
        }

        const subscription = await subscriptionRepo.findByCompanyId(companyId);
        return subscription || null;
    }

    /**
     * Create free trial subscription for new company
     */
    async createTrialSubscription(companyId, planType = 'FreeTrial') {
        // Check if company already has subscription
        const existing = await subscriptionRepo.findByCompanyId(companyId);
        if (existing) {
            return existing;
        }

        // Get the plan
        const plan = await planRepo.findByType(planType);
        if (!plan) {
            throw new PlanNotFoundError(`Plan type ${planType} not found`);
        }

        // Calculate trial dates
        const trialStart = new Date();
        const trialEnd = calculateTrialEnd(plan.trialDays);

        // Create subscription
        const subscription = await subscriptionRepo.create({
            companyId,
            planId: plan.id,
            status: SUBSCRIPTION_STATUS.TRIALING,
            trialStart,
            trialEnd,
            isTrialUsed: true,
            autoRenew: true,
        });

        // Log history
        await historyRepo.create({
            subscriptionId: subscription.id,
            action: SUBSCRIPTION_ACTIONS.TRIAL_STARTED,
            toStatus: SUBSCRIPTION_STATUS.TRIALING,
            toPlanId: plan.id,
            performedBy: 'system',
            metadata: {
                trialDays: plan.trialDays,
                trialEnd: trialEnd.toISOString(),
            },
        });

        return subscription;
    }

    /**
     * Activate paid subscription
     * @param {string} companyId - Company ID
     * @param {string} razorpayOrderId - Razorpay order ID
     * @param {string} razorpayPaymentId - Razorpay payment ID
     * @param {string} planIdOrType - Either a plan ID (cuid) or plan type enum value
     */
    async activateSubscription(companyId, razorpayOrderId, razorpayPaymentId, planIdOrType = null) {
        logger.info(`Activating subscription for company ${companyId} with planIdOrType: ${planIdOrType}`);

        const subscription = await subscriptionRepo.findByCompanyId(companyId);

        if (!subscription) {
            throw new SubscriptionNotFoundError();
        }

        // If planIdOrType is provided, look up the plan
        let plan = subscription.plan;
        let newPlanId = subscription.planId;

        if (planIdOrType) {
            // First, try to find by ID directly (if it looks like a cuid)
            let newPlan = null;

            if (planIdOrType.startsWith('c') && planIdOrType.length >= 20) {
                // Looks like a CUID, try finding by ID first
                newPlan = await planRepo.findById(planIdOrType);
                logger.info(`Looking for plan by ID "${planIdOrType}": ${newPlan ? `Found ${newPlan.name}` : 'NOT FOUND'}`);
            }

            // If not found by ID, try by type
            if (!newPlan) {
                newPlan = await planRepo.findByType(planIdOrType);
                logger.info(`Looking for plan by type "${planIdOrType}": ${newPlan ? `Found ${newPlan.name}` : 'NOT FOUND'}`);
            }

            if (newPlan) {
                plan = newPlan;
                newPlanId = newPlan.id;
            } else {
                logger.warn(`Plan "${planIdOrType}" not found, keeping existing plan: ${subscription.plan?.name}`);
            }
        } else {
            logger.warn(`No planIdOrType provided, keeping existing plan: ${subscription.plan?.name}`);
        }

        const now = new Date();
        const periodEnd = calculatePeriodEnd(plan.billingCycle, now);

        // Update subscription with new plan and active status
        const updated = await subscriptionRepo.update(subscription.id, {
            planId: newPlanId,
            status: SUBSCRIPTION_STATUS.ACTIVE,
            currentPeriodStart: now,
            currentPeriodEnd: periodEnd,
            razorpaySubscriptionId: razorpayOrderId,
            razorpayCustomerId: razorpayPaymentId,
            autoRenew: true,
        });

        // Log history
        await historyRepo.create({
            subscriptionId: subscription.id,
            action: SUBSCRIPTION_ACTIONS.ACTIVATED,
            fromStatus: subscription.status,
            toStatus: SUBSCRIPTION_STATUS.ACTIVE,
            fromPlanId: subscription.planId,
            toPlanId: newPlanId,
            performedBy: 'system',
            metadata: {
                razorpayOrderId,
                razorpayPaymentId,
                periodEnd: periodEnd.toISOString(),
                planName: plan.name,
            },
        });

        return updated;
    }

    /**
     * Upgrade subscription to different plan
     */
    async upgradeSubscription(companyId, newPlanId, userId) {
        const subscription = await subscriptionRepo.findByCompanyId(companyId);

        if (!subscription) {
            throw new SubscriptionNotFoundError();
        }

        const newPlan = await planRepo.findById(newPlanId);
        if (!newPlan) {
            throw new PlanNotFoundError();
        }

        const oldPlanId = subscription.planId;
        const oldStatus = subscription.status;

        // Update subscription
        const updated = await subscriptionRepo.update(subscription.id, {
            planId: newPlanId,
        });

        // Log history
        await historyRepo.create({
            subscriptionId: subscription.id,
            action: SUBSCRIPTION_ACTIONS.UPGRADED,
            fromStatus: oldStatus,
            toStatus: subscription.status,
            fromPlanId: oldPlanId,
            toPlanId: newPlanId,
            performedBy: userId || 'user',
            metadata: {
                oldPlan: subscription.plan.name,
                newPlan: newPlan.name,
            },
        });

        return updated;
    }

    /**
     * Cancel subscription
     */
    async cancelSubscription(companyId, reason, userId, cancelImmediately = false) {
        const subscription = await subscriptionRepo.findByCompanyId(companyId);

        if (!subscription) {
            throw new SubscriptionNotFoundError();
        }

        const updateData = {
            cancelledAt: new Date(),
            cancellationReason: reason,
            autoRenew: false,
        };

        if (cancelImmediately) {
            updateData.status = SUBSCRIPTION_STATUS.CANCELLED;
        } else {
            updateData.cancelAtPeriodEnd = true;
        }

        const updated = await subscriptionRepo.update(subscription.id, updateData);

        // Log history
        await historyRepo.create({
            subscriptionId: subscription.id,
            action: SUBSCRIPTION_ACTIONS.CANCELLED,
            fromStatus: subscription.status,
            toStatus: cancelImmediately ? SUBSCRIPTION_STATUS.CANCELLED : subscription.status,
            performedBy: userId || 'user',
            metadata: {
                reason,
                cancelImmediately,
            },
        });

        return updated;
    }

    /**
     * Renew subscription
     */
    async renewSubscription(companyId) {
        const subscription = await subscriptionRepo.findByCompanyId(companyId);

        if (!subscription) {
            throw new SubscriptionNotFoundError();
        }

        const plan = subscription.plan;
        const now = new Date();
        const newPeriodEnd = calculatePeriodEnd(plan.billingCycle, now);

        const updated = await subscriptionRepo.update(subscription.id, {
            status: SUBSCRIPTION_STATUS.ACTIVE,
            currentPeriodStart: now,
            currentPeriodEnd: newPeriodEnd,
            gracePeriodEndsAt: null,
        });

        // Log history
        await historyRepo.create({
            subscriptionId: subscription.id,
            action: SUBSCRIPTION_ACTIONS.RENEWED,
            fromStatus: subscription.status,
            toStatus: SUBSCRIPTION_STATUS.ACTIVE,
            performedBy: 'system',
            metadata: {
                newPeriodEnd: newPeriodEnd.toISOString(),
            },
        });

        return updated;
    }

    /**
     * Expire trial
     */
    async expireTrial(subscriptionId) {
        const subscription = await subscriptionRepo.findById(subscriptionId);

        if (!subscription) {
            throw new SubscriptionNotFoundError();
        }

        const updated = await subscriptionRepo.update(subscriptionId, {
            status: SUBSCRIPTION_STATUS.EXPIRED,
        });

        // Log history
        await historyRepo.create({
            subscriptionId,
            action: SUBSCRIPTION_ACTIONS.EXPIRED,
            fromStatus: subscription.status,
            toStatus: SUBSCRIPTION_STATUS.EXPIRED,
            performedBy: 'system',
        });

        return updated;
    }

    /**
     * Mark subscription as past due and set grace period
     */
    async markPastDue(subscriptionId) {
        const subscription = await subscriptionRepo.findById(subscriptionId);

        if (!subscription) {
            throw new SubscriptionNotFoundError();
        }

        const gracePeriodEnd = calculateGracePeriodEnd(config.subscription.gracePeriodDays);

        const updated = await subscriptionRepo.update(subscriptionId, {
            status: SUBSCRIPTION_STATUS.PAST_DUE,
            gracePeriodEndsAt: gracePeriodEnd,
        });

        // Log history
        await historyRepo.create({
            subscriptionId,
            action: SUBSCRIPTION_ACTIONS.PAYMENT_FAILED,
            fromStatus: subscription.status,
            toStatus: SUBSCRIPTION_STATUS.PAST_DUE,
            performedBy: 'system',
            metadata: {
                gracePeriodEnd: gracePeriodEnd.toISOString(),
            },
        });

        return updated;
    }

    /**
     * Get subscription history
     */
    async getHistory(companyId) {
        const subscription = await subscriptionRepo.findByCompanyId(companyId);

        if (!subscription) {
            throw new SubscriptionNotFoundError();
        }

        return await historyRepo.findBySubscriptionId(subscription.id);
    }

    /**
     * Check if subscription is active
     */
    async isActive(companyId) {
        try {
            const subscription = await subscriptionRepo.findByCompanyId(companyId);

            if (!subscription) {
                return false;
            }

            const now = new Date();

            // Check trial
            if (subscription.status === SUBSCRIPTION_STATUS.TRIALING) {
                return new Date(subscription.trialEnd) > now;
            }

            // Check active
            if (subscription.status === SUBSCRIPTION_STATUS.ACTIVE) {
                return new Date(subscription.currentPeriodEnd) > now;
            }

            // Check past due with grace period
            if (subscription.status === SUBSCRIPTION_STATUS.PAST_DUE) {
                return subscription.gracePeriodEndsAt && new Date(subscription.gracePeriodEndsAt) > now;
            }

            return false;
        } catch (error) {
            return false;
        }
    }
}

export default new SubscriptionService();
