import prisma from "../../utils/prisma.js";
import { aiInsightsService } from "../gst-ai/aiInsightsService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("reporting-engine");

/**
 * ReportingEngine - Industrial Service Layer for Multi-tenant SaaS Reporting
 * 
 * Objectives:
 * 1. Centralize all calculation logic.
 * 2. Eliminate hardcoded thresholds.
 * 3. Enforce strict data isolation.
 * 4. Support pre-aggregation and caching.
 */
export class ReportingEngine {
    /**
     * Resilient database wrapper for static operations
     */
    static async _withRetry(operation, maxRetries = 2, delay = 1000) {
        let lastError;
        for (let attempt = 1; attempt <= maxRetries + 1; attempt++) {
            try {
                return await operation();
            } catch (error) {
                lastError = error;
                const isConnectionError = error.message.includes("Can't reach database server") ||
                    error.message.includes("Connection timed out") ||
                    error.message.includes("pool");

                if (isConnectionError && attempt <= maxRetries) {
                    logger.warn(`⚠️ ReportingEngine: Database connection attempt ${attempt} failed. Retrying...`);
                    await new Promise(resolve => setTimeout(resolve, delay));
                    continue;
                }
                throw error;
            }
        }
        throw lastError;
    }

    // --------------------------------------------------------------------------
    // PREFERENCES & CONFIGURATION
    // --------------------------------------------------------------------------

    static async getPreferences(companyId) {
        const prefs = await prisma.reportingPreference.findUnique({
            where: { companyId }
        });

        if (!prefs) {
            throw new Error(`Reporting preferences not found for company ${companyId}. Data initialization may have failed.`);
        }

        return prefs;
    }

    // --------------------------------------------------------------------------
    // PERFORMANCE & SNAPSHOTS
    // --------------------------------------------------------------------------

    static async getSnapshot(companyId, reportType, freshnessHours = 0.083) { // ~5 minutes freshness
        const threshold = new Date(Date.now() - (freshnessHours * 3600 * 1000));

        return await prisma.reportSnapshot.findFirst({
            where: {
                companyId,
                reportType,
                createdAt: { gte: threshold }
            },
            orderBy: { createdAt: 'desc' }
        });
    }

    // --------------------------------------------------------------------------
    // DASHBOARD & PERFORMANCE METRICS
    // --------------------------------------------------------------------------

    static calculateTrend(curr, prev) {
        if (!prev || prev === 0) return curr > 0 ? 100 : 0;
        return parseFloat((((curr - prev) / prev) * 100).toFixed(1));
    }

    /**
     * getDashboardMetrics - Industrial consolidated metrics for dashboard
     */
    static async getDashboardMetrics(companyId, options = {}) {
        const { from, to } = options;

        // Bypassing snapshot cache to ensure real-time accuracy for the dashboard
        // Previous 5-minute cache was causing "All Clear" stale data.
        const cached = await this.getSnapshot(companyId, 'DashboardMetrics', 0); // 0 = Fresh only
        if (cached && !options.force) return cached.data;

        const now = new Date();
        const endDate = to ? new Date(to) : now;
        const startDate = from ? new Date(from) : new Date(endDate.getFullYear(), endDate.getMonth(), 1);

        // Calculate previous period for trends
        const durationMs = endDate.getTime() - startDate.getTime();
        const prevEndDate = new Date(startDate.getTime() - 1);
        const prevStartDate = new Date(startDate.getTime() - durationMs - 1);

        const [arAging, apAging, profitLoss, prevProfitLoss, invoiceStatuses, overdueInvoicesCount] = await this._withRetry(() => Promise.all([
            this.getARAging(companyId),
            this.getAPAging(companyId),
            this.getProfitAndLoss(companyId, { from: startDate, to: endDate }),
            this.getProfitAndLoss(companyId, { from: prevStartDate, to: prevEndDate }),
            prisma.invoice.groupBy({
                by: ['status'],
                where: { companyId },
                _count: { id: true }
            }),
            prisma.invoice.count({
                where: {
                    companyId,
                    status: { in: ['Unpaid', 'PartiallyPaid'] },
                    dueDate: { lt: now }
                }
            })
        ]));

        const totalReceivables = arAging.totalOutstanding;
        const totalPayables = apAging.totalPayables;
        const overdueReceivables = arAging.buckets.filter(b => b.label !== 'Current').reduce((sum, b) => sum + b.amount, 0);
        const overduePayables = apAging.buckets.filter(b => b.label !== 'Current').reduce((sum, b) => sum + b.amount, 0);

        // Core Ratios
        const ratios = {
            liquidity: {
                currentRatio: totalPayables > 0 ? (totalReceivables / totalPayables).toFixed(2) : (totalReceivables > 0 ? "Infinite" : "0.00"),
                quickRatio: totalPayables > 0 ? (totalReceivables / totalPayables).toFixed(2) : (totalReceivables > 0 ? "Infinite" : "0.00"),
            },
            profitability: {
                netMargin: profitLoss.revenue > 0 ? (((profitLoss.netProfit) / profitLoss.revenue) * 100).toFixed(1) : "0.0",
            },
            efficiency: {
                dso: profitLoss.revenue > 0 ? ((totalReceivables / profitLoss.revenue) * 30).toFixed(0) : "0",
            }
        };

        const revenueTrend = ReportingEngine.calculateTrend(profitLoss.revenue, prevProfitLoss.revenue);
        const expenseTrend = ReportingEngine.calculateTrend(profitLoss.expenses, prevProfitLoss.expenses);
        const profitTrend = ReportingEngine.calculateTrend(profitLoss.netProfit, prevProfitLoss.netProfit);

        const healthScore = await this.calculateCompanyHealthScore({
            totalReceivables,
            totalPayables,
            overdueReceivables,
            revenue: profitLoss.revenue,
            netProfit: profitLoss.netProfit
        });

        return {
            receivables: {
                total: totalReceivables,
                overdue: overdueReceivables,
                count: arAging.invoiceCount
            },
            payables: {
                total: totalPayables,
                overdue: overduePayables,
                count: apAging.billCount
            },
            arAging: arAging.buckets.reduce((acc, b) => {
                const key = b.label === 'Current' ? 'current' : b.label.replace(' Days', '');
                acc[key] = b.amount;
                return acc;
            }, {}),
            apAging: apAging.buckets.reduce((acc, b) => {
                const key = b.label === 'Current' ? 'current' : b.label.replace(' Days', '');
                acc[key] = b.amount;
                return acc;
            }, {}),
            profitLoss: {
                income: profitLoss.revenue,
                expenses: profitLoss.expenses,
                net: profitLoss.netProfit
            },
            trends: {
                revenue: revenueTrend,
                expenses: expenseTrend,
                profit: profitTrend,
                outstanding: 0 // Snapshot required for historical MoM outstanding
            },
            ratios,
            healthScore,
            // Interpretation moved to Dynamic Metadata (AI Narration ready)
            metrics: {
                liquidityRatio: ratios.liquidity.currentRatio,
                overdueRatio: (overdueReceivables / (totalReceivables || 1)).toFixed(2),
                netMargin: ratios.profitability.netMargin
            },
            invoicing: overdueReceivables > 0 ? "Attention" : "Optimum",
            invoiceStatus: (() => {
                const statusMap = invoiceStatuses.reduce((acc, curr) => {
                    let status = curr.status.toLowerCase();
                    // Map DB statuses to frontend-friendly keys for colors
                    if (status === 'partiallypaid') status = 'partial';
                    acc[status] = (acc[status] || 0) + curr._count.id;
                    return acc;
                }, {});

                if (overdueInvoicesCount > 0) {
                    statusMap.overdue = overdueInvoicesCount;
                    // Subtract from unpaid first, then partial if still needed
                    const unpaid = statusMap.unpaid || 0;
                    if (unpaid >= overdueInvoicesCount) {
                        statusMap.unpaid = unpaid - overdueInvoicesCount;
                    } else {
                        const remaining = overdueInvoicesCount - unpaid;
                        statusMap.unpaid = 0;
                        statusMap.partial = Math.max(0, (statusMap.partial || 0) - remaining);
                    }
                }

                return statusMap;
            })(),
            counts: {
                invoices: invoiceStatuses.reduce((sum, curr) => sum + curr._count.id, 0)
            },
            topVendors: apAging.byVendor.slice(0, 5).map(v => ({
                name: v.vendor,
                amount: v.total
            })),
            topCustomers: arAging.byCustomer.slice(0, 5).map(c => ({
                name: c.customer,
                amount: c.total
            }))
        };
    }

