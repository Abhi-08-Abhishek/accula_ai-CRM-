import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("paymentReportController");

/**
 * Payment Flow Report Controller
 * Real-time transaction data from Payment, VendorPayment, and BankTransaction models
 */

// ============================================
// GET PAYMENT FLOW SUMMARY
// ============================================
export const getPaymentFlowSummary = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const { startDate, endDate } = req.query;
        const dateFilter = {};
        if (startDate) dateFilter.gte = new Date(startDate);
        if (endDate) dateFilter.lte = new Date(endDate);

        // Customer Payments (Inflows)
        const customerPayments = await prisma.payment.findMany({
            where: {
                companyId,
                ...(Object.keys(dateFilter).length > 0 ? { initiatedAt: dateFilter } : {})
            },
            select: { amount: true, status: true }
        });

        const customerByStatus = {};
        customerPayments.forEach(p => {
            if (!customerByStatus[p.status]) customerByStatus[p.status] = { count: 0, amount: 0 };
            customerByStatus[p.status].count += 1;
            customerByStatus[p.status].amount += Number(p.amount) || 0;
        });

        // Vendor Payments (Outflows)
        const vendorPayments = await prisma.vendorPayment.findMany({
            where: {
                companyId,
                ...(Object.keys(dateFilter).length > 0 ? { paymentDate: dateFilter } : {})
            },
            select: { amount: true, status: true }
        });

        const vendorByStatus = {};
        vendorPayments.forEach(p => {
            if (!vendorByStatus[p.status]) vendorByStatus[p.status] = { count: 0, amount: 0 };
            vendorByStatus[p.status].count += 1;
            vendorByStatus[p.status].amount += Number(p.amount) || 0;
        });

        // Bank Transactions for cash flow
        const bankTransactions = await prisma.bankTransaction.findMany({
            where: {
                companyId,
                ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {})
            },
            select: { amount: true, type: true, isReconciled: true }
        });

        let totalInflows = 0;
        let totalOutflows = 0;
        let reconciledCount = 0;

        bankTransactions.forEach(t => {
            if (t.type === 'Deposit' || t.type === 'Credit') {
                totalInflows += Number(t.amount) || 0;
            } else {
                totalOutflows += Number(t.amount) || 0;
            }
            if (t.isReconciled) reconciledCount++;
        });

        // Recent payments for activity feed
        const recentCustomerPayments = await prisma.payment.findMany({
            where: { companyId, status: 'Success' },
            orderBy: { initiatedAt: 'desc' },
            take: 5,
            include: { customer: { select: { name: true } }, invoice: { select: { invoiceNumber: true } } }
        });

        const recentVendorPayments = await prisma.vendorPayment.findMany({
            where: { companyId, status: { in: ['Approved', 'Success'] } },
            orderBy: { paymentDate: 'desc' },
            take: 5,
            include: { vendor: { select: { name: true } }, purchaseOrder: { select: { poNumber: true } } }
        });

        // Calculate totals for all successful customer payments
        // Also include bank deposits if customer payments are missing
        let customerReceived = customerPayments
            .filter(p => p.status?.toLowerCase() === 'success')
            .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
        let customerReceivedCount = customerPayments
            .filter(p => p.status?.toLowerCase() === 'success').length;

        // If no customer payments in Payment table, use bank inflows
        if (customerReceived === 0 && totalInflows > 0) {
            customerReceived = totalInflows;
            customerReceivedCount = bankTransactions.filter(t => t.type === 'Deposit' || t.type === 'Credit').length;
        }

        // Calculate totals for all approved/successful vendor payments
        // Also include bank withdrawals if vendor payments are missing from VendorPayment table
        let vendorPaid = vendorPayments
            .filter(p => ['success', 'approved'].includes(p.status?.toLowerCase()))
            .reduce((sum, p) => sum + (Number(p.amount) || 0), 0);
        let vendorPaidCount = vendorPayments
            .filter(p => ['success', 'approved'].includes(p.status?.toLowerCase())).length;

        // If no vendor payments in VendorPayment table, use bank outflows (withdrawals)
        if (vendorPaid === 0 && totalOutflows > 0) {
            vendorPaid = totalOutflows;
            vendorPaidCount = bankTransactions.filter(t => t.type === 'Withdrawal' || t.type === 'Debit').length;
        }

        res.json({
            success: true,
            summary: {
                customerPayments: {
                    ...customerByStatus,
                    // Add normalized totals for frontend
                    Success: { count: customerReceivedCount, amount: customerReceived },
                    success: { count: customerReceivedCount, amount: customerReceived }
                },
                vendorPayments: {
                    ...vendorByStatus,
                    // Add normalized totals for frontend (use bank withdrawals as fallback)
                    Approved: { count: vendorPaidCount, amount: vendorPaid },
                    approved: { count: vendorPaidCount, amount: vendorPaid },
                    Success: { count: vendorPaidCount, amount: vendorPaid },
                    success: { count: vendorPaidCount, amount: vendorPaid }
                },
                cashFlow: {
                    inflows: totalInflows,
                    outflows: totalOutflows,
                    net: totalInflows - totalOutflows
                },
                bankReconciliation: {
                    total: bankTransactions.length,
                    reconciled: reconciledCount,
                    rate: bankTransactions.length > 0 ? Math.round((reconciledCount / bankTransactions.length) * 100) : 0
                },
                recentCustomerPayments,
                recentVendorPayments,
                fetchedAt: new Date().toISOString()
            }
        });
    } catch (err) {
        logger.error("getPaymentFlowSummary error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch payment summary", error: err.message });
    }
};

