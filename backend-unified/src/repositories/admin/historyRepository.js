import prisma from '../../utils/prisma.js';

/**
 * Repository for Subscription History operations
 */
class HistoryRepository {
    /**
     * Create history entry
     */
    async create(data) {
        return await prisma.subscriptionHistory.create({
            data,
        });
    }

    /**
     * Get history by subscription ID
     */
    async findBySubscriptionId(subscriptionId, limit = 50) {
        return await prisma.subscriptionHistory.findMany({
            where: { subscriptionId },
            orderBy: {
                createdAt: 'desc',
            },
            take: limit,
        });
    }

    /**
     * Get history by action type
     */
    async findByAction(action, limit = 100) {
        return await prisma.subscriptionHistory.findMany({
            where: { action },
            orderBy: {
                createdAt: 'desc',
            },
            take: limit,
        });
    }

    /**
     * Get recent activity (Admin)
     */
    async findRecent(limit = 50) {
        return await prisma.subscriptionHistory.findMany({
            include: {
                subscription: {
                    include: {
                        company: {
                            select: {
                                name: true,
                            },
                        },
                    },
                },
            },
            orderBy: {
                createdAt: 'desc',
            },
            take: limit,
        });
    }
}

export default new HistoryRepository();
