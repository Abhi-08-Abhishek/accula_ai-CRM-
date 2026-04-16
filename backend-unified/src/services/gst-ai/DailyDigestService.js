
// src/services/gst-ai/DailyDigestService.js
import prisma from "../../utils/prisma.js";
import transporter from "../../config/admin/email.js";
import { config } from "../../config/admin/index.js";
import { createLogger } from "../../common/middleware/logger.js";
import { aiInsightsService } from "./aiInsightsService.js";
import { ReportingEngine } from "../reporting/ReportingEngine.js";
import { generateDigestEmailHTML, generateDigestEmailText } from "./digestEmailTemplate.js";

import { whatsAppMultiDeviceService } from "../whatsapp/WhatsAppMultiDeviceService.js";
import notificationService from "../notification/notificationService.js";


const logger = createLogger("DailyDigestService");

export class DailyDigestService {
    constructor() {
        this.aiInsights = aiInsightsService;
        this.whatsapp = whatsAppMultiDeviceService;
    }

    async generateAllDigests() {
        if (!prisma?.company) {
            logger.error("Prisma model 'company' is undefined");
            return;
        }
        const companies = await prisma.company.findMany({ select: { id: true } });
        for (const c of companies) {
            await this.generateCompanyDigest(c.id);
        }
    }

    async generateCompanyDigest(companyId) {
        if (!companyId) throw new Error("companyId required");

        const users = await this.getCompanyUsers(companyId);
        const employees = await this.getCompanyEmployees(companyId);

        // generate for users
        for (const u of users) {
            await this.generateUserDigest(companyId, u.id);
        }

        // generate for employees
        for (const e of employees) {
            await this.generateEmployeeDigest(companyId, e.id);
        }

        return { message: "Company digests generated" };
    }