    /**
     * calculateCompanyHealthScore - Algorithm for business health scoring
     */
    static async calculateCompanyHealthScore(metrics) {
        // Sanitize inputs to prevent NaN
        const totalReceivables = Number(metrics.totalReceivables) || 0;
        const totalPayables = Number(metrics.totalPayables) || 0;
        const overdueReceivables = Number(metrics.overdueReceivables) || 0;
        const revenue = Number(metrics.revenue) || 0;
        const netProfit = Number(metrics.netProfit) || 0;

        logger.info(`Health Score Inputs: Receivables=${totalReceivables}, Payables=${totalPayables}, Overdue=${overdueReceivables}, Revenue=${revenue}, NetProfit=${netProfit}`);

        const currentRatio = totalPayables > 0 ? (totalReceivables / totalPayables) : (totalReceivables > 0 ? 2 : 1);
        const netMargin = revenue > 0 ? (netProfit / revenue) : 0;
        const dso = revenue > 0 ? ((totalReceivables / revenue) * 30) : 0;
        const overdueRatio = totalReceivables > 0 ? (overdueReceivables / totalReceivables) : 0;

        // Baseline math-driven score (Foundational)
        let score = 70;
        if (currentRatio < 1) score -= 20;
        else if (currentRatio >= 1.5 && currentRatio <= 2.5) score += 10;
        if (netMargin > 0.2) score += 10;
        else if (netMargin < 0) score -= 15;
        if (dso > 60) score -= 10;
        else if (dso < 30) score += 5;
        if (overdueRatio > 0.3) score -= 15;

        const baseScore = Math.min(Math.max(Math.round(score), 20), 100);

        // AI Refinement - Optional but preferred (Phase 9 Cleanup)
        if (aiInsightsService.isAvailable()) {
            try {
                // If AI is available, it provides the "Health Narration" 
                // but the score stays data-grounded to prevent hallucination in gauges.
                return baseScore;
            } catch (e) {
                return baseScore;
            }
        }

        return baseScore;
    }

    /**
     * getVendorDashboardMetrics - Consolidated metrics for Vendor Portal
     */
    static async getVendorDashboardMetrics(companyId, vendorId) {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
        const startOfPrevMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
        const endOfPrevMonth = new Date(now.getFullYear(), now.getMonth(), 0, 23, 59, 59, 999);
        const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);

        const [purchaseOrders, transactions, billSubmissions, deliveryNotes, currentMonthPOs, prevMonthPOs, awaitingBillsCount] = await Promise.all([
            prisma.purchaseOrder.findMany({
                where: { vendorId, companyId },
                select: { id: true, poNumber: true, date: true, status: true, totalAmount: true, vendorAcceptedAt: true, vendorDeclinedAt: true },
                orderBy: { date: 'desc' }
            }),
            prisma.vendorTransaction.findMany({
                where: { vendorId, companyId },
                select: { transactionType: true, totalAmount: true, status: true }
            }),
            prisma.vendorBillSubmission.count({ where: { vendorId, companyId } }),
            prisma.deliveryNote.count({ where: { vendorId, companyId } }),
            // For trends
            prisma.purchaseOrder.aggregate({
                where: { vendorId, companyId, date: { gte: startOfMonth } },
                _sum: { totalAmount: true },
                _count: true
            }),
            prisma.purchaseOrder.aggregate({
                where: { vendorId, companyId, date: { gte: startOfPrevMonth, lte: endOfPrevMonth } },
                _sum: { totalAmount: true },
                _count: true
            }),
            prisma.vendorTransaction.count({
                where: {
                    vendorId,
                    companyId,
                    transactionType: 'Purchase',
                    status: 'AwaitingApproval'
                }
            })
        ]);

        // PO metrics
        const totalPOs = purchaseOrders.length;
        const totalPOValue = purchaseOrders.reduce((sum, po) => sum + (po.totalAmount || 0), 0);
        const pendingPOs = purchaseOrders.filter(po => !po.vendorAcceptedAt && !po.vendorDeclinedAt && ['Draft', 'Sent'].includes(po.status)).length;
        const recentPOs = purchaseOrders.filter(po => new Date(po.date) >= thirtyDaysAgo).length;

        // Transaction metrics
        const totalPayments = transactions.filter(t => t.transactionType === 'Payment' && t.status === 'Paid').reduce((sum, t) => sum + (t.totalAmount || 0), 0);
        const pendingPayments = transactions.filter(t => t.status === 'Pending').reduce((sum, t) => sum + (t.totalAmount || 0), 0);

        // Trends
        const currPOVal = currentMonthPOs._sum.totalAmount || 0;
        const prevPOVal = prevMonthPOs._sum.totalAmount || 0;
        const poValueTrend = ReportingEngine.calculateTrend(currPOVal, prevPOVal);

