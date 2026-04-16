import prisma from '../../utils/prisma.js';

class CostCenterService {
    /**
     * Create a new Cost Center
     */
    async createCostCenter(data) {
        return await prisma.costCenter.create({
            data: {
                name: data.name,
                code: data.code,
                description: data.description,
                companyId: data.companyId,
                isActive: data.isActive !== undefined ? data.isActive : true
            }
        });
    }

    /**
     * Update an existing Cost Center
     */
    async updateCostCenter(id, companyId, data) {
        return await prisma.costCenter.update({
            where: {
                id,
                companyId
            },
            data: {
                name: data.name,
                code: data.code,
                description: data.description,
                isActive: data.isActive
            }
        });
    }

    /**
     * Get all Cost Centers for a company
     */
    async getCostCenters(companyId, filters = {}) {
        const where = { companyId };
        if (filters.isActive !== undefined) where.isActive = filters.isActive;

        return await prisma.costCenter.findMany({
            where,
            orderBy: { name: 'asc' }
        });
    }

    /**
     * Get Cost Center by ID
     */
    async getCostCenterById(id, companyId) {
        return await prisma.costCenter.findUnique({
            where: { id, companyId }
        });
    }

    /**
     * Delete Cost Center (only if not linked to transactions, or just deactivate)
     */
    async deleteCostCenter(id, companyId) {
        // Check for links before deleting (simplified)
        const links = await Promise.all([
            prisma.expense.count({ where: { costCenterId: id } }),
            prisma.vendorTransaction.count({ where: { costCenterId: id } }),
            prisma.journalEntry.count({ where: { costCenterId: id } })
        ]);

        const totalLinks = links.reduce((sum, count) => sum + count, 0);
        if (totalLinks > 0) {
            // If linked, just deactivate
            return await this.updateCostCenter(id, companyId, { isActive: false });
        }

        return await prisma.costCenter.delete({
            where: { id, companyId }
        });
    }

    /**
     * Get performance report for a Cost Center
     * Aggregates expenses and journal entries tagged with the cost center
     */
    async getCostCenterReport(costCenterId, companyId, period = {}) {
        const { startDate, endDate } = period;

        const dateFilter = {};
        if (startDate) dateFilter.gte = new Date(startDate);
        if (endDate) dateFilter.lte = new Date(endDate);

        // Fetch aggregated expenses
        const expenses = await prisma.expense.aggregate({
            where: {
                costCenterId,
                companyId,
                date: dateFilter
            },
            _sum: {
                totalAmount: true
            },
            _count: {
                id: true
            }
        });

        // Fetch aggregated bills (VendorTransactions)
        const bills = await prisma.vendorTransaction.aggregate({
            where: {
                costCenterId,
                companyId,
                date: dateFilter,
                transactionType: 'Bill'
            },
            _sum: {
                totalAmount: true
            },
            _count: {
                id: true
            }
        });

        // Fetch journal entries
        const journalEntries = await prisma.journalEntry.findMany({
            where: {
                costCenterId,
                companyId,
                date: dateFilter
            },
            select: {
                amount: true
            }
        });

        let totalJournalAmount = 0;
        journalEntries.forEach(entry => {
            totalJournalAmount += parseFloat(entry.amount.toString());
        });

        const totalValue = (expenses._sum.totalAmount || 0) + (bills._sum.totalAmount || 0) + totalJournalAmount;

        return {
            costCenterId,
            period: { startDate, endDate },
            summary: {
                expenseTotal: expenses._sum.totalAmount || 0,
                expenseCount: expenses._count.id || 0,
                billTotal: bills._sum.totalAmount || 0,
                billCount: bills._count.id || 0,
                journalTotal: totalJournalAmount,
                journalCount: journalEntries.length,
                grandTotal: Math.round(totalValue * 100) / 100
            }
        };
    }
}

export default new CostCenterService();
