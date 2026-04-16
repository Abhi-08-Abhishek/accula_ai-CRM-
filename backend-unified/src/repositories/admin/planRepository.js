import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('plan-repository');

/**
 * Repository for Subscription Plan operations
 */
class PlanRepository {
    /**
     * Get all active plans
     */
    async findAll(filters = {}) {
        return await prisma.subscriptionPlan.findMany({
            where: {
                isActive: filters.isActive !== undefined ? filters.isActive : true,
                isPublic: filters.isPublic !== undefined ? filters.isPublic : undefined,
                planType: filters.planType || undefined,
            },
            orderBy: {
                sortOrder: 'asc',
            },
        });
    }

    /**
     * Get plan by ID
     */
    async findById(id) {
        return await prisma.subscriptionPlan.findUnique({
            where: { id },
        });
    }

    /**
     * Get plan by type with fallback to name and ID search
     * Handles cases where planType might be an enum, name, or even a plan ID
     */
    async findByType(planType) {
        logger.info(`Searching for plan with type: ${planType}`);

        // Valid enum values for SubscriptionPlanType
        const validPlanTypes = ['FreeTrial', 'Monthly', 'Annual', 'Enterprise', 'Legacy'];

        // First, try to find by exact planType (only if it's a valid enum value)
        if (validPlanTypes.includes(planType)) {
            const plan = await prisma.subscriptionPlan.findFirst({
                where: {
                    planType,
                    isActive: true,
                },
            });

            if (plan) {
                logger.info(`Found plan by type: ${plan.name} (${plan.id})`);
                return plan;
            }
        }

        // Second fallback: try to find by ID (in case planType is actually a plan ID)
        // CUIDs typically start with 'c' and are 25 characters long
        if (planType && planType.length >= 20 && planType.startsWith('c')) {
            const plan = await prisma.subscriptionPlan.findFirst({
                where: {
                    id: planType,
                    isActive: true,
                },
            });

            if (plan) {
                logger.info(`Found plan by ID: ${plan.name} (${plan.id})`);
                return plan;
            }
        }

        // Third fallback: try to find by name (case-insensitive)
        const plan = await prisma.subscriptionPlan.findFirst({
            where: {
                name: {
                    equals: planType,
                    mode: 'insensitive',
                },
                isActive: true,
            },
        });

        if (plan) {
            logger.info(`Found plan by name fallback: ${plan.name} (${plan.id})`);
            return plan;
        }

        logger.warn(`No plan found for type, ID, or name: ${planType}`);
        return null;
    }

    /**
     * Get plan by name
     */
    async findByName(name) {
        return await prisma.subscriptionPlan.findFirst({
            where: {
                name: {
                    equals: name,
                    mode: 'insensitive',
                },
                isActive: true,
            },
        });
    }

    /**
     * Get plan by Razorpay plan ID
     */
    async findByRazorpayPlanId(razorpayPlanId) {
        return await prisma.subscriptionPlan.findUnique({
            where: { razorpayPlanId },
        });
    }

    /**
     * Create a new plan
     */
    async create(data) {
        return await prisma.subscriptionPlan.create({
            data,
        });
    }

    /**
     * Update a plan
     */
    async update(id, data) {
        return await prisma.subscriptionPlan.update({
            where: { id },
            data,
        });
    }

    /**
     * Delete a plan (soft delete by setting isActive to false)
     */
    async delete(id) {
        return await prisma.subscriptionPlan.update({
            where: { id },
            data: { isActive: false },
        });
    }
}

export default new PlanRepository();
