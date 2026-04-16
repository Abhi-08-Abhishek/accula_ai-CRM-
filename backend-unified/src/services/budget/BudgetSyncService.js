// src/services/budget/BudgetSyncService.js
// Real-time Budget Sync Service for SaaS Multi-Tenant Accounting
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger('BudgetSyncService');

/**
 * BudgetSyncService - Real-time Actuals Synchronization
 * 
 * Syncs budget actuals from:
 * - Expenses (for Expense budgets)
 * - Invoices (for Revenue budgets)
 */
class BudgetSyncService {

    /**
     * Sync actuals for all budget items from linked transactions
     * @param {string} budgetId - Budget ID to sync
     * @returns {object} Sync results with updated totals
     */
    async syncActualsFromTransactions(budgetId) {
        const budget = await prisma.budget.findUnique({
            where: { id: budgetId },
            include: { items: true, periods: true }
        });

        if (!budget) {
            throw new Error(`Budget ${budgetId} not found`);
        }

        const { companyId, startDate, endDate, budgetFor } = budget;
        let totalActual = 0;

        // Get all expenses in date range for this company
        let allExpenses = [];
        if (budgetFor === 'Expense' || budgetFor === 'Both') {
            try {
                allExpenses = await prisma.expense.findMany({
                    where: {
                        companyId,
                        date: { gte: startDate, lte: endDate },
                        status: { in: ['Approved', 'Paid'] }
                    },
                    include: { category: true }
                });
                logger.info(`Found ${allExpenses.length} expenses for budget ${budgetId}`);
            } catch (err) {
                logger.error(`Failed to fetch expenses: ${err.message}`);
            }
        }

        // Phase 5: Get Vendor Payments
        let allVendorPayments = [];
        if (budgetFor === 'Expense' || budgetFor === 'Both') {
            try {
                allVendorPayments = await prisma.vendorPayment.findMany({
                    where: {
                        companyId,
                        paymentDate: { gte: startDate, lte: endDate },
                        status: { in: ['Completed', 'Success'] }
                    },
                    include: { vendor: { include: { category: true } } }
                });
                logger.info(`Found ${allVendorPayments.length} vendor payments for budget ${budgetId}`);
            } catch (err) {
                logger.warn(`Failed to fetch vendor payments: ${err.message}`);
            }
        }

        // Phase 5: Get Bank Transactions (Withdrawals)
        let allBankWithdrawals = [];
        if (budgetFor === 'Expense' || budgetFor === 'Both') {
            try {
                allBankWithdrawals = await prisma.bankTransaction.findMany({
                    where: {
                        companyId,
                        date: { gte: startDate, lte: endDate },
                        type: 'Withdrawal'
                    }
                });
                logger.info(`Found ${allBankWithdrawals.length} bank withdrawals for budget ${budgetId}`);
            } catch (err) {
                logger.warn(`Failed to fetch bank transactions: ${err.message}`);
            }
        }

        // Get all invoices in date range for revenue budgets
        let allInvoices = [];
        if (budgetFor === 'Revenue' || budgetFor === 'Both') {
            try {
                allInvoices = await prisma.invoice.findMany({
                    where: {
                        companyId,
                        issueDate: { gte: startDate, lte: endDate },
                        status: { in: ['Paid', 'PartiallyPaid', 'Unpaid'] }
                    }
                });
                logger.info(`Found ${allInvoices.length} invoices for budget ${budgetId}`);
            } catch (err) {
                logger.error(`Failed to fetch invoices: ${err.message}`);
            }
        }

        // Track seen entity IDs to avoid double counting
        const processedExpenseIds = new Set(allExpenses.map(e => e.id));
        const processedPaymentIds = new Set();
        const processedWithdrawalIds = new Set();

        // Process each budget item
        for (const item of budget.items) {
            let itemActual = 0;

            if (budgetFor === 'Expense' || budgetFor === 'Both') {
                // 1. Filter expenses by category
                const matchingExpenses = allExpenses.filter(exp => {
                    if (item.categoryId && exp.categoryId === item.categoryId) return true;
                    if (item.categoryName && exp.category?.name) {
                        return exp.category.name.toLowerCase().includes(item.categoryName.toLowerCase()) ||
                            item.categoryName.toLowerCase().includes(exp.category.name.toLowerCase());
                    }
                    if (item.categoryName && exp.description) {
                        return exp.description.toLowerCase().includes(item.categoryName.toLowerCase());
                    }
                    return false;
                });

                itemActual += matchingExpenses.reduce((sum, exp) => sum + (exp.totalAmount || exp.amount || 0), 0);

                // 2. Filter vendor payments (avoiding double counting with expenses)
                const matchingPayments = allVendorPayments.filter(pay => {
                    if (processedPaymentIds.has(pay.id)) return false;

                    // Skip if linked to a processed expense
                    if (pay.billId && allExpenses.some(e => e.id === pay.billId)) return false;

                    const vendorCatName = pay.vendor?.category?.name;
                    const vendorName = pay.vendor?.name;

                    if (item.categoryName) {
                        const lowCat = item.categoryName.toLowerCase();
                        if (vendorCatName?.toLowerCase().includes(lowCat)) return true;
                        if (vendorName?.toLowerCase().includes(lowCat)) return true;
                        if (pay.notes?.toLowerCase().includes(lowCat)) return true;
                    }
                    return false;
                });

                const paymentTotal = matchingPayments.reduce((sum, pay) => sum + pay.amount, 0);
                itemActual += paymentTotal;
                matchingPayments.forEach(p => processedPaymentIds.add(p.id));

                // 3. Filter bank withdrawals (avoiding double counting with expenses/payments)
                const matchingWithdrawals = allBankWithdrawals.filter(w => {
                    if (processedWithdrawalIds.has(w.id)) return false;

                    // Skip if matched to a processed entity
                    if (w.matchedId && (processedExpenseIds.has(w.matchedId) || processedPaymentIds.has(w.matchedId))) return false;

                    if (item.categoryName) {
                        const lowCat = item.categoryName.toLowerCase();
                        if (w.description?.toLowerCase().includes(lowCat)) return true;
                    }
                    return false;
                });

                const withdrawalTotal = matchingWithdrawals.reduce((sum, w) => sum + w.amount, 0);
                itemActual += withdrawalTotal;
                matchingWithdrawals.forEach(w => processedWithdrawalIds.add(w.id));

                if (matchingExpenses.length > 0 || matchingPayments.length > 0 || matchingWithdrawals.length > 0) {
                    logger.info(`Category "${item.categoryName}": ${matchingExpenses.length} exp, ${matchingPayments.length} pay, ${matchingWithdrawals.length} bank = ₹${itemActual}`);
                }
            }

            if (budgetFor === 'Revenue' || budgetFor === 'Both') {
                // For revenue, distribute total invoices proportionally by budget ratio
                const invoiceTotal = allInvoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
                const budgetRatio = budget.totalBudgeted > 0
                    ? item.budgetedAmount / budget.totalBudgeted
                    : 0;
                itemActual += Math.round(invoiceTotal * budgetRatio * 100) / 100;
            }

            // Update the budget item
            const variance = item.budgetedAmount - itemActual;
            await prisma.budgetItem.update({
                where: { id: item.id },
                data: {
                    actualAmount: itemActual,
                    variance,
                    updatedAt: new Date()
                }
            });

            totalActual += itemActual;
        }

        // If no category matches found, show total unallocated as fallback
        if (totalActual === 0 && (allExpenses.length > 0 || allVendorPayments.length > 0 || allBankWithdrawals.length > 0)) {
            const totalExp = allExpenses.reduce((sum, e) => sum + (e.totalAmount || e.amount || 0), 0);
            const totalPay = allVendorPayments.reduce((sum, p) => sum + p.amount, 0);
            const totalBank = allBankWithdrawals.reduce((sum, w) => sum + w.amount, 0);
            const grandTotal = totalExp + totalPay + totalBank;

            logger.info(`No category matches. Total unallocated: ₹${grandTotal}`);

            // Distribute proportionally across all budget items
            for (const item of budget.items) {
                const ratio = budget.totalBudgeted > 0 ? item.budgetedAmount / budget.totalBudgeted : 0;
                const itemActual = Math.round(grandTotal * ratio * 100) / 100;

                await prisma.budgetItem.update({
                    where: { id: item.id },
                    data: {
                        actualAmount: itemActual,
                        variance: item.budgetedAmount - itemActual,
                        updatedAt: new Date()
                    }
                });

                totalActual += itemActual;
            }
        }

        // Update budget totals
        const totalVariance = budget.totalBudgeted - totalActual;
        await prisma.budget.update({
            where: { id: budgetId },
            data: {
                totalActual,
                variance: totalVariance,
                updatedAt: new Date()
            }
        });

        logger.info(`📊 Budget ${budgetId} synced: Actual=₹${totalActual}, Variance=₹${totalVariance}`);

        return {
            budgetId,
            totalBudgeted: budget.totalBudgeted,
            totalActual,
            variance: totalVariance,
            itemsUpdated: budget.items.length,
            expensesProcessed: allExpenses.length,
            paymentsProcessed: allVendorPayments.length,
            withdrawalsProcessed: allBankWithdrawals.length,
            invoicesProcessed: allInvoices.length
        };
    }