    async generateUserDigest(companyId, userId, options = {}) {
        if (!companyId || !userId) {
            throw new Error("companyId and userId required");
        }

        try {
            const date = new Date();
            date.setHours(0, 0, 0, 0);

            const existing = await prisma.dailyWorkDigest.findFirst({
                where: { companyId, userId, date },
                include: { workItems: true },
            });

            // If explicit forceRefresh is requested or if we are in a 'fresh' context, 
            // we proceed to recalculate. Otherwise, return existing today's digest.
            if (existing && !options.forceRefresh) return existing;

            // ============================================
            // FETCH ALL BUSINESS DATA (with safe fallbacks)
            // ============================================

            // Invoices & Payments
            const pendingInvoices = await this.getPendingInvoices(companyId);
            const overdueInvoices = await this.getOverdueInvoices(companyId);
            const todayInvoices = await this.getTodayInvoices(companyId);
            const pendingPayments = await this.getPendingPayments(companyId);
            const todayRevenue = await this.getTodayRevenue(companyId);

            // Expenses
            const pendingExpenses = await this.getPendingExpenses(companyId);
            const todayExpenses = await this.getTodayExpenses(companyId);

            // Bills (Payables)
            const pendingBills = await this.getPendingBills(companyId);
            const overdueBills = await this.getOverdueBills(companyId);
            const totalPayables = await this.getTotalPayables(companyId);

            // Inventory
            const lowStockItems = await this.getLowStockItems(companyId);
            const inventoryValue = await this.getInventoryValue(companyId);

            // Customers
            const newCustomers = await this.getNewCustomersToday(companyId);
            const totalCustomers = await this.getCustomerCount(companyId);
            const totalVendors = await this.getVendorCount(companyId);

            // Sales Orders
            const pendingSalesOrders = await this.getPendingSalesOrders(companyId);
            const todaySalesOrders = await this.getTodaySalesOrders(companyId);
            const salesOrderValue = pendingSalesOrders.reduce((sum, so) => sum + (so.totalAmount || 0), 0);

            // Purchase Orders
            const pendingPurchaseOrders = await this.getPendingPurchaseOrders(companyId);
            const purchaseOrderValue = await this.getTotalPurchaseOrderValue(companyId);

            // Estimates (Quotes)
            const pendingEstimates = await this.getPendingEstimates(companyId);
            const expiringEstimates = await this.getExpiringEstimates(companyId);
            const estimatesValue = pendingEstimates.reduce((sum, e) => sum + (e.totalAmount || 0), 0);

            // Budgets
            const activeBudgets = await this.getActiveBudgets(companyId);
            const budgetsOverThreshold = activeBudgets.filter(b => {
                const utilization = b.totalActual / (b.totalBudgeted || 1) * 100;
                return utilization >= (b.warningThreshold || 80);
            });

            // Tickets
            const openTickets = await this.getOpenTickets(companyId);
            const urgentTickets = await this.getUrgentTickets(companyId);

            // Contracts
            const activeContracts = await this.getActiveContracts(companyId);
            const expiringContracts = await this.getExpiringContracts(companyId);

            // NEW: Financials & Approvals
            const bankAccounts = await this.getBankAccounts(companyId);
            const totalBankBalance = bankAccounts.reduce((sum, acc) => sum + (Number(acc.currentBalance) || 0), 0);
            const unreconciledCount = await this.getUnreconciledTransactionsCount(companyId);

            // Centralized Approvals (Phase 3)
            let pendingApprovalRecords = [];
            if (prisma?.approvalRecord) {
                pendingApprovalRecords = await prisma.approvalRecord.findMany({
                    where: { companyId, status: { in: ['Pending', 'InProgress'] } },
                    include: { approvalRule: true }
                });
            } else {
                logger.warn("Prisma model 'approvalRecord' is undefined");
            }

            const pendingApprovalsCount = pendingApprovalRecords.length;

            // NEW: MTD Financials (Professional Accrual Basis)
            const mtdStart = new Date(date.getFullYear(), date.getMonth(), 1);
            const mtdData = await ReportingEngine.getProfitAndLoss(companyId, { from: mtdStart, to: date });

            const monthRevenue = mtdData.revenue || 0;
            const monthExpenses = mtdData.expenses || 0;
            const monthNetProfit = mtdData.netProfit || 0;

            // ============================================
            // GENERATE AI INSIGHTS
            // ============================================
            const user = await prisma.user.findUnique({
                where: { id: userId },
                select: { name: true }
            });
            const userName = user?.name || "there";

            // 0. GET BUSINESS ALERTS
            const businessAlerts = await this.getBusinessAlerts(companyId);

            const aiInsights = await this.aiInsights.generateDigestSummary({
                pendingInvoices: pendingInvoices.length,
                overdueInvoices: overdueInvoices.length,
                todayRevenue,
                pendingPayments,
                totalPayables,
                lowStockCount: lowStockItems.length,
                newCustomers,
                totalCustomers,
                totalVendors,
                overdueBills: overdueBills.length,
                pendingSalesOrders: pendingSalesOrders.length,
                salesOrderValue,
                pendingEstimates: pendingEstimates.length,
                estimatesValue,
                budgetsAtRisk: budgetsOverThreshold.length,
                bankBalance: totalBankBalance,
                unreconciledCount,
                // MTD
                monthRevenue,
                monthExpenses,
                monthNetProfit,
                // Critical Alerts
                alerts: businessAlerts
            }, userName);

            // ============================================
            // BUILD WORK ITEMS
            // ============================================
            const workItems = [];

            // Overdue Invoices (URGENT)
            overdueInvoices.forEach((inv) => {
                workItems.push({
                    type: "Invoice",
                    priority: "Urgent",
                    status: "overdue",
                    title: `Overdue Invoice #${inv.invoiceNumber}`,
                    description: `${inv.customer?.name || "Customer"} - Due ${this.formatDate(inv.dueDate)}`,
                    amount: inv.totalAmount,
                    dueDate: inv.dueDate,
                    resourceType: "invoice",
                    resourceId: inv.id,
                });
            });

            // Overdue Bills (URGENT)
            overdueBills.forEach((bill) => {
                workItems.push({
                    type: "Expense",
                    priority: "Urgent",
                    status: "overdue",
                    title: `Overdue Bill - ${bill.vendor?.name || "Vendor"}`,
                    description: `Amount: ₹${this.formatCurrency(bill.totalAmount || 0)}`,
                    amount: bill.totalAmount,
                    dueDate: bill.dueDate,
                    resourceType: "bill",
                    resourceId: bill.id,
                });
            });

            // Low Stock Items (HIGH)
            lowStockItems.slice(0, 3).forEach((item) => {
                workItems.push({
                    type: "Task",
                    priority: "High",
                    status: "low_stock",
                    title: `Low Stock: ${item.title}`,
                    description: `Only ${item.quantity || 0} left in stock`,
                    amount: null,
                    dueDate: null,
                    resourceType: "item",
                    resourceId: item.id,
                });
            });

            // Pending Invoices (HIGH)
            pendingInvoices.slice(0, 5).forEach((inv) => {
                workItems.push({
                    type: "Payment",
                    priority: "High",
                    status: "pending",
                    title: `Payment Due: ${inv.customer?.name || "Customer"}`,
                    description: `Invoice #${inv.invoiceNumber}`,
                    amount: inv.totalAmount,
                    dueDate: inv.dueDate,
                    resourceType: "invoice",
                    resourceId: inv.id,
                });
            });

            // Pending Bills (NORMAL)
            pendingBills.slice(0, 3).forEach((bill) => {
                workItems.push({
                    type: "Expense",
                    priority: "Medium",
                    status: "pending",
                    title: `Bill Due: ${bill.vendor?.name || "Vendor"}`,
                    description: `Amount: ₹${this.formatCurrency(bill.totalAmount || 0)}`,
                    amount: bill.totalAmount,
                    dueDate: bill.dueDate,
                    resourceType: "bill",
                    resourceId: bill.id,
                });
            });

            // Pending Approvals (HIGH) - Integrated from Phase 3
            pendingApprovalRecords.slice(0, 5).forEach((record) => {
                workItems.push({
                    type: "Task",
                    priority: "High",
                    status: "pending_approval",
                    title: `Approval: ${record.entityType} ${record.entityId}`,
                    description: `Rule: ${record.approvalRule?.name || "Standard Workflow"}`,
                    amount: null,
                    dueDate: record.createdAt,
                    resourceType: "approval",
                    resourceId: record.id,
                });
            });

            // ============================================
            // CREATE DIGEST RECORD
            // ============================================
            const created = await prisma.dailyWorkDigest.create({
                data: {
                    companyId,
                    userId,
                    date,
                    pendingInvoices: pendingInvoices.length,
                    overdueInvoices: overdueInvoices.length,
                    todayInvoices: todayInvoices.length,
                    pendingExpenses: pendingExpenses.length,
                    todayExpenses: todayExpenses.length,
                    pendingPayments,
                    todayRevenue,

                    // Enhanced summary with AI insights
                    summary: {
                        message: aiInsights?.summary || "Business Status Summary",
                        // AI-generated insights
                        aiInsights,
                        // Additional metrics
                        metrics: {
                            totalReceivables: pendingPayments,
                            totalPayables,
                            totalCustomers,
                            totalVendors,
                            lowStockCount: lowStockItems.length,
                            inventoryValue,
                            newCustomersToday: newCustomers,
                            overdueAmount: overdueInvoices.reduce((sum, inv) => sum + (Number(inv.totalAmount) || 0), 0),
                            // Bank & Reconciliation
                            bankBalance: totalBankBalance,
                            unreconciledCount,
                            pendingApprovals: pendingApprovalsCount,
                            // Purchase Orders
                            pendingPurchaseOrders: pendingPurchaseOrders.length,
                            purchaseOrderValue,
                            // MTD Performance
                            monthRevenue,
                            monthExpenses,
                            monthNetProfit,
                            profitMargin: monthRevenue > 0 ? (monthNetProfit / monthRevenue) * 100 : 0,
                            // Sales Orders
                            pendingSalesOrders: pendingSalesOrders.length,
                            todaySalesOrders: todaySalesOrders.length,
                            salesOrderValue,
                            // Estimates
                            pendingEstimates: pendingEstimates.length,
                            expiringEstimates: expiringEstimates.length,
                            estimatesValue,
                            // Budgets
                            activeBudgets: activeBudgets.length,
                            budgetsOverThreshold: budgetsOverThreshold.length,
                            // Tickets
                            openTickets: openTickets.length,
                            urgentTickets: urgentTickets.length,
                            // Contracts
                            activeContracts: activeContracts.length,
                            expiringContracts: expiringContracts.length,
                            // Business Alerts
                            businessAlerts
                        }
                    },

                    recommendations: aiInsights?.highlights
                        ? aiInsights.highlights.map(h => ({ type: "ai_insight", message: h }))
                        : [],

                    workItems: {
                        create: workItems
                    }
                },
                include: { workItems: true }
            });

            logger.info(`Generated digest for user ${userId} with ${workItems.length} work items`);
            return created;
        } catch (error) {
            logger.error(`Error generating digest for user ${userId}:`, error);
            throw error;
        }
    }