// ============================================
// GET CUSTOMER PAYMENTS REPORT
// ============================================
export const getCustomerPaymentReport = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const {
            startDate, endDate, status, customerId, gateway, method,
            page = 1, limit = 20, sortBy = 'initiatedAt', sortOrder = 'desc'
        } = req.query;

        const where = { companyId };
        if (startDate || endDate) {
            where.initiatedAt = {};
            if (startDate) where.initiatedAt.gte = new Date(startDate);
            if (endDate) where.initiatedAt.lte = new Date(endDate);
        }
        if (status) where.status = status;
        if (customerId) where.customerId = customerId;
        if (gateway) where.gateway = gateway;
        if (method) where.method = method;

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const take = parseInt(limit);

        const [payments, total] = await Promise.all([
            prisma.payment.findMany({
                where,
                orderBy: { [sortBy]: sortOrder },
                skip,
                take,
                include: {
                    customer: { select: { id: true, name: true, email: true } },
                    invoice: { select: { id: true, invoiceNumber: true, totalAmount: true } }
                }
            }),
            prisma.payment.count({ where })
        ]);

        res.json({
            success: true,
            payments,
            pagination: { page: parseInt(page), limit: take, total, pages: Math.ceil(total / take) }
        });
    } catch (err) {
        logger.error("getCustomerPaymentReport error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch customer payments" });
    }
};

