import { getTaxLabel } from '../../utils/formatCurrency.js';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('global-tax-service');

export class GlobalTaxService {
    /**
     * Calculate tax summary for a period
     * @param {string} companyId 
     * @param {Date} startDate 
     * @param {Date} endDate 
     */
    static async getTaxSummary(companyId, startDate, endDate) {
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { currency: true, country: true }
        });

        const currency = company?.currency || 'INR';
        const taxLabel = getTaxLabel(currency);

        // 1. Calculate Output Tax (from Invoices)
        const outputTax = await prisma.invoice.aggregate({
            where: {
                companyId,
                issueDate: { gte: startDate, lte: endDate },
                status: { notIn: ['draft'] }
            },
            _sum: { totalAmount: true, subTotal: true }
        });

        // 2. Calculate Input Tax (from Expenses/Bills)
        // Expenses
        const inputTaxExpenses = await prisma.expense.aggregate({
            where: {
                companyId,
                date: { gte: startDate, lte: endDate },
                status: 'Paid'
            },
            _sum: { amount: true }
        });

        // Bills (Vendor Transactions)
        const inputTaxBills = await prisma.vendorTransaction.aggregate({
            where: {
                companyId,
                date: { gte: startDate, lte: endDate },
                transactionType: 'Bill'
            },
            _sum: { gstAmount: true }
        });

        const totalOutputTax = (outputTax._sum.totalAmount || 0) - (outputTax._sum.subTotal || 0);
        const totalInputTax = (inputTaxBills._sum.gstAmount || 0);
        // Note: For expenses, we might need a separate field for tax if not included in amount
        // assuming amount is gross and we need to derive tax or it has a tax field.
        // For now, focusing on Bill.gstAmount which is explicit.

        return {
            taxLabel,
            currency,
            outputTax: totalOutputTax,
            inputTax: totalInputTax,
            netLiability: totalOutputTax - totalInputTax,
            period: {
                start: startDate,
                end: endDate
            }
        };
    }
}

export default GlobalTaxService;