    async generateEmployeeDigest(companyId, employeeId) {
        if (!companyId || !employeeId) {
            throw new Error("companyId and employeeId required");
        }

        try {
            const date = new Date();
            date.setHours(0, 0, 0, 0);

            const existing = await prisma.dailyWorkDigest.findFirst({
                where: { companyId, employeeId, date },
                include: { workItems: true },
            });
            if (existing) return existing;

            // ============================================
            // FETCH EMPLOYEE HR DATA
            // ============================================
            const employee = await prisma.employee.findUnique({
                where: { id: employeeId },
                select: { name: true, activeTeamId: true }
            });

            // 1. Attendance for Today
            const startOfDay = this.getStartOfDayIST();
            const attendance = await prisma.attendance.findFirst({
                where: { employeeId, companyId, date: { gte: startOfDay } }
            });

            // 2. Pending Leaves
            const pendingLeaves = await prisma.leaveRequest.count({
                where: { employeeId, companyId, status: 'Pending' }
            });

            // 3. Team Context
            let teamSummary = "Normal";
            if (employee?.activeTeamId) {
                const team = await prisma.team.findUnique({
                    where: { id: employee.activeTeamId },
                    include: { members: true }
                });
                teamSummary = `${team?.name || 'Your Team'} has ${team?.members?.length || 0} members active.`;
            }

            // 4. Tasks/Tickets (Simplified as notifications or open count)
            const openTickets = 0; // Placeholder for future task module

            // 5. Approvals (if they are a manager)
            const pendingApprovals = await prisma.approvalRecord.count({
                where: { companyId, status: 'Pending' } // In a real system, we'd filter by approver
            });

            // ============================================
            // GENERATE AI EMPLOYEE INSIGHTS
            // ============================================
            const aiInsights = await this.aiInsights.generateEmployeeDigestSummary({
                attendance: attendance ? `Clocked in at ${attendance.checkIn?.toLocaleTimeString()}` : "Not clocked in yet",
                pendingLeaves,
                teamSummary,
                openTasks: openTickets,
                pendingApprovals
            }, employee?.name || "there", companyId);

            // ============================================
            // BUILD WORK ITEMS
            // ============================================
            const workItems = [];

            if (!attendance) {
                workItems.push({
                    type: "Task",
                    priority: "High",
                    status: "pending",
                    title: "Missing Clock-In",
                    description: "You haven't marked your attendance for today yet.",
                    resourceType: "attendance",
                    resourceId: "today"
                });
            }

            if (pendingLeaves > 0) {
                workItems.push({
                    type: "Task",
                    priority: "Medium",
                    status: "pending",
                    title: "Pending Leave Request",
                    description: `You have ${pendingLeaves} leave request(s) awaiting review.`,
                    resourceType: "leave",
                    resourceId: "pending"
                });
            }

            // ============================================
            // CREATE DIGEST RECORD
            // ============================================
            const created = await prisma.dailyWorkDigest.create({
                data: {
                    companyId,
                    employeeId,
                    date,
                    // Metrics (mapped to schema fields)
                    pendingInvoices: 0,
                    overdueInvoices: 0,
                    todayInvoices: 0,
                    pendingExpenses: 0,
                    todayExpenses: 0,
                    pendingPayments: 0,
                    todayRevenue: 0,

                    summary: {
                        message: aiInsights?.summary || "Your daily work summary is ready.",
                        aiInsights,
                        metrics: {
                            attendanceStatus: attendance ? 'Present' : 'Absent',
                            pendingLeaves,
                            teamSummary,
                            pendingApprovals
                        }
                    },

                    recommendations: aiInsights?.highlights
                        ? aiInsights.highlights.map(h => ({ type: "ai_insight", message: h }))
                        : [],

                    workItems: {
                        create: workItems
                    }
                },
                include: { workItems: true }
            });

            logger.info(`Generated HR digest for employee ${employeeId}`);
            return created;
        } catch (error) {
            logger.error(`Error generating employee digest: ${error.message}`);
            throw error;
        }
    }