    /**
     * Get real-time actuals without storing (for dashboard widgets)
     * @param {string} budgetId - Budget ID
     * @returns {object} Live totals
     */
    async getRealtimeActuals(budgetId) {
        const budget = await prisma.budget.findUnique({
            where: { id: budgetId },
            include: { items: true }
        });

        if (!budget) {
            throw new Error(`Budget ${budgetId} not found`);
        }

        const { companyId, startDate, endDate, budgetFor } = budget;
        let liveActual = 0;

        if (budgetFor === 'Expense' || budgetFor === 'Both') {
            try {
                // Aggregate Expenses
                const expenseSum = await prisma.expense.aggregate({
                    where: {
                        companyId,
                        date: { gte: startDate, lte: endDate },
                        status: { in: ['Approved', 'Paid'] }
                    },
                    _sum: { totalAmount: true }
                });
                liveActual += expenseSum._sum.totalAmount || 0;

                // Aggregate Vendor Payments (excluding those matched to expenses if possible, 
                // but aggregate is rough, so we just sum them all for "live" view)
                const paymentSum = await prisma.vendorPayment.aggregate({
                    where: {
                        companyId,
                        paymentDate: { gte: startDate, lte: endDate },
                        status: { in: ['Completed', 'Success'] }
                    },
                    _sum: { amount: true }
                });
                liveActual += paymentSum._sum.amount || 0;

                // Aggregate Bank Withdrawals 
                const withdrawalSum = await prisma.bankTransaction.aggregate({
                    where: {
                        companyId,
                        date: { gte: startDate, lte: endDate },
                        type: 'Withdrawal',
                        isReconciled: false // Only count unreconciled as "extra" actuals to avoid double counting
                    },
                    _sum: { amount: true }
                });
                liveActual += withdrawalSum._sum.amount || 0;
            } catch (err) {
                logger.warn(`Realtime expense aggregate failed: ${err.message}`);
            }
        }

        if (budgetFor === 'Revenue' || budgetFor === 'Both') {
            try {
                const invoiceSum = await prisma.invoice.aggregate({
                    where: {
                        companyId,
                        issueDate: { gte: startDate, lte: endDate },
                        status: { in: ['Paid', 'PartiallyPaid', 'Unpaid'] }
                    },
                    _sum: { totalAmount: true }
                });
                liveActual += invoiceSum._sum.totalAmount || 0;
            } catch (err) {
                logger.warn(`Realtime invoice aggregate failed: ${err.message}`);
            }
        }

        const utilization = budget.totalBudgeted > 0
            ? Math.round((liveActual / budget.totalBudgeted) * 100)
            : 0;

        return {
            budgetId,
            budgetName: budget.name,
            totalBudgeted: budget.totalBudgeted,
            liveActual,
            variance: budget.totalBudgeted - liveActual,
            utilization,
            isOverBudget: liveActual > budget.totalBudgeted,
            warningLevel: utilization >= budget.criticalThreshold
                ? 'critical'
                : utilization >= budget.warningThreshold
                    ? 'warning'
                    : 'normal'
        };
    }

    /**
     * Sync all active budgets for a company
     * @param {string} companyId - Company ID
     */
    async syncAllActiveBudgets(companyId) {
        const activeBudgets = await prisma.budget.findMany({
            where: { companyId, status: 'Active' }
        });

        const results = [];
        for (const budget of activeBudgets) {
            try {
                const result = await this.syncActualsFromTransactions(budget.id);
                results.push({ ...result, success: true });
            } catch (error) {
                logger.error(`Failed to sync budget ${budget.id}: ${error.message}`);
                results.push({ budgetId: budget.id, success: false, error: error.message });
            }
        }

        return results;
    }
}

// Export singleton instance
let instance = null;
export const getBudgetSyncService = () => {
    if (!instance) {
        instance = new BudgetSyncService();
    }
    return instance;
};

export default BudgetSyncService;
