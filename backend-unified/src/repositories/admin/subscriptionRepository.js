import prisma from '../../utils/prisma.js';

/**
 * Repository for Subscription operations
 */
class SubscriptionRepository {
    /**
     * Find subscription by company ID
     */
    async findByCompanyId(companyId) {
        return await prisma.subscription.findUnique({
            where: { companyId },
            include: {
                plan: true,
                company: {
                    select: {
                        id: true,
                        name: true,
                        email: true,
                    },
                },
            },
        });
    }

    /**
     * Find subscription by ID
     */
    async findById(id) {
        return await prisma.subscription.findUnique({
            where: { id },
            include: {
                plan: true,
                company: true,
            },
        });
    }

    /**
     * Find subscriptions by status
     */
    async findByStatus(status) {
        return await prisma.subscription.findMany({
            where: { status },
            include: {
                plan: true,
                company: true,
            },
        });
    }

    /**
     * Find expiring trials
     */
    async findExpiringTrials(date) {
        return await prisma.subscription.findMany({
            where: {
                status: 'Trialing',
                trialEnd: {
                    lte: date,
                },
            },
            include: {
                plan: true,
                company: true,
            },
        });
    }

    /**
     * Find expiring subscriptions
     */
    async findExpiringSubscriptions(date) {
        return await prisma.subscription.findMany({
            where: {
                status: 'Active',
                currentPeriodEnd: {
                    lte: date,
                },
            },
            include: {
                plan: true,
                company: true,
            },
        });
    }

    /**
     * Create a new subscription
     */
    async create(data) {
        return await prisma.subscription.create({
            data,
            include: {
                plan: true,
                company: true,
            },
        });
    }

    /**
     * Update subscription
     */
    async update(id, data) {
        return await prisma.subscription.update({
            where: { id },
            data,
            include: {
                plan: true,
                company: true,
            },
        });
    }

    /**
     * Update subscription by company ID
     */
    async updateByCompanyId(companyId, data) {
        return await prisma.subscription.update({
            where: { companyId },
            data,
            include: {
                plan: true,
                company: true,
            },
        });
    }

    /**
     * Delete subscription
     */
    async delete(id) {
        return await prisma.subscription.delete({
            where: { id },
        });
    }

    /**
     * Get subscription with history
     */
    async findWithHistory(companyId) {
        return await prisma.subscription.findUnique({
            where: { companyId },
            include: {
                plan: true,
                company: true,
                history: {
                    orderBy: {
                        createdAt: 'desc',
                    },
                    take: 10,
                },
            },
        });
    }

    /**
     * Get subscription with invoices
     */
    async findWithInvoices(companyId) {
        return await prisma.subscription.findUnique({
            where: { companyId },
            include: {
                plan: true,
                company: true,
                invoices: {
                    orderBy: {
                        createdAt: 'desc',
                    },
                },
            },
        });
    }

    /**
     * Find many subscriptions (Admin)
     */
    async findMany(options) {
        return await prisma.subscription.findMany(options);
    }

    /**
     * Count subscriptions (Admin)
     */
    async count(where = {}) {
        return await prisma.subscription.count({ where });
    }

    /**
     * Get subscription statistics (Admin)
     */
    async getStats() {
        const [total, trialing, active, pastDue, cancelled, expired, suspended] = await Promise.all([
            prisma.subscription.count(),
            prisma.subscription.count({ where: { status: 'Trialing' } }),
            prisma.subscription.count({ where: { status: 'Active' } }),
            prisma.subscription.count({ where: { status: 'PastDue' } }),
            prisma.subscription.count({ where: { status: 'Cancelled' } }),
            prisma.subscription.count({ where: { status: 'Expired' } }),
            prisma.subscription.count({ where: { status: 'Suspended' } }),
        ]);

        return {
            total,
            byStatus: {
                trialing,
                active,
                pastDue,
                cancelled,
                expired,
                suspended,
            },
        };
    }
}

export default new SubscriptionRepository();
