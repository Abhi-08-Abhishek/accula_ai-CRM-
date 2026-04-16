import prisma from '../../utils/prisma.js';

/**
 * Repository for Subscription Invoice operations
 */
class InvoiceRepository {
    /**
     * Create invoice
     */
    async create(data) {
        return await prisma.subscriptionInvoice.create({
            data,
        });
    }

    /**
     * Find invoice by ID
     */
    async findById(id) {
        return await prisma.subscriptionInvoice.findUnique({
            where: { id },
            include: {
                subscription: {
                    include: {
                        plan: true,
                        company: true,
                    },
                },
            },
        });
    }

    /**
     * Find invoice by invoice number
     */
    async findByInvoiceNumber(invoiceNumber) {
        return await prisma.subscriptionInvoice.findUnique({
            where: { invoiceNumber },
            include: {
                subscription: {
                    include: {
                        plan: true,
                        company: true,
                    },
                },
            },
        });
    }

    /**
     * Find invoices by subscription ID
     */
    async findBySubscriptionId(subscriptionId) {
        return await prisma.subscriptionInvoice.findMany({
            where: { subscriptionId },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }

    /**
     * Find invoices by company ID
     */
    async findByCompanyId(companyId) {
        return await prisma.subscriptionInvoice.findMany({
            where: { companyId },
            orderBy: {
                createdAt: 'desc',
            },
        });
    }

    /**
     * Find pending invoices for retry
     */
    async findPendingForRetry() {
        const now = new Date();
        return await prisma.subscriptionInvoice.findMany({
            where: {
                status: 'Failed',
                nextRetryAt: {
                    lte: now,
                },
            },
            include: {
                subscription: {
                    include: {
                        plan: true,
                        company: true,
                    },
                },
            },
        });
    }

    /**
     * Update invoice
     */
    async update(id, data) {
        return await prisma.subscriptionInvoice.update({
            where: { id },
            data,
        });
    }

    /**
     * Update invoice by Razorpay invoice ID
     */
    async updateByRazorpayInvoiceId(razorpayInvoiceId, data) {
        return await prisma.subscriptionInvoice.updateMany({
            where: { razorpayInvoiceId },
            data,
        });
    }

    /**
     * Get revenue analytics (Admin)
     */
    async getRevenue(options = {}) {
        const { startDate, endDate } = options;

        const where = {
            status: 'Paid',
        };

        if (startDate || endDate) {
            where.paidAt = {};
            if (startDate) where.paidAt.gte = startDate;
            if (endDate) where.paidAt.lte = endDate;
        }

        const result = await prisma.subscriptionInvoice.aggregate({
            where,
            _sum: {
                totalAmount: true,
            },
            _count: true,
        });

        return {
            totalRevenue: result._sum.totalAmount || 0,
            totalInvoices: result._count,
        };
    }
}

export default new InvoiceRepository();