// ============================================
// GET VENDOR PAYMENTS REPORT
// ============================================
export const getVendorPaymentReport = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const {
            startDate, endDate, status, vendorId, method, paymentType,
            page = 1, limit = 20, sortBy = 'paymentDate', sortOrder = 'desc'
        } = req.query;

        const where = { companyId };
        if (startDate || endDate) {
            where.paymentDate = {};
            if (startDate) where.paymentDate.gte = new Date(startDate);
            if (endDate) where.paymentDate.lte = new Date(endDate);
        }
        if (status) where.status = status;
        if (vendorId) where.vendorId = vendorId;
        if (method) where.method = method;
        if (paymentType) where.paymentType = paymentType;

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const take = parseInt(limit);

        // First try VendorPayment table
        let [payments, total] = await Promise.all([
            prisma.vendorPayment.findMany({
                where,
                orderBy: { [sortBy]: sortOrder },
                skip,
                take,
                include: {
                    vendor: { select: { id: true, name: true } },
                    purchaseOrder: { select: { id: true, poNumber: true } }
                }
            }),
            prisma.vendorPayment.count({ where })
        ]);

        // If no vendor payments, fallback to bank withdrawals
        if (payments.length === 0) {
            const bankWhere = {
                companyId,
                type: { in: ['Withdrawal', 'Debit'] }
            };
            if (startDate || endDate) {
                bankWhere.date = {};
                if (startDate) bankWhere.date.gte = new Date(startDate);
                if (endDate) bankWhere.date.lte = new Date(endDate);
            }

            const bankWithdrawals = await prisma.bankTransaction.findMany({
                where: bankWhere,
                orderBy: { date: 'desc' },
                skip,
                take,
                include: { bankAccount: { select: { accountName: true, bankName: true } } }
            });

            // Map bank transactions to vendor payment format
            payments = bankWithdrawals.map(txn => ({
                id: txn.id,
                paymentDate: txn.date,
                amount: txn.amount,
                method: 'Bank Transfer',
                status: txn.isReconciled ? 'Reconciled' : 'Pending',
                vendorName: txn.description || 'Bank Withdrawal',
                vendor: null,
                purchaseOrder: null,
                reference: txn.reference,
                bankAccount: txn.bankAccount
            }));

            total = await prisma.bankTransaction.count({ where: bankWhere });
        }

        res.json({
            success: true,
            payments,
            pagination: { page: parseInt(page), limit: take, total, pages: Math.ceil(total / take) }
        });
    } catch (err) {
        logger.error("getVendorPaymentReport error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch vendor payments" });
    }
};

// ============================================
// GET RECONCILIATION REPORT
// ============================================
export const getReconciliationReport = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const { startDate, endDate, bankAccountId, isReconciled, page = 1, limit = 20 } = req.query;

        const where = { companyId };
        if (startDate || endDate) {
            where.date = {};
            if (startDate) where.date.gte = new Date(startDate);
            if (endDate) where.date.lte = new Date(endDate);
        }
        if (bankAccountId) where.bankAccountId = bankAccountId;
        if (isReconciled !== undefined) where.isReconciled = isReconciled === 'true';

        const skip = (parseInt(page) - 1) * parseInt(limit);
        const take = parseInt(limit);

        const [transactions, total, stats] = await Promise.all([
            prisma.bankTransaction.findMany({
                where,
                orderBy: { date: 'desc' },
                skip,
                take,
                include: { bankAccount: { select: { accountName: true, bankName: true } } }
            }),
            prisma.bankTransaction.count({ where }),
            prisma.bankTransaction.aggregate({
                where,
                _sum: { amount: true },
                _count: { id: true }
            })
        ]);

        res.json({
            success: true,
            transactions,
            stats: {
                totalAmount: stats._sum.amount || 0,
                count: stats._count.id || 0
            },
            pagination: { page: parseInt(page), limit: take, total, pages: Math.ceil(total / take) }
        });
    } catch (err) {
        logger.error("getReconciliationReport error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch reconciliation report" });
    }
};