    // Helper: return today's digest (used by routes)
    async getTodayDigest(companyId, userId, employeeId = null) {
        if (!companyId) throw new Error("companyId required");

        const CACHE_DURATION_MS = 10 * 60 * 1000; // 10 minutes cache
        const date = new Date();
        date.setHours(0, 0, 0, 0);

        // Check for existing digest for today
        const existing = await prisma.dailyWorkDigest.findFirst({
            where: {
                companyId,
                userId: userId || undefined,
                employeeId: employeeId || undefined,
                date
            },
            include: { workItems: true },
            orderBy: { generatedAt: 'desc' }
        });

        // If digest exists and is fresh (within 10 mins), return it
        if (existing) {
            const age = Date.now() - new Date(existing.generatedAt).getTime();
            if (age < CACHE_DURATION_MS) {
                logger.debug(`Returning cached digest for ${userId || employeeId} (Age: ${Math.round(age / 1000)}s)`);
                return existing;
            }

            // If stale, delete it to make room for fresh one
            await prisma.dailyWorkDigest.deleteMany({
                where: { companyId, userId, employeeId, date }
            });
        }

        // Generate fresh digest
        if (userId) {
            const digest = await this.generateUserDigest(companyId, userId);
            logger.debug('Fresh digest generated for userId:', userId);
            return digest;
        } else if (employeeId) {
            const digest = await this.generateEmployeeDigest(companyId, employeeId);
            logger.debug('Fresh digest generated for employeeId:', employeeId);
            return digest;
        }

        return null;
    }

    // DB helper methods
    async getCompanyUsers(companyId) {
        const rows = await prisma.companyUser.findMany({
            where: { companyId },
            select: { userId: true },
        });
        return rows.map((r) => ({ id: r.userId }));
    }

    async getCompanyEmployees(companyId) {
        return prisma.employee.findMany({
            where: { companyId },
            select: { id: true, name: true, email: true },
        });
    }

    async getPendingInvoices(companyId) {
        return prisma.invoice.findMany({
            where: { companyId, status: "Unpaid" },
            include: { customer: true },
            orderBy: { dueDate: "asc" },
        });
    }

    async getOverdueInvoices(companyId) {
        const now = new Date();
        return prisma.invoice.findMany({
            where: { companyId, status: "Unpaid", dueDate: { lt: now } },
            include: { customer: true },
            orderBy: { dueDate: "asc" },
        });
    }

    getStartOfDayIST() {
        // Calculate 00:00 IST in UTC
        // IST is UTC + 5:30 (19800000 ms)
        const now = new Date();
        const utc = now.getTime() + (now.getTimezoneOffset() * 60000);
        const istOffset = 19800000;
        const istTime = new Date(utc + istOffset);
        istTime.setHours(0, 0, 0, 0);
        return new Date(istTime.getTime() - istOffset);
    }