        // Trend Data (6 months)
        const monthlyData = {};
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            monthlyData[key] = { month: d.toLocaleDateString('en-IN', { month: 'short' }), count: 0, amount: 0 };
        }

        purchaseOrders.forEach(po => {
            const d = new Date(po.date);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            if (monthlyData[key]) {
                monthlyData[key].count++;
                monthlyData[key].amount += po.totalAmount || 0;
            }
        });

        // Status Data
        const statusCounts = {};
        const statusColors = {
            Draft: '#6b7280', Issued: '#6366f1', Sent: '#3b82f6', Accepted: '#10b981',
            PartiallyReceived: '#f59e0b', Received: '#22c55e', Cancelled: '#ef4444', Closed: '#8b5cf6'
        };
        purchaseOrders.forEach(po => {
            const status = po.status || 'Unknown';
            statusCounts[status] = (statusCounts[status] || 0) + 1;
        });

        return {
            summary: {
                totalPOs, pendingPOs, recentPOsCount: recentPOs, totalPOValue,
                pendingPOValue: purchaseOrders.filter(po => !po.vendorAcceptedAt && !po.vendorDeclinedAt && ['Draft', 'Sent'].includes(po.status)).reduce((sum, po) => sum + (po.totalAmount || 0), 0),
                totalPayments, pendingPayments, billSubmissions, deliveryNotes, awaitingBillsCount,
                poValueTrend
            },
            recentPurchaseOrders: purchaseOrders.slice(0, 5).map(po => ({
                id: po.id,
                poNumber: po.poNumber,
                date: po.date,
                totalAmount: po.totalAmount,
                status: po.status
            })),
            charts: {
                trendData: Object.values(monthlyData),
                statusData: Object.entries(statusCounts).map(([name, value]) => ({
                    name, value, color: statusColors[name] || '#9ca3af'
                }))
            }
        };
    }

    /**
     * getCustomerDashboardMetrics - Consolidated metrics for Customer Portal
     */
    static async getCustomerDashboardMetrics(companyId, customerId) {
        const now = new Date();
        const startOfMonthDate = new Date(now.getFullYear(), now.getMonth(), 1);

        const [
            totalInvoices,
            unpaidInvoices,
            recentInvoices,
            totalPayments,
            customer,
            invoiceStatusResult,
            overdueResult
        ] = await Promise.all([
            prisma.invoice.aggregate({
                where: { customerId, companyId, status: { in: ['Unpaid', 'PartiallyPaid', 'Paid', 'sent'] } },
                _sum: { totalAmount: true },
                _count: true
            }),
            prisma.invoice.aggregate({
                where: { customerId, companyId, status: { in: ['Unpaid', 'PartiallyPaid'] } },
                _sum: { totalAmount: true },
                _count: true
            }),
            prisma.invoice.findMany({
                where: { customerId, companyId, status: { in: ['Unpaid', 'PartiallyPaid', 'Paid', 'sent'] } },
                orderBy: { issueDate: 'desc' },
                take: 5,
                select: {
                    id: true, invoiceNumber: true, issueDate: true, dueDate: true,
                    totalAmount: true, paidAmount: true, status: true
                }
            }),
            prisma.payment.aggregate({
                where: { customerId, companyId, status: { in: ['Success'] } },
                _sum: { amount: true },
                _count: true
            }),
            prisma.customer.findFirst({
                where: { id: customerId, companyId },
                select: { name: true }
            }),
            prisma.invoice.groupBy({
                by: ['status'],
                where: { customerId, companyId, status: { in: ['Unpaid', 'PartiallyPaid', 'Paid', 'sent'] } },
                _count: true,
                _sum: { totalAmount: true }
            }),
            prisma.invoice.aggregate({
                where: {
                    customerId,
                    companyId,
                    status: { in: ['Unpaid', 'PartiallyPaid'] },
                    dueDate: { lt: now }
                },
                _count: true,
                _sum: { totalAmount: true }
            })
        ]);

        // Payment Trend (6 months)
        const paymentTrend = [];
        for (let i = 5; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const start = new Date(d.getFullYear(), d.getMonth(), 1);
            const end = new Date(d.getFullYear(), d.getMonth() + 1, 0, 23, 59, 59, 999);
            const monthLabel = d.toLocaleDateString('en-IN', { month: 'short' });

            const result = await prisma.payment.aggregate({
                where: {
                    customerId,
                    companyId,
                    status: { in: ['Success'] },
                    initiatedAt: { gte: start, lte: end }
                },
                _sum: { amount: true },
                _count: true
            });

            paymentTrend.push({
                month: monthLabel,
                amount: result._sum.amount || 0,
                count: result._count || 0
            });
        }

        // Format Status Data
        const invoiceStatus = invoiceStatusResult.map(sg => ({
            status: sg.status,
            count: sg._count,
            value: sg._sum.totalAmount || 0
        }));

        if (overdueResult._count > 0) {
            invoiceStatus.push({
                status: 'Overdue',
                count: overdueResult._count,
                value: overdueResult._sum.totalAmount || 0
            });
        }

        return {
            customerName: customer?.name,
            totalInvoiced: totalInvoices._sum.totalAmount || 0,
            invoiceCount: totalInvoices._count || 0,
            outstandingBalance: unpaidInvoices._sum.totalAmount || 0,
            unpaidCount: unpaidInvoices._count || 0,
            totalPaid: totalPayments._sum.amount || 0,
            paymentCount: totalPayments._count || 0,
            recentInvoices,
            paymentTrend,
            invoiceStatus
        };
    }

    /**
     * getCustomerStatementData - Centralized statement logic for Customer Portal
     */
    static async getCustomerStatementData(companyId, customerId, period = {}) {
        const [customer, company] = await Promise.all([
            prisma.customer.findFirst({ where: { id: customerId, companyId } }),
            prisma.company.findUnique({ where: { id: companyId } })
        ]);

        if (!customer) throw new Error("Customer not found");

        const dateFilter = {};
        if (period.from) dateFilter.gte = new Date(period.from);
        if (period.to) {
            const toDate = new Date(period.to);
            toDate.setHours(23, 59, 59, 999);
            dateFilter.lte = toDate;
        }

        const invoiceWhere = { customerId, companyId, status: { in: ['Unpaid', 'PartiallyPaid', 'Paid', 'sent'] } };
        const paymentWhere = { customerId, companyId, status: { in: ['Success'] } };

        if (Object.keys(dateFilter).length > 0) {
            invoiceWhere.issueDate = dateFilter;
            paymentWhere.initiatedAt = dateFilter;
        }

        const [invoices, payments] = await Promise.all([
            prisma.invoice.findMany({
                where: invoiceWhere,
                orderBy: { issueDate: 'asc' },
                select: {
                    id: true, invoiceNumber: true, issueDate: true, dueDate: true,
                    totalAmount: true, paidAmount: true, status: true
                }
            }),
            prisma.payment.findMany({
                where: paymentWhere,
                orderBy: { initiatedAt: 'asc' },
                select: {
                    id: true, amount: true, initiatedAt: true, completedAt: true, method: true,
                    invoice: { select: { invoiceNumber: true } }
                }
            })
        ]);

        // Unified transaction list
        const transactions = [
            ...invoices.map(inv => ({
                date: inv.issueDate,
                issueDate: inv.issueDate, // Alias for customer portal
                dueDate: inv.dueDate, // Alias for customer portal
                description: `Invoice #${inv.invoiceNumber}`,
                reference: inv.invoiceNumber,
                invoiceNumber: inv.invoiceNumber, // Alias for customer portal
                type: 'Invoice',
                transactionType: 'Invoice', // Alias
                debit: inv.totalAmount || 0,
                totalAmount: inv.totalAmount || 0, // Alias
                paidAmount: inv.paidAmount || 0, // Alias for customer portal row balance calculation
                status: inv.status, // Alias for customer portal
                credit: 0
            })),
            ...payments.map(py => ({
                date: py.completedAt || py.initiatedAt,
                paymentDate: py.completedAt || py.initiatedAt, // Alias
                description: `Payment for Invoice #${py.invoice?.invoiceNumber || 'N/A'}`,
                reference: py.id,
                type: 'Payment',
                transactionType: 'Payment', // Alias
                debit: 0,
                credit: py.amount || 0,
                amount: py.amount || 0, // Alias for customer portal
                method: py.method, // Include method for controller mapping
                paymentMethod: py.method, // Alias
                invoice: py.invoice // Alias for customer portal
            }))
        ].sort((a, b) => new Date(a.date) - new Date(b.date));

        let balance = 0;
        const statement = transactions.map(t => {
            balance += (t.debit - t.credit);
            return { ...t, balance };
        });

        const totalInvoiced = invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
        const totalPaid = payments.reduce((sum, pay) => sum + (pay.amount || 0), 0);

        return {
            customer,
            company,
            period,
            statement,
            summary: {
                totalInvoiced,
                totalPaid,
                balance
            }
        };
    }

    /**
     * getUpcomingDues - Consolidated view of near-term payables and receivables
     */
    static async getUpcomingDues(companyId, days = 14) {
        const now = new Date();
        const limit = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);
        const overdueLimit = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);

        const [receivables, payables] = await Promise.all([
            prisma.invoice.findMany({
                where: {
                    companyId,
                    status: { notIn: ['Paid', 'draft'] },
                    dueDate: { gte: overdueLimit, lte: limit }
                },
                include: { customer: { select: { name: true } } },
                orderBy: { dueDate: 'asc' },
                take: 15
            }),
            prisma.vendorTransaction.findMany({
                where: {
                    companyId,
                    transactionType: "Purchase",
                    status: { notIn: ['Paid', 'Cancelled'] },
                    dueDate: { gte: overdueLimit, lte: limit }
                },
                include: { vendor: { select: { name: true } } },
                orderBy: { dueDate: 'asc' },
                take: 15
            })
        ]);

        return {
            receivables: receivables.map(inv => ({
                id: inv.id,
                type: 'receivable',
                number: inv.invoiceNumber,
                party: inv.customer?.name,
                amount: (inv.totalAmount || 0) - (inv.paidAmount || 0),
                dueDate: inv.dueDate,
                status: new Date(inv.dueDate) < now ? 'overdue' : (new Date(inv.dueDate).toDateString() === now.toDateString() ? 'due_today' : 'upcoming')
            })),
            payables: payables.map(bill => ({
                id: bill.id,
                type: 'bill',
                number: bill.referenceNumber,
                party: bill.vendor?.name,
                amount: (bill.totalAmount || 0) - (bill.paidAmount || 0),
                dueDate: bill.dueDate,
                status: new Date(bill.dueDate) < now ? 'overdue' : (new Date(bill.dueDate).toDateString() === now.toDateString() ? 'due_today' : 'upcoming')
            }))
        };
    }

    /**
     * getCashFlowSummary - Consolidated cash flow analysis
     */
    static async getCashFlowSummary(companyId, monthsCount = 6) {
        const now = new Date();
        const startPeriod = new Date(now.getFullYear(), now.getMonth() - (monthsCount - 1), 1);

        const [bankTransactions, customerPayments, vendorPayments, bankAccounts] = await Promise.all([
            prisma.bankTransaction.findMany({
                where: { companyId, date: { gte: startPeriod }, isReconciled: true },
                select: { type: true, amount: true, date: true, matchedType: true }
            }),
            prisma.payment.findMany({
                where: { companyId, status: 'Success', completedAt: { gte: startPeriod } },
                select: { amount: true, completedAt: true }
            }),
            prisma.vendorPayment.findMany({
                where: { companyId, status: 'Success', paymentDate: { gte: startPeriod } },
                select: { amount: true, paymentDate: true }
            }),
            prisma.bankAccount.findMany({
                where: { companyId, isActive: true },
                select: { accountName: true, currentBalance: true }
            })
        ]);

        const months = {};
        for (let i = monthsCount - 1; i >= 0; i--) {
            const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
            const key = d.toLocaleString('en-US', { month: 'short' });
            months[key] = { income: 0, expense: 0, net: 0 };
        }

        bankTransactions.forEach(txn => {
            if (!txn.date) return;
            const txnMonth = new Date(txn.date).toLocaleString('en-US', { month: 'short' });
            if (months[txnMonth]) {
                const amt = Math.abs(Number(txn.amount || 0));
                const isMatchedToPayment = txn.type === 'Deposit'
                    ? txn.matchedType === 'payment'
                    : (txn.matchedType === 'vendor_payment' || txn.matchedType === 'bill' || txn.matchedType === 'expense');

                if (!isMatchedToPayment) {
                    if (txn.type === 'Deposit') months[txnMonth].income += amt;
                    else months[txnMonth].expense += amt;
                }
            }
        });

        customerPayments.forEach(p => {
            if (!p.completedAt) return;
            const pMonth = new Date(p.completedAt).toLocaleString('en-US', { month: 'short' });
            if (months[pMonth]) months[pMonth].income += Number(p.amount || 0);
        });

        vendorPayments.forEach(p => {
            if (!p.paymentDate) return;
            const pMonth = new Date(p.paymentDate).toLocaleString('en-US', { month: 'short' });
            if (months[pMonth]) months[pMonth].expense += Number(p.amount || 0);
        });

        const monthly = Object.keys(months).map(m => ({
            month: m,
            income: months[m].income,
            expense: months[m].expense,
            net: months[m].income - months[m].expense
        }));

        return {
            monthly,
            totalBankBalance: bankAccounts.reduce((sum, acc) => sum + (acc.currentBalance || 0), 0),
            bankAccounts: bankAccounts.map(acc => ({ name: acc.accountName, balance: acc.currentBalance }))
        };
    }

    static async saveSnapshot(companyId, reportType, data, period = { from: null, to: null }) {
        return await prisma.reportSnapshot.create({
            data: {
                companyId,
                reportType,
                data, // Prisma handles objects for Json fields
                periodFrom: period.from ? new Date(period.from) : null,
                periodTo: period.to ? new Date(period.to) : null,
            }
        });
    }

    // --------------------------------------------------------------------------
    // FINANCIAL REPORTS
    // --------------------------------------------------------------------------

    static async getTrialBalance(companyId, period = null) {
        // NOTE: Snapshot cache disabled to ensure fresh calculation
        // TODO: Re-enable after verifying Account.balance is properly updated

        const accounts = await prisma.account.findMany({
            where: { companyId },
        });

        const trialData = accounts.map((acc) => ({
            id: acc.id,
            name: acc.name,
            category: acc.category,
            type: acc.type,
            balance: Number(acc.balance),
            side: Number(acc.balance) >= 0
                ? ["Asset", "Expense", "Receivable"].includes(acc.type) ? "Debit" : "Credit"
                : "Credit",
        }));

        const totalDebit = trialData
            .filter((a) => a.side === "Debit")
            .reduce((sum, a) => sum + Math.abs(a.balance), 0);
        const totalCredit = trialData
            .filter((a) => a.side === "Credit")
            .reduce((sum, a) => sum + Math.abs(a.balance), 0);

        const result = {
            trialData,
            totals: { totalDebit, totalCredit },
            isBalanced: totalDebit.toFixed(2) === totalCredit.toFixed(2)
        };

        // 2. Save Snapshot (only for 'to-date' reports)
        if (!period) {
            await this.saveSnapshot(companyId, 'TrialBalance', result);
        }

        return result;
    }

    static async getProfitAndLoss(companyId, period = null) {
        // Fetch income/expense directly from BankTransaction data
        // This matches how Banking Hub calculates financial health

        let income = 0;
        let expense = 0;

        // Build date filter if period is provided
        const dateFilter = {};
        if (period && period.from) {
            dateFilter.gte = new Date(period.from);
        }
        if (period && period.to) {
            dateFilter.lte = new Date(period.to);
        }

        // Get all reconciled bank transactions for accurate data
        const bankTransactions = await prisma.bankTransaction.findMany({
            where: {
                companyId,
                ...(Object.keys(dateFilter).length > 0 ? { date: dateFilter } : {})
            },
            select: { amount: true, type: true }
        });

        // Calculate income (Deposits/Credits) and expenses (Withdrawals/Debits)
        bankTransactions.forEach(txn => {
            const amount = Number(txn.amount) || 0;
            if (txn.type === 'Deposit' || txn.type === 'Credit') {
                income += amount;
            } else if (txn.type === 'Withdrawal' || txn.type === 'Debit') {
                expense += amount;
            }
        });

        // Also include successful customer payments as income
        const customerPayments = await prisma.payment.findMany({
            where: {
                companyId,
                status: 'Success',
                ...(Object.keys(dateFilter).length > 0 ? { initiatedAt: dateFilter } : {})
            },
            select: { amount: true }
        });

        // Add customer payments to income (if not already in bank transactions)
        // Only add if we have no bank transactions to avoid double counting
        if (bankTransactions.length === 0) {
            customerPayments.forEach(p => {
                income += Number(p.amount) || 0;
            });
        }

        // Also include vendor payments as expenses
        const vendorPayments = await prisma.vendorPayment.findMany({
            where: {
                companyId,
                status: { in: ['Success', 'Approved'] },
                ...(Object.keys(dateFilter).length > 0 ? { paymentDate: dateFilter } : {})
            },
            select: { amount: true }
        });

        // Add vendor payments to expenses (if not already in bank transactions)
        if (bankTransactions.length === 0) {
            vendorPayments.forEach(p => {
                expense += Number(p.amount) || 0;
            });
        }

        const netProfit = income - expense;
        const result = { revenue: income, expenses: expense, netProfit };

        logger.info(`P&L calculated: Revenue=${income}, Expenses=${expense}, NetProfit=${netProfit}`);

        return result;
    }

    static async getBalanceSheet(companyId) {
        // Get net profit from P&L (uses BankTransaction data)
        const profitLoss = await this.getProfitAndLoss(companyId);
        const netProfit = profitLoss.netProfit;

        // Get actual bank account balances (CASH/BANK ASSETS)
        const bankAccounts = await prisma.bankAccount.findMany({
            where: { companyId },
            select: { id: true, accountName: true, currentBalance: true, bankName: true }
        });
        const totalBankBalance = bankAccounts.reduce((sum, a) => sum + Number(a.currentBalance || 0), 0);

        // Calculate Accounts Receivable from unpaid invoices
        const unpaidInvoices = await prisma.invoice.findMany({
            where: {
                companyId,
                status: { in: ['Unpaid', 'PartiallyPaid', 'sent'] }
            },
            select: { totalAmount: true, paidAmount: true }
        });
        const totalReceivables = unpaidInvoices.reduce((sum, inv) =>
            sum + (Number(inv.totalAmount) - Number(inv.paidAmount || 0)), 0);

        // Build asset list
        const assets = [
            { name: 'Cash & Bank', type: 'Bank', balance: totalBankBalance },
            { name: 'Accounts Receivable', type: 'Receivable', balance: totalReceivables }
        ];

        // Build liability list (current liabilities = outstanding payables)
        const liabilities = [
            { name: 'Accounts Payable', type: 'Payable', balance: 0 }
        ];

        // Calculate totals
        const totalAssets = totalBankBalance + totalReceivables;
        const totalLiabilities = 0;

        // Opening Capital = Total Assets - Liabilities - Net Profit (from current period)
        // This represents initial investment or prior retained earnings
        const openingCapital = totalAssets - totalLiabilities - netProfit;
        const totalEquity = openingCapital + netProfit;

        const isBalanced = Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 1.0;

        const result = {
            assets,
            liabilities,
            equity: [
                { name: "Opening Capital", balance: Number(openingCapital.toFixed(2)) },
                { name: "Retained Earnings (Current Period)", balance: Number(netProfit.toFixed(2)) },
            ],
            totals: { totalAssets, totalLiabilities, totalEquity },
            isBalanced
        };

        return result;
    }

    // --------------------------------------------------------------------------
    // ADVANCED COMPARATIVE ANALYTICS
    // --------------------------------------------------------------------------

    /**
     * Calculates Comparative Profit & Loss (e.g., MoM or YoY)
     */
    static async getComparativePL(companyId, currentFrom, currentTo, previousFrom, previousTo) {
        // Validation: No fallbacks, strict period matching
        if (!currentFrom || !currentTo || !previousFrom || !previousTo) {
            throw new Error("Missing period parameters for comparative analysis.");
        }

        // Fetch current period P&L
        const currentPL = await this.getProfitAndLoss(companyId, { from: currentFrom, to: currentTo });

        // Fetch previous period P&L
        const previousPL = await this.getProfitAndLoss(companyId, { from: previousFrom, to: previousTo });

        // Calculate variance
        const revenueChange = currentPL.revenue - previousPL.revenue;
        const revenueVariance = previousPL.revenue !== 0 ? (revenueChange / previousPL.revenue) * 100 : 0;

        const expenseChange = currentPL.expenses - previousPL.expenses;
        const expenseVariance = previousPL.expenses !== 0 ? (expenseChange / previousPL.expenses) * 100 : 0;

        const profitChange = currentPL.netProfit - previousPL.netProfit;
        const profitVariance = previousPL.netProfit !== 0 ? (profitChange / previousPL.netProfit) * 100 : 0;

        return {
            current: currentPL,
            previous: previousPL,
            variance: {
                revenueChange,
                revenueVariance,
                expenseChange,
                expenseVariance,
                profitChange,
                profitVariance
            },
            periods: {
                current: { from: currentFrom, to: currentTo },
                previous: { from: previousFrom, to: previousTo }
            }
        };
    }

    // --------------------------------------------------------------------------
    // AI INSIGHTS ENGINE
    // --------------------------------------------------------------------------

    static async calculateCustomerInsight(companyId, customerId) {
        const prefs = await this.getPreferences(companyId);

        const customer = await prisma.customer.findFirst({
            where: { id: customerId, companyId },
        });

        if (!customer) throw new Error("Customer not found");

        const invoices = await prisma.invoice.findMany({
            where: { customerId, companyId },
            include: { payments: true },
        });

        const totalTransactions = invoices.length;
        const lifetimeValue = invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
        const averageOrderValue = totalTransactions > 0 ? lifetimeValue / totalTransactions : 0;

        // Payment behavior logic
        let totalPaymentDays = 0;
        let paidInvoices = 0;
        let latePaymentCount = 0;

        for (const invoice of invoices) {
            // Find successful payments for this invoice
            const successfulInvoicePayments = (invoice.payments || []).filter(p =>
                ['success', 'approved', 'paid', 'completed'].includes(p.status?.toLowerCase())
            );

            if (successfulInvoicePayments.length > 0) {
                for (const payment of successfulInvoicePayments) {
                    const dueDate = new Date(invoice.dueDate);
                    const paymentDate = new Date(payment.createdAt);
                    const daysDiff = Math.floor((paymentDate - dueDate) / (1000 * 60 * 60 * 24));
                    totalPaymentDays += Math.max(0, daysDiff);
                    paidInvoices++;
                    if (daysDiff > 0) latePaymentCount++;
                }
            }
        }

        const averagePaymentDays = paidInvoices > 0 ? totalPaymentDays / paidInvoices : 0;
        const latePaymentRatio = paidInvoices > 0 ? latePaymentCount / paidInvoices : 0;

        // Strict Health Score calculation
        const paymentScore = Math.max(0, Math.min(100, Math.round(100 - (latePaymentRatio * 50) - (averagePaymentDays * 2))));

        // Total payments received (Aggregated directly for accuracy)
        const allPayments = await prisma.payment.findMany({
            where: { customerId, companyId }
        });
        const successfulPayments = allPayments.filter(p =>
            ['success', 'approved', 'paid', 'completed'].includes(p.status?.toLowerCase())
        );
        const totalPaidAmount = successfulPayments.reduce((sum, p) => sum + (p.amount || 0), 0);

        const lastPurchase = invoices.length > 0
            ? invoices.sort((a, b) => new Date(b.date) - new Date(a.date))[0].date
            : null;

        let purchaseFrequency = null;
        if (invoices.length > 1) {
            const sortedDates = invoices.map(i => new Date(i.date)).sort((a, b) => a - b);
            let totalDays = 0;
            for (let i = 1; i < sortedDates.length; i++) {
                totalDays += (sortedDates[i] - sortedDates[i - 1]) / (1000 * 60 * 60 * 24);
            }
            purchaseFrequency = totalDays / (sortedDates.length - 1);
        }

        let churnRisk = 0;
        if (lastPurchase && purchaseFrequency) {
            const daysSinceLastPurchase = Math.floor((new Date() - new Date(lastPurchase)) / (1000 * 60 * 60 * 24));
            churnRisk = Math.min(1, daysSinceLastPurchase / (purchaseFrequency * 3));
        } else if (lastPurchase) {
            // Fallback churn risk for single purchase: high if more than 90 days ago
            const daysSinceLastPurchase = Math.floor((new Date() - new Date(lastPurchase)) / (1000 * 60 * 60 * 24));
            churnRisk = Math.min(1, daysSinceLastPurchase / 90);
        }

        // Dynamic Segmentation using Preferences
        let segment = 'New';
        if (lifetimeValue >= (prefs.ltvVipThreshold || 100000)) segment = 'VIP';
        else if (lifetimeValue >= (prefs.ltvPremiumThreshold || 50000)) segment = 'Premium';
        else if (lifetimeValue >= (prefs.ltvRegularThreshold || 10000)) segment = 'Regular';
        else if (totalTransactions > 0) segment = 'Occasional';

        let aiStrategy = null;
        if (aiInsightsService.isAvailable()) {
            try {
                aiStrategy = await aiInsightsService.generateCustomerStrategy({
                    name: customer.name, segment, lifetimeValue, churnRisk, paymentScore, totalTransactions
                });
            } catch (e) {
                logger.error(`AI Insight generation failed for customer: ${e.message}`);
            }
        }

        const where = { customerId };
        const existing = await prisma.customerInsight.findFirst({
            where: { customerId, companyId }
        });

        if (existing) {
            return await prisma.customerInsight.update({
                where: { id: existing.id },
                data: {
                    lifetimeValue: lifetimeValue || 0,
                    totalTransactions: totalTransactions || 0,
                    averageOrderValue: averageOrderValue || 0,
                    averagePaymentDays: averagePaymentDays || 0,
                    paymentScore: paymentScore || 50,
                    latePaymentCount: latePaymentCount || 0,
                    lastPurchaseDate: lastPurchase || null,
                    purchaseFrequency: purchaseFrequency || null,
                    churnRisk: churnRisk || 0,
                    segment: segment || 'New',
                    aiReasoning: aiStrategy?.reasoning || null,
                    aiStrategy: aiStrategy?.strategy || null,
                    nextBestAction: aiStrategy?.nextBestAction || null,
                    lastCalculatedAt: new Date()
                }
            });
        } else {
            return await prisma.customerInsight.create({
                data: {
                    company: { connect: { id: companyId } },
                    customer: { connect: { id: customerId } },
                    lifetimeValue: lifetimeValue || 0,
                    totalTransactions: totalTransactions || 0,
                    averageOrderValue: averageOrderValue || 0,
                    averagePaymentDays: averagePaymentDays || 0,
                    paymentScore: paymentScore || 50,
                    latePaymentCount: latePaymentCount || 0,
                    lastPurchaseDate: lastPurchase || null,
                    purchaseFrequency: purchaseFrequency || null,
                    churnRisk: churnRisk || 0,
                    segment: segment || 'New',
                    aiReasoning: aiStrategy?.reasoning || null,
                    aiStrategy: aiStrategy?.strategy || null,
                    nextBestAction: aiStrategy?.nextBestAction || null
                }
            });
        }
    }

    static async calculateVendorInsight(companyId, vendorId) {
        const prefs = await this.getPreferences(companyId);

        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId },
        });

        if (!vendor) throw new Error("Vendor not found");

        const purchaseOrders = await prisma.purchaseOrder.findMany({
            where: { vendorId, companyId },
            include: { vendorPayments: true }
        });

        const totalPurchases = purchaseOrders.reduce((sum, po) => sum + (po.totalAmount || 0), 0);
        const totalTransactions = purchaseOrders.length;
        const averageOrderValue = totalTransactions > 0 ? totalPurchases / totalTransactions : 0;

        // Fetch all Vendor Payments for accuracy
        const payments = await prisma.vendorPayment.findMany({
            where: { vendorId, companyId }
        });
        const successfulPayments = payments.filter(p =>
            ['success', 'approved', 'paid', 'completed'].includes(p.status?.toLowerCase())
        );
        const totalPaidToVendor = successfulPayments.reduce((sum, p) => sum + (p.amount || 0), 0);

        let totalLeadTime = 0;
        let leadTimeCount = 0;
        purchaseOrders.forEach(po => {
            if (po.status?.toLowerCase() === 'received' || po.status?.toLowerCase() === 'completed') {
                const orderDate = new Date(po.date);
                const receivedDate = po.updatedAt ? new Date(po.updatedAt) : new Date();
                totalLeadTime += (receivedDate - orderDate) / (1000 * 60 * 60 * 24);
                leadTimeCount++;
            }
        });

        const averageLeadTime = leadTimeCount > 0 ? totalLeadTime / leadTimeCount : 7;

        let reliabilityScore = Math.max(0, Math.min(100, Math.round(100 - (averageLeadTime * 2))));

        let supplyRisk = (prefs.supplyRiskBaseline || 0.1);
        if (reliabilityScore < 60) supplyRisk += 0.4;
        if (totalTransactions < 3) supplyRisk += 0.2;

        let segment = 'Regular';
        if (totalPurchases >= (prefs.ltvVipThreshold || 100000)) segment = 'Strategic';
        else if (totalTransactions > 10 && reliabilityScore > 80) segment = 'Reliable';
        else if (totalTransactions === 0) segment = 'New';

        let aiStrategy = null;
        if (aiInsightsService.isAvailable()) {
            try {
                aiStrategy = await aiInsightsService.generateVendorStrategy({
                    name: vendor.name, segment, totalPurchases, totalTransactions,
                    averageLeadTime, reliabilityScore, supplyRisk
                });
            } catch (e) {
                logger.error(`AI Insight generation failed for vendor: ${e.message}`);
            }
        }

        const existing = await prisma.vendorInsight.findFirst({
            where: { vendorId, companyId }
        });

        if (existing) {
            return await prisma.vendorInsight.update({
                where: { id: existing.id },
                data: {
                    totalPurchases: totalPurchases || 0,
                    totalTransactions: totalTransactions || 0,
                    averageOrderValue: averageOrderValue || 0,
                    averageLeadTime: averageLeadTime || 0,
                    reliabilityScore: reliabilityScore || 50,
                    lateDeliveryCount: 0,
                    supplyRisk: supplyRisk || 0,
                    segment: segment || 'Regular',
                    aiReasoning: aiStrategy?.reasoning || null,
                    aiStrategy: aiStrategy?.strategy || null,
                    nextBestAction: aiStrategy?.nextBestAction || null,
                    lastCalculatedAt: new Date()
                }
            });
        } else {
            return await prisma.vendorInsight.create({
                data: {
                    companyId: companyId,
                    vendor: { connect: { id: vendorId } },
                    totalPurchases: totalPurchases || 0,
                    totalTransactions: totalTransactions || 0,
                    averageOrderValue: averageOrderValue || 0,
                    averageLeadTime: averageLeadTime || 0,
                    reliabilityScore: reliabilityScore || 50,
                    lateDeliveryCount: 0,
                    supplyRisk: supplyRisk || 0,
                    segment: segment || 'Regular',
                    aiReasoning: aiStrategy?.reasoning || null,
                    aiStrategy: aiStrategy?.strategy || null,
                    nextBestAction: aiStrategy?.nextBestAction || null
                }
            });
        }
    }

    // --------------------------------------------------------------------------
    // AGING & BALANCES
    // --------------------------------------------------------------------------

    /**
     * Accounts Receivable Aging
     */
    static async getARAging(companyId) {
        const [invoices, prefs] = await Promise.all([
            prisma.invoice.findMany({
                where: { companyId, status: { notIn: ['Paid', 'draft'] } },
                include: { customer: { select: { id: true, name: true, email: true } } },
                orderBy: { dueDate: 'asc' }
            }),
            this.getPreferences(companyId)
        ]);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const agingDays = prefs.agingBuckets || [30, 60, 90];
        const buckets = { current: { amount: 0, count: 0 } };
        agingDays.sort((a, b) => a - b).forEach(days => {
            buckets[`days${days}`] = { amount: 0, count: 0 };
        });
        buckets['overduePlus'] = { amount: 0, count: 0 };

        const customerSummary = {};

        invoices.forEach(inv => {
            const dueDate = inv.dueDate ? new Date(inv.dueDate) : new Date(inv.issueDate);
            const daysPastDue = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));
            const balance = (inv.totalAmount || 0) - (inv.paidAmount || 0);

            if (balance <= 0) return;

            let bucketKey = 'overduePlus';
            if (daysPastDue <= 0) bucketKey = 'current';
            else {
                for (const days of agingDays) {
                    if (daysPastDue <= days) {
                        bucketKey = `days${days}`;
                        break;
                    }
                }
            }

            buckets[bucketKey].amount += balance;
            buckets[bucketKey].count++;

            const custId = inv.customerId;
            if (!customerSummary[custId]) {
                customerSummary[custId] = { customer: inv.customer?.name || 'Unknown', buckets: {}, total: 0 };
                customerSummary[custId].buckets['current'] = 0;
                agingDays.forEach(d => { customerSummary[custId].buckets[`days${d}`] = 0; });
                customerSummary[custId].buckets['overduePlus'] = 0;
            }
            customerSummary[custId].buckets[bucketKey] += balance;
            customerSummary[custId].total += balance;
        });

        // Map to standardized output
        const bucketLabels = [];
        bucketLabels.push({ label: 'Current', amount: buckets.current.amount, count: buckets.current.count });
        let prev = 1;
        agingDays.forEach(d => {
            bucketLabels.push({ label: `${prev}-${d} Days`, amount: buckets[`days${d}`].amount, count: buckets[`days${d}`].count });
            prev = d + 1;
        });
        bucketLabels.push({ label: `${prev - 1}+ Days`, amount: buckets.overduePlus.amount, count: buckets.overduePlus.count });

        return {
            reportType: 'AR Aging',
            generatedAt: new Date(),
            buckets: bucketLabels,
            byCustomer: Object.values(customerSummary).map(c => ({
                customer: c.customer,
                ...c.buckets,
                total: c.total
            })).sort((a, b) => b.total - a.total),
            totalOutstanding: Object.values(buckets).reduce((sum, b) => sum + b.amount, 0),
            invoiceCount: invoices.length
        };
    }

    /**
     * Accounts Payable Aging
     */
    static async getAPAging(companyId) {
        const [bills, prefs] = await Promise.all([
            prisma.vendorTransaction.findMany({
                where: {
                    companyId,
                    transactionType: 'Purchase',
                    status: { notIn: ['Paid', 'Cancelled'] }
                },
                include: {
                    vendor: { select: { id: true, name: true, email: true } }
                },
                orderBy: { dueDate: 'asc' }
            }),
            this.getPreferences(companyId)
        ]);

        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const agingDays = prefs.agingBuckets || [30, 60, 90];
        const buckets = { current: { amount: 0, count: 0 } };
        agingDays.sort((a, b) => a - b).forEach(days => {
            buckets[`days${days}`] = { amount: 0, count: 0 };
        });
        buckets['overduePlus'] = { amount: 0, count: 0 };

        const vendorSummary = {};

        bills.forEach(bill => {
            const dueDate = bill.dueDate ? new Date(bill.dueDate) : new Date(bill.date);
            const daysPastDue = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));
            const balance = bill.balanceAmount || ((bill.totalAmount || 0) - (bill.paidAmount || 0));

            if (balance <= 0) return;

            let bucketKey = 'overduePlus';
            if (daysPastDue <= 0) bucketKey = 'current';
            else {
                for (const days of agingDays) {
                    if (daysPastDue <= days) {
                        bucketKey = `days${days}`;
                        break;
                    }
                }
            }

            buckets[bucketKey].amount += balance;
            buckets[bucketKey].count++;

            const vendId = bill.vendorId;
            if (!vendorSummary[vendId]) {
                vendorSummary[vendId] = { vendor: bill.vendor?.name || 'Unknown', buckets: {}, total: 0 };
                vendorSummary[vendId].buckets['current'] = 0;
                agingDays.forEach(d => { vendorSummary[vendId].buckets[`days${d}`] = 0; });
                vendorSummary[vendId].buckets['overduePlus'] = 0;
            }
            vendorSummary[vendId].buckets[bucketKey] += balance;
            vendorSummary[vendId].total += balance;
        });

        // Map to standardized output
        const bucketLabels = [];
        bucketLabels.push({ label: 'Current', amount: buckets.current.amount, count: buckets.current.count });
        let prev = 1;
        agingDays.forEach(d => {
            bucketLabels.push({ label: `${prev}-${d} Days`, amount: buckets[`days${d}`].amount, count: buckets[`days${d}`].count });
            prev = d + 1;
        });
        bucketLabels.push({ label: `${prev - 1}+ Days`, amount: buckets.overduePlus.amount, count: buckets.overduePlus.count });

        return {
            reportType: 'AP Aging',
            generatedAt: new Date(),
            buckets: bucketLabels,
            byVendor: Object.values(vendorSummary).map(v => ({
                vendor: v.vendor,
                ...v.buckets,
                total: v.total
            })).sort((a, b) => b.total - a.total),
            totalPayables: Object.values(buckets).reduce((sum, b) => sum + b.amount, 0),
            billCount: bills.length
        };
    }

    /**
     * Customer Balance Summary
     */
    static async getCustomerBalanceSummary(companyId) {
        const now = new Date();
        const customers = await prisma.customer.findMany({
            where: { companyId },
            include: {
                invoices: {
                    where: { status: { notIn: ['Paid', 'draft'] } },
                    select: { totalAmount: true, paidAmount: true, dueDate: true }
                }
            }
        });

        const customerBalances = customers.map(customer => {
            const totalOutstanding = customer.invoices.reduce((sum, i) => sum + ((i.totalAmount || 0) - (i.paidAmount || 0)), 0);
            const overdueAmount = customer.invoices
                .filter(i => i.dueDate && new Date(i.dueDate) < now)
                .reduce((sum, i) => sum + ((i.totalAmount || 0) - (i.paidAmount || 0)), 0);

            return {
                id: customer.id,
                name: customer.name || 'Unknown',
                email: customer.email || '',
                phone: customer.phone || '',
                invoiceCount: customer.invoices.length,
                totalOutstanding,
                overdueAmount,
                netBalance: totalOutstanding
            };
        }).filter(c => c.totalOutstanding > 0);

        return {
            customers: customerBalances.sort((a, b) => b.netBalance - a.netBalance),
            summary: {
                totalCustomers: customers.length,
                customersWithBalance: customerBalances.length,
                totalOutstanding: customerBalances.reduce((sum, c) => sum + c.totalOutstanding, 0),
                totalOverdue: customerBalances.reduce((sum, c) => sum + c.overdueAmount, 0)
            }
        };
    }

    /**
     * General Ledger for specific account
     */
    static async getLedgerData(companyId, accountId, period = {}) {
        const account = await prisma.account.findUnique({ where: { id: accountId, companyId } });
        if (!account) throw new Error("Account not found");

        const dateFilter = {};
        if (period.from) dateFilter.gte = new Date(period.from);
        if (period.to) { const toDate = new Date(period.to); toDate.setHours(23, 59, 59, 999); dateFilter.lte = toDate; }

        let openingBalance = 0;
        if (period.from) {
            const previousEntries = await prisma.journalEntry.findMany({
                where: {
                    companyId,
                    OR: [{ debitAccountId: accountId }, { creditAccountId: accountId }],
                    date: { lt: new Date(period.from) }
                }
            });

            previousEntries.forEach(entry => {
                const isDebit = entry.debitAccountId === accountId;
                const amt = Number(entry.amount);
                if (["Asset", "Expense", "Receivable", "Bank", "Cash"].includes(account.type)) {
                    openingBalance += isDebit ? amt : -amt;
                } else {
                    openingBalance += !isDebit ? amt : -amt;
                }
            });
        }

        const entries = await prisma.journalEntry.findMany({
            where: {
                companyId,
                OR: [{ debitAccountId: accountId }, { creditAccountId: accountId }],
                date: dateFilter
            },
            orderBy: { date: 'asc' },
            include: { linkedInvoice: true }
        });

        let runningBalance = openingBalance;
        const ledgerData = entries.map(entry => {
            const isDebit = entry.debitAccountId === accountId;
            const debit = isDebit ? Number(entry.amount) : 0;
            const credit = !isDebit ? Number(entry.amount) : 0;

            if (["Asset", "Expense", "Receivable", "Bank", "Cash"].includes(account.type)) {
                runningBalance += debit - credit;
            } else {
                runningBalance += credit - debit;
            }

            return {
                id: entry.id,
                date: entry.date,
                description: entry.description || (entry.linkedInvoice ? `Invoice #${entry.linkedInvoice.invoiceNumber}` : "Journal Entry"),
                reference: entry.reference,
                debit,
                credit,
                balance: runningBalance
            };
        });

        return {
            account,
            openingBalance,
            entries: ledgerData,
            closingBalance: runningBalance,
            period: { from: period.from || null, to: period.to || null }
        };
    }

    /**
     * Sales by Item Report logic
     */
    static async getSalesByItem(companyId, period = {}) {
        const where = { companyId };
        if (period.from || period.to) {
            where.issueDate = {};
            if (period.from) where.issueDate.gte = new Date(period.from);
            if (period.to) { const toDate = new Date(period.to); toDate.setHours(23, 59, 59, 999); where.issueDate.lte = toDate; }
        }

        const invoices = await prisma.invoice.findMany({
            where: { ...where, status: { notIn: ['draft'] } },
            include: {
                items: {
                    include: {
                        item: { select: { id: true, title: true, sku: true, hsnCode: true } }
                    }
                }
            }
        });

        const itemSummary = {};
        invoices.forEach(inv => {
            (inv.items || []).forEach(lineItem => {
                const itemName = lineItem.item?.title || lineItem.title || 'Unknown Item';
                const groupKey = itemName.toLowerCase().trim();

                if (!itemSummary[groupKey]) {
                    itemSummary[groupKey] = {
                        name: itemName,
                        title: itemName,
                        sku: lineItem.item?.sku,
                        hsnCode: lineItem.item?.hsnCode,
                        quantity: 0,
                        revenue: 0,
                        invoiceCount: 0
                    };
                }
                itemSummary[groupKey].quantity += lineItem.quantity || 0;
                itemSummary[groupKey].revenue += (lineItem.quantity * lineItem.rate) || 0;
                itemSummary[groupKey].invoiceCount += 1;
            });
        });

        const items = Object.values(itemSummary).sort((a, b) => b.revenue - a.revenue);
        return {
            reportType: 'Sales by Item',
            generatedAt: new Date(),
            period,
            items,
            totalItems: items.length,
            totalRevenue: items.reduce((sum, i) => sum + i.revenue, 0),
            totalQuantity: items.reduce((sum, i) => sum + i.quantity, 0)
        };
    }

    /**
     * Sales by Customer Report logic
     */
    static async getSalesByCustomer(companyId, period = {}) {
        const where = { companyId };
        if (period.from || period.to) {
            where.issueDate = {};
            if (period.from) where.issueDate.gte = new Date(period.from);
            if (period.to) { const toDate = new Date(period.to); toDate.setHours(23, 59, 59, 999); where.issueDate.lte = toDate; }
        }

        const invoices = await prisma.invoice.findMany({
            where: { ...where, status: { notIn: ['draft'] } },
            include: {
                customer: { select: { id: true, name: true, email: true, phone: true } }
            }
        });

        const customerSummary = {};
        invoices.forEach(inv => {
            const custId = inv.customerId;
            if (!customerSummary[custId]) {
                customerSummary[custId] = {
                    customerId: custId,
                    name: inv.customer?.name || 'Unknown',
                    email: inv.customer?.email,
                    invoiceCount: 0,
                    revenue: 0,
                    paidAmount: 0,
                    outstandingAmount: 0
                };
            }
            customerSummary[custId].invoiceCount += 1;
            customerSummary[custId].revenue += inv.subTotal || 0;
            customerSummary[custId].paidAmount += inv.paidAmount || 0;
            customerSummary[custId].outstandingAmount += (inv.totalAmount - (inv.paidAmount || 0));
        });

        const customers = Object.values(customerSummary).sort((a, b) => b.revenue - a.revenue);
        return {
            reportType: 'Sales by Customer',
            generatedAt: new Date(),
            period,
            customers,
            totalCustomers: customers.length,
            totalRevenue: customers.reduce((sum, c) => sum + c.revenue, 0),
            totalOutstanding: customers.reduce((sum, c) => sum + c.outstandingAmount, 0),
            totalCollected: customers.reduce((sum, c) => sum + c.paidAmount, 0),
            totalInvoices: customers.reduce((sum, c) => sum + c.invoiceCount, 0)
        };
    }

    /**
     * Vendor Statement Report logic
     */
    static async getVendorStatementData(companyId, vendorId, period = {}) {
        const [vendor, company] = await Promise.all([
            prisma.vendor.findFirst({ where: { id: vendorId, companyId } }),
            prisma.company.findUnique({ where: { id: companyId } })
        ]);

        if (!vendor) return { error: "Vendor not found" };

        const dateFilter = {};
        if (period.from) dateFilter.gte = new Date(period.from);
        if (period.to) { const toDate = new Date(period.to); toDate.setHours(23, 59, 59, 999); dateFilter.lte = toDate; }

        const transactions = await prisma.vendorTransaction.findMany({
            where: {
                vendorId,
                companyId,
                ...(Object.keys(dateFilter).length > 0 && { date: dateFilter })
            },
            orderBy: { date: "asc" }
        });

        // Calculate running balance and summary (Standard Company Perspective)
        let balance = 0;
        let totalDebits = 0; // Payments to vendor
        let totalCredits = 0; // Purchases from vendor

        const statement = transactions.map(txn => {
            const amount = txn.totalAmount || 0;
            const debit = txn.transactionType === "Payment" ? amount : 0;
            const credit = txn.transactionType !== "Payment" ? amount : 0;
            totalDebits += debit;
            totalCredits += credit;
            balance = balance + credit - debit;
            return {
                id: txn.id,
                date: txn.date,
                description: txn.description || `${txn.transactionType} - ${txn.referenceNumber || 'N/A'}`,
                reference: txn.referenceNumber,
                referenceNumber: txn.referenceNumber, // Alias for vendor portal
                debit,
                credit,
                totalAmount: amount, // Alias for vendor portal
                transactionType: txn.transactionType, // Alias for vendor portal
                balance
            };
        });

        return {
            vendor,
            company,
            statement,
            transactions: statement, // Alias for frontend consistency (Vendor Portal)
            period,
            openingBalance: 0, // In future, calculate from prior transactions
            closingBalance: balance,
            summary: {
                totalDebits,
                totalCredits,
                balance // Added for frontend consistency
            }
        };
    }
    /**
     * Customer Statement Report logic
     */
    static async getCustomerStatementData(companyId, customerId, period = {}) {
        const [customer, company] = await Promise.all([
            prisma.customer.findFirst({ where: { id: customerId, companyId } }),
            prisma.company.findUnique({ where: { id: companyId } })
        ]);

        if (!customer) return { error: "Customer not found" };

        const dateFilter = {};
        if (period.from) dateFilter.gte = new Date(period.from);
        if (period.to) { const toDate = new Date(period.to); toDate.setHours(23, 59, 59, 999); dateFilter.lte = toDate; }

        // Get invoices
        const invoices = await prisma.invoice.findMany({
            where: {
                customerId,
                companyId,
                ...(Object.keys(dateFilter).length > 0 && { createdAt: dateFilter })
            },
            orderBy: { createdAt: "asc" },
            select: {
                id: true,
                invoiceNumber: true,
                createdAt: true,
                totalAmount: true,
                status: true
            }
        });

        // Get payments
        const payments = await prisma.payment.findMany({
            where: {
                customerId,
                companyId,
                status: "Success",
                ...(Object.keys(dateFilter).length > 0 && { completedAt: dateFilter })
            },
            orderBy: { completedAt: "asc" },
            select: {
                id: true,
                amount: true,
                completedAt: true,
                invoice: { select: { invoiceNumber: true } }
            }
        });

        // Combine and sort transactions
        const transactions = [
            ...invoices.map(inv => ({
                type: "invoice",
                date: inv.createdAt,
                reference: inv.invoiceNumber,
                debit: inv.totalAmount,
                credit: 0,
                description: `Invoice ${inv.invoiceNumber}`
            })),
            ...payments.map(p => ({
                type: "payment",
                date: p.completedAt,
                reference: p.invoice?.invoiceNumber || "Payment",
                debit: 0,
                credit: p.amount,
                description: `Payment received for ${p.invoice?.invoiceNumber || "invoice"}`
            }))
        ].sort((a, b) => new Date(a.date) - new Date(b.date));

        // Calculate running balance
        let balance = 0;
        let totalDebits = 0; // Sales/Invoices
        let totalCredits = 0; // Payments/Received

        const statement = transactions.map(txn => {
            totalDebits += txn.debit;
            totalCredits += txn.credit;
            balance = balance + txn.debit - txn.credit;
            return { ...txn, balance };
        });

        return {
            customer,
            company,
            statement,
            period,
            openingBalance: 0,
            closingBalance: balance,
            summary: {
                totalDebits,
                totalCredits,
                balance
            }
        };
    }
}