// ============================================
// GET CASH FLOW REPORT
// ============================================
export const getCashFlowReport = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const { startDate, endDate, period = 'daily', bankAccountId } = req.query;

        const where = { companyId };
        if (startDate || endDate) {
            where.date = {};
            if (startDate) where.date.gte = new Date(startDate);
            if (endDate) where.date.lte = new Date(endDate);
        }
        if (bankAccountId) where.bankAccountId = bankAccountId;

        const transactions = await prisma.bankTransaction.findMany({
            where,
            orderBy: { date: 'asc' },
            select: { date: true, amount: true, type: true }
        });

        // Group by period
        const grouped = {};
        transactions.forEach(t => {
            const date = new Date(t.date);
            let key;
            if (period === 'monthly') {
                key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
            } else if (period === 'weekly') {
                const weekStart = new Date(date);
                weekStart.setDate(date.getDate() - date.getDay());
                key = weekStart.toISOString().split('T')[0];
            } else {
                key = date.toISOString().split('T')[0];
            }

            if (!grouped[key]) grouped[key] = { period: key, inflows: 0, outflows: 0, runningTotal: 0 };

            if (t.type === 'Deposit' || t.type === 'Credit') {
                grouped[key].inflows += Number(t.amount) || 0;
            } else {
                grouped[key].outflows += Number(t.amount) || 0;
            }
        });

        // Calculate running total
        const cashFlow = Object.values(grouped).sort((a, b) => a.period.localeCompare(b.period));
        let runningTotal = 0;
        cashFlow.forEach(cf => {
            runningTotal += cf.inflows - cf.outflows;
            cf.runningTotal = runningTotal;
        });

        const totalInflows = cashFlow.reduce((sum, cf) => sum + cf.inflows, 0);
        const totalOutflows = cashFlow.reduce((sum, cf) => sum + cf.outflows, 0);

        res.json({
            success: true,
            cashFlow,
            totals: {
                totalInflows,
                totalOutflows,
                netCashFlow: totalInflows - totalOutflows
            }
        });
    } catch (err) {
        logger.error("getCashFlowReport error:", err);
        res.status(500).json({ success: false, message: "Failed to fetch cash flow report" });
    }
};

// ============================================
// EXPORT PAYMENT REPORT
// ============================================
export const exportPaymentReport = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const { type, format = 'csv', startDate, endDate } = req.query;

        const dateFilter = {};
        if (startDate) dateFilter.gte = new Date(startDate);
        if (endDate) dateFilter.lte = new Date(endDate);

        let data = [];
        let headers = [];

        if (type === 'customer-payments') {
            const payments = await prisma.payment.findMany({
                where: {
                    companyId,
                    ...(Object.keys(dateFilter).length > 0 ? { initiatedAt: dateFilter } : {})
                },
                include: {
                    customer: { select: { name: true } },
                    invoice: { select: { invoiceNumber: true } }
                },
                orderBy: { initiatedAt: 'desc' }
            });
            headers = ['Date', 'Customer', 'Invoice', 'Amount', 'Method', 'Status'];
            data = payments.map(p => [
                new Date(p.initiatedAt).toLocaleDateString(),
                p.customer?.name || 'N/A',
                p.invoice?.invoiceNumber || 'N/A',
                p.amount,
                p.method || p.gateway || '-',
                p.status
            ]);
        } else if (type === 'vendor-payments') {
            const payments = await prisma.vendorPayment.findMany({
                where: {
                    companyId,
                    ...(Object.keys(dateFilter).length > 0 ? { paymentDate: dateFilter } : {})
                },
                include: {
                    vendor: { select: { name: true } },
                    purchaseOrder: { select: { poNumber: true } }
                },
                orderBy: { paymentDate: 'desc' }
            });
            headers = ['Date', 'Vendor', 'PO Number', 'Amount', 'Method', 'Status'];
            data = payments.map(p => [
                new Date(p.paymentDate).toLocaleDateString(),
                p.vendor?.name || p.vendorName || 'N/A',
                p.purchaseOrder?.poNumber || 'N/A',
                p.amount,
                p.method || '-',
                p.status
            ]);
        } else if (type === 'cash-flow') {
            const transactions = await prisma.bankTransaction.findMany({
                where: {
                    companyId,
                    ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {})
                },
                orderBy: { date: 'desc' }
            });
            headers = ['Date', 'Description', 'Type', 'Amount', 'Reconciled'];
            data = transactions.map(t => [
                new Date(t.date).toLocaleDateString(),
                t.description || '-',
                t.type,
                t.amount,
                t.isReconciled ? 'Yes' : 'No'
            ]);
        } else {
            return res.status(400).json({ success: false, message: "Invalid report type" });
        }

        // Generate CSV
        const csvContent = [headers.join(','), ...data.map(row => row.join(','))].join('\n');

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', `attachment; filename=${type}-report.csv`);
        res.send(csvContent);
    } catch (err) {
        logger.error("exportPaymentReport error:", err);
        res.status(500).json({ success: false, message: "Failed to export report" });
    }
};
