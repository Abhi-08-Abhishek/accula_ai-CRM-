// controllers/dashboard/dashboardController.js
import prisma from "../../utils/prisma.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";
import { getUnifiedLLMService } from "../../services/chatbot/UnifiedLLMService.js";

// GET DASHBOARD SUMMARY - All key financial metrics in one API
export const getDashboardSummary = async (req, res) => {
    try {
        const companyId = req.context?.companyId || req.auth?.companyId;
        if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

        const { from, to } = req.query;
        const now = new Date();
        const endDate = to ? new Date(to) : now;
        const startDate = from ? new Date(from) : new Date(endDate.getFullYear(), endDate.getMonth(), 1);

        // Parallel queries for performance
        const [
            reportingMetrics,
            estimates,
            purchaseOrders,
            creditNotes,
            recentInvoices,
            customerPayments,
            vendorPayments,
            totalCustomersCount
        ] = await Promise.all([
            ReportingEngine.getDashboardMetrics(companyId, { from: startDate, to: endDate }),
            prisma.estimate.count({ where: { companyId } }),
            prisma.purchaseOrder.aggregate({
                where: { companyId },
                _count: { id: true },
                _sum: { totalAmount: true }
            }),
            prisma.creditNote.findMany({
                where: { companyId },
                select: { totalAmount: true, balanceAmount: true, status: true }
            }),
            prisma.invoice.findMany({
                where: { companyId },
                take: 5,
                orderBy: { createdAt: "desc" },
                include: { customer: { select: { name: true } } }
            }),
            prisma.payment.findMany({
                where: { companyId, status: 'Success', completedAt: { gte: startDate, lte: endDate } },
                select: { amount: true }
            }),
            prisma.vendorPayment.findMany({
                where: { companyId, status: 'Success', paymentDate: { gte: startDate, lte: endDate } },
                select: { amount: true }
            }),
            prisma.customer.count({ where: { companyId } })
        ]);

        const creditNotesBalance = creditNotes.reduce((sum, c) => sum + (c.balanceAmount || 0), 0);
        const paymentIncome = customerPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

        res.json({
            success: true,
            data: {
                ...reportingMetrics,
                receivables: reportingMetrics.receivables,
                payables: reportingMetrics.payables,
                totalRevenue: reportingMetrics.profitLoss.income,
                totalExpenses: reportingMetrics.profitLoss.expenses,
                revenueTrend: reportingMetrics.trends.revenue,
                expenseTrend: reportingMetrics.trends.expenses,
                profitTrend: reportingMetrics.trends.profit,
                outstandingTrend: reportingMetrics.trends.outstanding,
                liquidity: reportingMetrics.liquidity,
                invoicing: reportingMetrics.invoicing,
                // Legacy compatibility fields
                overdueReceivables: reportingMetrics.receivables.overdue,
                overduePayables: reportingMetrics.payables.overdue,
                totalReceivables: reportingMetrics.receivables.total,
                totalPayables: reportingMetrics.payables.total,
                invoiceStatus: reportingMetrics.invoiceStatus,
                topVendors: reportingMetrics.topVendors,
                topCustomers: reportingMetrics.topCustomers,
                creditNotesBalance,
                counts: {
                    estimates,
                    purchaseOrders: purchaseOrders._count?.id || 0,
                    creditNotes: creditNotes.length,
                    invoices: reportingMetrics.counts.invoices
                },
                totalCollections: paymentIncome,
                totalCustomersCount,
                purchaseOrdersValue: purchaseOrders._sum?.totalAmount || 0,
                recentInvoices: recentInvoices.map(inv => ({
                    id: inv.id,
                    invoiceNumber: inv.invoiceNumber,
                    customer: inv.customer?.name,
                    total: inv.totalAmount,
                    status: inv.status,
                    dueDate: inv.dueDate
                }))
            }
        });
    } catch (err) {
        console.error("❌ getDashboardSummary error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET UPCOMING DUES - Next 14 days
export const getUpcomingDues = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

        const dues = await ReportingEngine.getUpcomingDues(companyId);

        res.json({
            success: true,
            data: dues
        });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET CASH FLOW SUMMARY - 6 month breakdown with actual cash movements
export const getCashFlowSummary = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

        const cashFlow = await ReportingEngine.getCashFlowSummary(companyId);

        res.json({
            success: true,
            data: cashFlow
        });
    } catch (err) {
        console.error("❌ getCashFlowSummary error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};
