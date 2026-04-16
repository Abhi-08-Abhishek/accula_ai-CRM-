import prisma from '../../utils/prisma.js';

/**
 * Cash Flow Statement Report
 * Generates a statement organized by:
 * - Operating Activities (revenue from sales, expenses)
 * - Investing Activities (asset purchases/sales)
 * - Financing Activities (loans, equity)
 */
export const getCashFlowStatement = async (req, res) => {
    try {
        const { companyId } = req.context || req.auth;
        if (!companyId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        // console.log(`[CashFlow] Generating for Company: ${companyId}`);

        // Get date range from query params (default: current month)
        const now = new Date();
        const startDate = req.query.startDate
            ? new Date(req.query.startDate)
            : new Date(now.getFullYear(), now.getMonth(), 1);
        const endDate = req.query.endDate
            ? new Date(req.query.endDate)
            : new Date(now.getFullYear(), now.getMonth() + 1, 0);

        // Fetch all relevant financial data in parallel
        const [
            invoicePayments,
            billPayments,
            expenses,
            bankTransactions
        ] = await Promise.all([
            // Cash received from customers (invoice payments)
            prisma.payment.findMany({
                where: {
                    companyId,
                    completedAt: { gte: startDate, lte: endDate },
                    status: 'Success'
                },
                select: { amount: true, completedAt: true, method: true }
            }).catch(() => []),

            // Cash paid to suppliers (vendor payments)  
            prisma.vendorPayment.findMany({
                where: {
                    companyId,
                    paymentDate: { gte: startDate, lte: endDate },
                    status: { in: ['Success', 'Approved'] }
                },
                select: { amount: true, paymentDate: true, method: true }
            }).catch(() => []),

            // Operating expenses
            prisma.expense.findMany({
                where: {
                    companyId,
                    date: { gte: startDate, lte: endDate },
                    status: { in: ['Approved', 'Paid'] }
                },
                select: { totalAmount: true, date: true, category: { select: { name: true } } }
            }).catch(() => []),

            // Bank transactions for investing/financing
            prisma.bankTransaction.findMany({
                where: {
                    companyId,
                    date: { gte: startDate, lte: endDate }
                },
                select: {
                    amount: true,
                    type: true,
                    category: true,
                    description: true,
                    date: true
                }
            }).catch(() => [])
        ]);

        // Calculate Operating Activities
        const cashFromCustomers = invoicePayments.reduce((sum, p) => sum + (p.amount || 0), 0);
        const cashPaidToSuppliers = billPayments.reduce((sum, p) => sum + (p.amount || 0), 0);
        const operatingExpenses = expenses.reduce((sum, e) => sum + (e.totalAmount || 0), 0);

        const operatingActivities = {
            cashFromCustomers,
            cashPaidToSuppliers,
            operatingExpenses,
            netOperating: cashFromCustomers - cashPaidToSuppliers - operatingExpenses
        };

        // Calculate Investing Activities (asset purchases/sales from bank transactions)
        const assetTransactions = bankTransactions.filter(t =>
            t.category?.toLowerCase().includes('asset') ||
            t.description?.toLowerCase().includes('equipment') ||
            t.description?.toLowerCase().includes('furniture') ||
            t.description?.toLowerCase().includes('vehicle')
        );
        const assetPurchases = assetTransactions.filter(t => t.type === 'Withdrawal').reduce((sum, t) => sum + (t.amount || 0), 0);
        const assetSales = assetTransactions.filter(t => t.type === 'Deposit').reduce((sum, t) => sum + (t.amount || 0), 0);

        const investingActivities = {
            assetPurchases,
            assetSales,
            netInvesting: assetSales - assetPurchases
        };

        // Calculate Financing Activities (loans, equity from bank transactions)
        const financingTransactions = bankTransactions.filter(t =>
            t.category?.toLowerCase().includes('loan') ||
            t.category?.toLowerCase().includes('capital') ||
            t.category?.toLowerCase().includes('equity') ||
            t.description?.toLowerCase().includes('loan')
        );
        const loanProceeds = financingTransactions.filter(t => t.type === 'Deposit').reduce((sum, t) => sum + (t.amount || 0), 0);
        const loanRepayments = financingTransactions.filter(t => t.type === 'Withdrawal').reduce((sum, t) => sum + (t.amount || 0), 0);

        const financingActivities = {
            loanProceeds,
            loanRepayments,
            netFinancing: loanProceeds - loanRepayments
        };

        // Net Change in Cash
        const netCashChange = operatingActivities.netOperating +
            investingActivities.netInvesting +
            financingActivities.netFinancing;

        // Monthly breakdown for chart
        const monthlyData = [];
        const months = [];
        let currentMonth = new Date(startDate);
        while (currentMonth <= endDate) {
            months.push(new Date(currentMonth));
            currentMonth.setMonth(currentMonth.getMonth() + 1);
        }

        months.forEach(month => {
            const monthPaymentsIn = invoicePayments.filter(p => {
                const d = new Date(p.completedAt || p.date);
                return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
            }).reduce((sum, p) => sum + p.amount, 0);

            const monthPaymentsOut = billPayments.filter(p => {
                const d = new Date(p.paymentDate || p.completedAt || p.date);
                return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
            }).reduce((sum, p) => sum + p.amount, 0);

            const monthExpenses = expenses.filter(e => {
                const d = new Date(e.date);
                return d.getMonth() === month.getMonth() && d.getFullYear() === month.getFullYear();
            }).reduce((sum, e) => sum + e.totalAmount, 0);

            monthlyData.push({
                month: month.toLocaleString('en-US', { month: 'short', year: 'numeric' }),
                inflow: monthPaymentsIn,
                outflow: monthPaymentsOut + monthExpenses,
                net: monthPaymentsIn - monthPaymentsOut - monthExpenses
            });
        });

        res.json({
            success: true,
            data: {
                period: {
                    startDate: startDate.toISOString(),
                    endDate: endDate.toISOString()
                },
                operatingActivities,
                investingActivities,
                financingActivities,
                netCashChange,
                monthlyData,
                summary: {
                    totalInflow: cashFromCustomers + assetSales + loanProceeds,
                    totalOutflow: cashPaidToSuppliers + operatingExpenses + assetPurchases + loanRepayments,
                    netCashChange
                }
            }
        });

    } catch (error) {
        console.error('Error generating cash flow statement:', error);
        res.status(500).json({ success: false, message: 'Failed to generate cash flow statement' });
    }
};