    async getTodayInvoices(companyId) {
        try {
            const today = this.getStartOfDayIST();
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);

            return await prisma.invoice.findMany({
                where: {
                    companyId,
                    issueDate: { gte: today, lt: tomorrow },
                },
            });
        } catch (e) {
            logger.error(`getTodayInvoices error for company ${companyId}:`, e);
            throw e;
        }
    }

    async getPendingExpenses(companyId) {
        return prisma.expense.findMany({
            where: { companyId, status: "Pending" },
        });
    }

    async getTodayExpenses(companyId) {
        try {
            const today = this.getStartOfDayIST();
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);

            return await prisma.expense.findMany({
                where: { companyId, date: { gte: today, lt: tomorrow } },
            });
        } catch (e) {
            logger.error(`getTodayExpenses error for company ${companyId}:`, e);
            throw e;
        }
    }

    async getPendingPayments(companyId) {
        const invoices = await this.getPendingInvoices(companyId);
        return invoices.reduce((sum, inv) => sum + (inv.totalAmount ?? 0), 0);
    }

    async getTodayRevenue(companyId) {
        // Calculate revenue from invoices PAID TODAY
        // Check paidAt field to see if payment happened today
        logger.debug('getTodayRevenue - companyId:', companyId);

        const today = this.getStartOfDayIST();
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const paidTodayInvoices = await prisma.invoice.findMany({
            where: {
                companyId,
                status: "Paid",
                paidAt: {
                    gte: today,
                    lt: tomorrow
                }
            },
            select: {
                invoiceNumber: true,
                totalAmount: true,
                paidAt: true
            }
        });

        const total = paidTodayInvoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
        logger.debug(`Today's Revenue: ₹${total}`);

        return total;
    }

    // ========================================
    // NEW: Extended Business Data Methods
    // ========================================

    async getPendingBills(companyId) {
        try {
            return await prisma.vendorTransaction.findMany({
                where: {
                    companyId,
                    transactionType: 'Purchase',
                    status: { in: ['Pending', 'Partial', 'Overdue'] }
                },
                include: { vendor: true },
                orderBy: { dueDate: "asc" },
                take: 20,
            });
        } catch (e) {
            logger.error(`getPendingBills error for company ${companyId}:`, e);
            throw e;
        }
    }

    async getOverdueBills(companyId) {
        try {
            const now = new Date();
            return await prisma.vendorTransaction.findMany({
                where: {
                    companyId,
                    transactionType: 'Purchase',
                    status: { in: ['Pending', 'Partial', 'Overdue'] },
                    dueDate: { lt: now }
                },
                include: { vendor: true },
                orderBy: { dueDate: "asc" },
            });
        } catch (e) {
            logger.error(`getOverdueBills error for company ${companyId}:`, e);
            throw e;
        }
    }

    async getTodayBills(companyId) {
        try {
            const today = this.getStartOfDayIST();
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);

            return await prisma.vendorTransaction.findMany({
                where: {
                    companyId,
                    transactionType: 'Purchase',
                    date: { gte: today, lt: tomorrow },
                },
                include: { vendor: true }
            });
        } catch (e) {
            logger.error(`getTodayBills error for company ${companyId}:`, e);
            throw e;
        }
    }

    async getLowStockItems(companyId, threshold = 10) {
        try {
            // Fetch items that are below the global threshold OR have a reorder point set
            const allPotentiallyLow = await prisma.item.findMany({
                where: {
                    companyId,
                    OR: [
                        { quantity: { lte: threshold } },
                        { reorderPoint: { not: null } }
                    ]
                },
                orderBy: { quantity: "asc" },
                take: 50 // Fetch more for precise filtering
            });

            // Precise filtering: quantity <= reorderPoint (if set) OR quantity <= threshold
            return allPotentiallyLow.filter(i => {
                const limit = i.reorderPoint !== null ? i.reorderPoint : threshold;
                return (i.quantity || 0) <= limit;
            }).slice(0, 10); // Return top 10 most critical
        } catch (e) {
            logger.debug('getLowStockItems error:', e.message);
            return [];
        }
    }

    async getInventoryValue(companyId) {
        try {
            const items = await prisma.item.findMany({
                where: { companyId },
                select: { quantity: true, rate: true }
            });
            return items.reduce((sum, item) => sum + ((item.quantity || 0) * (item.rate || 0)), 0);
        } catch (e) {
            logger.debug('getInventoryValue error:', e.message);
            return 0;
        }
    }

    async getNewCustomersToday(companyId) {
        try {
            const today = this.getStartOfDayIST();
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);

            return await prisma.customer.count({
                where: { companyId, createdAt: { gte: today, lt: tomorrow } },
            });
        } catch (e) {
            return 0;
        }
    }

    async getCustomerCount(companyId) {
        try {
            return await prisma.customer.count({ where: { companyId } });
        } catch (e) {
            return 0;
        }
    }

    async getVendorCount(companyId) {
        try {
            return await prisma.vendor.count({ where: { companyId } });
        } catch (e) {
            return 0;
        }
    }

    async getTotalPayables(companyId) {
        const bills = await this.getPendingBills(companyId);
        return bills.reduce((sum, bill) => sum + (bill.totalAmount ?? 0), 0);
    }

    // ========================================
    // SALES ORDERS
    // ========================================

    async getPendingSalesOrders(companyId) {
        try {
            return await prisma.salesOrder.findMany({
                where: {
                    companyId,
                    status: { in: ['Draft', 'Confirmed', 'Processing'] }
                },
                include: { customer: true },
                orderBy: { orderDate: 'desc' },
                take: 20
            });
        } catch (e) {
            logger.debug('getPendingSalesOrders error:', e.message);
            return [];
        }
    }

    async getTodaySalesOrders(companyId) {
        try {
            const today = this.getStartOfDayIST();
            const tomorrow = new Date(today);
            tomorrow.setDate(tomorrow.getDate() + 1);

            return await prisma.salesOrder.findMany({
                where: {
                    companyId,
                    createdAt: { gte: today, lt: tomorrow }
                },
                include: { customer: true }
            });
        } catch (e) {
            logger.error(`getTodaySalesOrders error for company ${companyId}:`, e);
            throw e;
        }
    }

    // ========================================
    // ESTIMATES / QUOTES
    // ========================================

    async getPendingEstimates(companyId) {
        try {
            return await prisma.estimate.findMany({
                where: {
                    companyId,
                    status: { in: ['Draft', 'Sent', 'Viewed'] }
                },
                include: { customer: true },
                orderBy: { date: 'desc' },
                take: 20
            });
        } catch (e) {
            logger.debug('getPendingEstimates error:', e.message);
            return [];
        }
    }

    async getExpiringEstimates(companyId) {
        try {
            const now = new Date();
            const in7Days = new Date();
            in7Days.setDate(in7Days.getDate() + 7);

            return await prisma.estimate.findMany({
                where: {
                    companyId,
                    status: { in: ['Draft', 'Sent', 'Viewed'] },
                    expiryDate: { gte: now, lte: in7Days }
                },
                include: { customer: true },
                orderBy: { expiryDate: 'asc' }
            });
        } catch (e) {
            return [];
        }
    }

    // ========================================
    // BUDGETS
    // ========================================

    async getActiveBudgets(companyId) {
        try {
            return await prisma.budget.findMany({
                where: {
                    companyId,
                    status: 'Active'
                },
                orderBy: { createdAt: 'desc' },
                take: 10
            });
        } catch (e) {
            logger.debug('getActiveBudgets error:', e.message);
            return [];
        }
    }

    // ========================================
    // PURCHASE ORDERS
    // ========================================

    async getPendingPurchaseOrders(companyId) {
        try {
            return await prisma.purchaseOrder.findMany({
                where: {
                    companyId,
                    status: { in: ['Draft', 'Sent', 'Open', 'PartiallyReceived', 'PendingApproval', 'Approved'] }
                },
                include: { vendor: true },
                orderBy: { createdAt: 'desc' },
                take: 20
            });
        } catch (e) {
            logger.debug('getPendingPurchaseOrders error:', e.message);
            return [];
        }
    }

    async getTotalPurchaseOrderValue(companyId) {
        try {
            const result = await prisma.purchaseOrder.aggregate({
                where: { companyId },
                _sum: { totalAmount: true }
            });
            return result._sum.totalAmount || 0;
        } catch (e) {
            logger.debug('getTotalPurchaseOrderValue error:', e.message);
            return 0;
        }
    }

    // ========================================
    // TICKETS (Support Tickets)
    // ========================================

    async getOpenTickets(companyId) {
        try {
            return await prisma.customerTicket.findMany({
                where: {
                    companyId,
                    status: { in: ['Open', 'InProgress', 'WaitingOnCustomer'] }
                },
                orderBy: { createdAt: 'desc' },
                take: 20
            });
        } catch (e) {
            logger.error('getOpenTickets error:', e);
            throw e;
        }
    }

    // ========================================
    // BANKING & TRANSATIONS
    // ========================================

    async getBankAccounts(companyId) {
        try {
            const accounts = await prisma.bankAccount.findMany({
                where: { companyId }
            });
            return accounts;
        } catch (e) {
            logger.error(`getBankAccounts error for company ${companyId}:`, e);
            throw e;
        }
    }

    async getUnreconciledTransactionsCount(companyId) {
        try {
            return await prisma.bankTransaction.count({
                where: {
                    companyId,
                    isReconciled: false
                }
            });
        } catch (e) {
            logger.error(`getUnreconciledTransactionsCount error for company ${companyId}:`, e);
            throw e;
        }
    }

    async getUrgentTickets(companyId) {
        try {
            return await prisma.customerTicket.findMany({
                where: {
                    companyId,
                    status: { in: ['Open', 'InProgress', 'WaitingOnCustomer'] },
                    priority: { in: ['High', 'Urgent'] }
                },
                orderBy: { createdAt: 'desc' },
                take: 10
            });
        } catch (e) {
            logger.error('getUrgentTickets error:', e);
            throw e;
        }
    }

    // ========================================
    // CONTRACTS
    // ========================================

    async getActiveContracts(companyId) {
        try {
            return await prisma.customerContract.findMany({
                where: {
                    companyId,
                    status: 'Active'
                },
                include: { customer: true },
                orderBy: { endDate: 'asc' },
                take: 20
            });
        } catch (e) {
            logger.error(`getActiveContracts error for company ${companyId}:`, e);
            throw e;
        }
    }

    async getExpiringContracts(companyId) {
        try {
            const thirtyDaysFromNow = new Date();
            thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

            return await prisma.customerContract.findMany({
                where: {
                    companyId,
                    status: 'Active',
                    endDate: { lte: thirtyDaysFromNow, gte: new Date() }
                },
                include: { customer: true },
                orderBy: { endDate: 'asc' },
                take: 10
            });
        } catch (e) {
            logger.error(`getExpiringContracts error for company ${companyId}:`, e);
            throw e;
        }
    }



    formatDate(date) {
        if (!date) return "";
        return new Date(date).toLocaleDateString("en-IN");
    }

    formatCurrency(amount) {
        return new Intl.NumberFormat("en-IN").format(amount);
    }

    /**
     * Generate HTML email template for daily digest
     */
    generateEmailTemplate(digest, recipientName = "there") {
        const summary = digest.summary?.message || "No items for today";
        const recommendations = digest.recommendations || [];
        const workItems = digest.workItems || [];
        const date = this.formatDate(digest.date);

        // Group work items by priority
        const urgentItems = workItems.filter(item => item.priority === "Urgent");
        const highItems = workItems.filter(item => item.priority === "High");
        const otherItems = workItems.filter(item => !["Urgent", "High"].includes(item.priority));

        return `
<!DOCTYPE html>
<html>
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Daily Work Digest - ${date}</title>
</head>
<body style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); padding: 30px; border-radius: 10px 10px 0 0; text-align: center;">
        <h1 style="color: white; margin: 0; font-size: 24px;">📊 Daily Work Digest</h1>
        <p style="color: rgba(255,255,255,0.9); margin: 10px 0 0 0;">${date}</p>
    </div>
    
    <div style="background: #f8f9fa; padding: 30px; border-radius: 0 0 10px 10px;">
        <h2 style="color: #333; margin-top: 0;">Hi ${recipientName},</h2>
        <p style="font-size: 16px; color: #666;">Here's your daily work summary:</p>
        
        <!-- Summary Stats -->
        <div style="background: white; padding: 20px; border-radius: 8px; margin: 20px 0; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
            <h3 style="margin-top: 0; color: #667eea;">📈 Quick Summary</h3>
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 15px; margin-top: 15px;">
                <div style="text-align: center; padding: 15px; background: #f0f4ff; border-radius: 6px;">
                    <div style="font-size: 28px; font-weight: bold; color: #667eea;">${digest.overdueInvoices}</div>
                    <div style="font-size: 12px; color: #666; margin-top: 5px;">Overdue Invoices</div>
                </div>
                <div style="text-align: center; padding: 15px; background: #fff4e6; border-radius: 6px;">
                    <div style="font-size: 28px; font-weight: bold; color: #f59e0b;">${digest.pendingInvoices}</div>
                    <div style="font-size: 12px; color: #666; margin-top: 5px;">Pending Invoices</div>
                </div>
                <div style="text-align: center; padding: 15px; background: #f0fdf4; border-radius: 6px;">
                    <div style="font-size: 28px; font-weight: bold; color: #10b981;">₹${this.formatCurrency(digest.todayRevenue)}</div>
                    <div style="font-size: 12px; color: #666; margin-top: 5px;">Today's Revenue</div>
                </div>
                <div style="text-align: center; padding: 15px; background: #fef2f2; border-radius: 6px;">
                    <div style="font-size: 28px; font-weight: bold; color: #ef4444;">₹${this.formatCurrency(digest.pendingPayments)}</div>
                    <div style="font-size: 12px; color: #666; margin-top: 5px;">Pending Payments</div>
                </div>
            </div>
        </div>

        <!-- Urgent Items -->
        ${urgentItems.length > 0 ? `
        <div style="background: #fef2f2; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #ef4444;">
            <h3 style="margin-top: 0; color: #ef4444;">🚨 Urgent Items (${urgentItems.length})</h3>
            ${urgentItems.map(item => `
                <div style="background: white; padding: 15px; border-radius: 6px; margin: 10px 0;">
                    <div style="font-weight: bold; color: #333;">${item.title}</div>
                    <div style="font-size: 14px; color: #666; margin-top: 5px;">${item.description || ''}</div>
                    ${item.amount ? `<div style="font-size: 14px; color: #ef4444; margin-top: 5px; font-weight: bold;">₹${this.formatCurrency(item.amount)}</div>` : ''}
                </div>
            `).join('')}
        </div>
        ` : ''}

        <!-- High Priority Items -->
        ${highItems.length > 0 ? `
        <div style="background: #fff4e6; padding: 20px; border-radius: 8px; margin: 20px 0; border-left: 4px solid #f59e0b;">
            <h3 style="margin-top: 0; color: #f59e0b;">⚠️ High Priority (${highItems.length})</h3>
            ${highItems.map(item => `
                <div style="background: white; padding: 15px; border-radius: 6px; margin: 10px 0;">
                    <div style="font-weight: bold; color: #333;">${item.title}</div>
                    <div style="font-size: 14px; color: #666; margin-top: 5px;">${item.description || ''}</div>
                    ${item.amount ? `<div style="font-size: 14px; color: #f59e0b; margin-top: 5px; font-weight: bold;">₹${this.formatCurrency(item.amount)}</div>` : ''}
                </div>
            `).join('')}
        </div>
        ` : ''}

        <!-- Recommendations -->
        ${recommendations.length > 0 ? `
        <div style="background: #f0f4ff; padding: 20px; border-radius: 8px; margin: 20px 0;">
            <h3 style="margin-top: 0; color: #667eea;">💡 Recommendations</h3>
            ${recommendations.map(rec => `
                <div style="background: white; padding: 15px; border-radius: 6px; margin: 10px 0; border-left: 3px solid #667eea;">
                    <div style="color: #333;">${rec.message}</div>
                </div>
            `).join('')}
        </div>
        ` : ''}

        <!-- Call to Action -->
        <div style="text-align: center; margin: 30px 0;">
            <a href="${config.frontendUrl || '#'}/dashboard" style="background: #667eea; color: white; padding: 12px 30px; text-decoration: none; border-radius: 6px; display: inline-block; font-weight: bold;">View Full Dashboard</a>
        </div>

        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 30px 0;">
        <p style="font-size: 12px; color: #999; text-align: center; margin: 0;">
            This is an automated daily digest from Accula AI.<br>
            You're receiving this because you have an active account.
        </p>
    </div>
</body>
</html>
        `;
    }

    /**
     * Send digest email to user or employee
     */
    async sendDigestEmail(digestId, recipientEmail, recipientName = "there") {
        if (!transporter) {
            throw new Error("Email transporter not configured");
        }

        // Fetch digest with work items and company
        const digest = await prisma.dailyWorkDigest.findUnique({
            where: { id: digestId },
            include: {
                workItems: true,
                company: {
                    select: { name: true, email: true }
                }
            }
        });

        if (!digest) {
            throw new Error("Digest not found");
        }

        // Generate email content using new professional template
        const user = { name: recipientName };
        const company = digest.company;
        const subject = `📊 Daily Digest - ${company?.name || 'Your Business'} - ${this.formatDate(digest.date)}`;
        const html = generateDigestEmailHTML(digest, user, company);
        const text = generateDigestEmailText(digest, user, company);

        try {
            // Send email
            await transporter.sendMail({
                from: `"${company?.name || 'Accula'}" <${config.email.from || config.email.user}>`,
                to: recipientEmail,
                subject,
                html,
                text, // Plain text fallback
            });

            // Update digest to mark email as sent
            await prisma.dailyWorkDigest.update({
                where: { id: digestId },
                data: {
                    emailSent: true,
                    emailSentAt: new Date(),
                },
            });

            logger.info(`Digest email sent to ${recipientEmail}`);
            return { success: true, message: "Email sent successfully" };
        } catch (error) {
            logger.error("Failed to send digest email:", error);
            throw new Error(`Failed to send email: ${error.message}`);
        }
    }

    /**
     * Send digest email to user
     */
    async sendUserDigestEmail(companyId, userId, recipientEmail, recipientName) {
        const digest = await this.getTodayDigest(companyId, userId);
        if (!digest) {
            throw new Error("No digest found for user");
        }
        return await this.sendDigestEmail(digest.id, recipientEmail, recipientName);
    }

    /**
     * Send digest email to employee
     */
    async sendEmployeeDigestEmail(companyId, employeeId, recipientEmail, recipientName) {
        const digest = await this.getTodayDigest(companyId, null, employeeId);
        if (!digest) {
            throw new Error("No digest found for employee");
        }
        return await this.sendDigestEmail(digest.id, recipientEmail, recipientName);
    }

    /**
     * Send digest via WhatsApp
     */
    async sendDigestWhatsApp(userId, phone, companyId) {
        const digest = await this.getTodayDigest(companyId, userId);
        if (!digest) throw new Error("No digest found to send via WhatsApp");

        const ai = digest.summary?.aiInsights;
        const metrics = digest.summary?.metrics || {};

        const header = `*📊 Daily Business Briefing* - ${this.formatDate(digest.date)}\n\n`;
        const greeting = `Hi ${ai?.greeting || 'Admin'},\n\n`;
        const summary = ai?.summary ? `*Summary:* ${ai.summary}\n\n` : '';

        const kpis = `*Key Metrics:*\n` +
            `💰 Cash: ₹${this.formatCurrency(metrics.bankBalance || 0)}\n` +
            `⚠️ Overdue: ₹${this.formatCurrency(metrics.overdueAmount || 0)}\n` +
            `📈 Today's Rev: ₹${this.formatCurrency(digest.todayRevenue)}\n\n`;

        const action = ai?.priorityAction ? `⚡ *Priority Action:* ${ai.priorityAction}\n\n` : '';

        const messageBody = summary + kpis + action;

        try {
            const buttons = [
                { id: "AIQuery_show my dashboard summary", text: "📊 View Details" },
                { id: "AIQuery_ask me about my business health", text: "💬 Ask AI" }
            ];

            // Add contextual button if there are overdue invoices
            if (metrics.overdueAmount > 0) {
                buttons.push({ id: "AIQuery_who owes me money", text: "💸 View Overdues" });
            }

            await notificationService.createNotification({
                companyId,
                userId,
                type: "DAILY_DIGEST_READY",
                title: "Daily Business Briefing",
                message: messageBody,
                sendWhatsApp: true,
                data: { buttons }
            });

            await prisma.dailyWorkDigest.update({
                where: { id: digest.id },
                data: {
                    metadata: {
                        ...(typeof digest.metadata === 'object' ? digest.metadata : {}),
                        whatsappSent: true,
                        whatsappSentAt: new Date()
                    }
                }
            });

            logger.info(`✅ Digest triggered via NotificationService for ${userId}`);
            return { success: true };
        } catch (error) {
            logger.error(`❌ Failed to trigger WhatsApp digest: ${error.message}`);
            return { success: false, error: error.message };
        }
    }


    /**
     * Collect critical business alerts
     */
    async getBusinessAlerts(companyId) {
        const alerts = [];

        if (!prisma) {
            logger.error("Prisma client is not initialized in DailyDigestService");
            return alerts;
        }

        // 1. Overdue Invoices > 10k
        try {
            if (prisma.invoice) {
                const overdue = await prisma.invoice.findMany({
                    where: { companyId, status: { in: ['sent', 'PartiallyPaid', 'Unpaid'] }, dueDate: { lt: new Date() } }
                });
                const largeOverdue = overdue.filter(i => (i.totalAmount || 0) > 10000);
                if (largeOverdue.length > 0) {
                    alerts.push({
                        type: 'FINANCIAL',
                        severity: 'HIGH',
                        message: `${largeOverdue.length} large invoices are overdue (> ₹10,000).`
                    });
                }
            } else {
                logger.warn("Prisma model 'invoice' is undefined in getBusinessAlerts");
            }
        } catch (error) {
            logger.error(`Error context [Overdue Invoices]: ${error.message}`);
        }

        // 2. Low Stock < 5
        try {
            if (prisma.item) {
                const lowStock = await prisma.item.findMany({
                    where: { companyId, quantity: { lt: 5 } }
                });
                if (lowStock.length > 0) {
                    alerts.push({
                        type: 'INVENTORY',
                        severity: 'CRITICAL',
                        message: `${lowStock.length} items are critically low on stock (< 5 units).`
                    });
                }
            } else {
                logger.warn("Prisma model 'item' is undefined in getBusinessAlerts");
            }
        } catch (error) {
            logger.error(`Error context [Low Stock]: ${error.message}`);
        }

        // 3. Budgets over threshold
        try {
            if (prisma.budget) {
                const budgets = await prisma.budget.findMany({
                    where: { companyId, status: 'Active' }
                });

                for (const b of budgets) {
                    const totalActual = b.totalActual || 0;
                    const totalBudgeted = b.totalBudgeted || 1;
                    const usage = (totalActual / totalBudgeted) * 100;
                    if (usage >= (b.criticalThreshold || 100)) {
                        alerts.push({
                            type: 'BUDGET',
                            severity: 'CRITICAL',
                            message: `Budget "${b.name}" has reached ${usage.toFixed(1)}% utilization.`
                        });
                    }
                }
            } else {
                logger.warn("Prisma model 'budget' is undefined in getBusinessAlerts");
            }
        } catch (error) {
            logger.error(`Error context [Budgets]: ${error.message}`);
        }

        // 4. Low Bank Balance (< 20% of monthly average expenses)
        try {
            const mtdStart = new Date();
            mtdStart.setDate(1);
            mtdStart.setHours(0, 0, 0, 0);

            // ReportingEngine call is outside prisma models check
            const mtdData = await ReportingEngine.getProfitAndLoss(companyId, { from: mtdStart, to: new Date() });
            const avgDailyExpense = (mtdData.expenses || 0) / (new Date().getDate());
            const threshold = avgDailyExpense * 7; // Approx 1 week of expenses

            if (prisma.bankAccount) {
                const bankAccounts = await prisma.bankAccount.findMany({ where: { companyId } });
                const totalBalance = bankAccounts.reduce((sum, acc) => sum + (Number(acc.currentBalance) || 0), 0);

                if (totalBalance < threshold && totalBalance > 0) {
                    alerts.push({
                        type: 'FINANCIAL',
                        severity: 'HIGH',
                        message: `Low bank balance (₹${totalBalance.toLocaleString()}). Current funds may only cover approx. 1 week of operations.`
                    });
                }
            } else {
                logger.warn("Prisma model 'bankAccount' is undefined in getBusinessAlerts");
            }
        } catch (error) {
            logger.error(`Error context [Bank Balance]: ${error.message}`);
        }

        // 5. AI Anomalies (Autonomous Agent Insights)
        try {
            if (prisma.aIAnomaly) {
                const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
                const recentAnomalies = await prisma.aIAnomaly.findMany({
                    where: {
                        companyId,
                        createdAt: { gte: yesterday },
                        severity: { in: ['HIGH', 'CRITICAL'] }
                    },
                    take: 3
                });

                for (const anomaly of recentAnomalies) {
                    alerts.push({
                        type: 'AI_ANOMALY',
                        severity: anomaly.severity,
                        message: anomaly.description
                    });
                }
            } else {
                logger.warn("Prisma model 'aIAnomaly' is undefined in getBusinessAlerts");
            }
        } catch (error) {
            logger.error(`Error context [AI Anomalies]: ${error.message}`);
        }

        return alerts;
    }
}
