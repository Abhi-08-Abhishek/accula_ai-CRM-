// src/services/reminder/MultiEntityReminderService.js
// Extends reminder system to support multiple entity types beyond invoices
// Entities: VendorBills (internal), Contracts, Documents with expiry dates

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { notifyInvoiceOverdue } from "../notification/notificationEventEmitter.js";

const logger = createLogger("MultiEntityReminderService");

// Configuration with environment fallbacks
const CONFIG = {
    BILL_REMINDER_DAYS_BEFORE: parseInt(process.env.BILL_REMINDER_DAYS_BEFORE || '3', 10),
    CONTRACT_REMINDER_DAYS_BEFORE: parseInt(process.env.CONTRACT_REMINDER_DAYS_BEFORE || '30', 10),
    DOCUMENT_REMINDER_DAYS_BEFORE: parseInt(process.env.DOCUMENT_REMINDER_DAYS_BEFORE || '14', 10),
};

/**
 * Get all upcoming vendor bill dues that need reminders
 * This is for INTERNAL reminders (to pay vendors on time)
 */
export async function getUpcomingVendorBillReminders(companyId, options = {}) {
    try {
        const daysAhead = options.daysAhead || CONFIG.BILL_REMINDER_DAYS_BEFORE;
        const includeOverdue = options.includeOverdue !== false;

        const now = new Date();
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + daysAhead);

        const whereCondition = {
            companyId,
            transactionType: 'Purchase',
            status: { notIn: ['Paid', 'Cancelled'] },
            dueDate: { lte: futureDate }
        };

        if (!includeOverdue) {
            whereCondition.dueDate.gte = now;
        }

        const bills = await prisma.vendorTransaction.findMany({
            where: whereCondition,
            include: {
                vendor: { select: { id: true, name: true } }
            },
            orderBy: { dueDate: 'asc' }
        });

        const result = bills.map(bill => {
            const dueDate = new Date(bill.dueDate);
            const daysUntilDue = Math.ceil((dueDate - now) / (1000 * 60 * 60 * 24));
            const isOverdue = daysUntilDue < 0;

            return {
                id: bill.id,
                billNumber: bill.referenceNumber,
                vendorId: bill.vendorId,
                vendorName: bill.vendor?.name,
                totalAmount: bill.totalAmount,
                dueDate: bill.dueDate,
                daysUntilDue,
                isOverdue,
                urgency: isOverdue ? 'critical' : (daysUntilDue <= 3 ? 'high' : 'normal'),
                reminderType: 'vendor_bill',
            };
        });

        return {
            success: true,
            count: result.length,
            data: result,
            overdueCount: result.filter(b => b.isOverdue).length,
            upcomingCount: result.filter(b => !b.isOverdue).length,
        };
    } catch (err) {
        logger.error("getUpcomingVendorBillReminders error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Get contracts nearing expiry
 */
export async function getContractExpiryReminders(companyId, options = {}) {
    try {
        const daysAhead = options.daysAhead || CONFIG.CONTRACT_REMINDER_DAYS_BEFORE;

        const now = new Date();
        const futureDate = new Date();
        futureDate.setDate(futureDate.getDate() + daysAhead);

        // Include items that expired in the last 7 days + upcoming ones
        const pastDate = new Date();
        pastDate.setDate(pastDate.getDate() - 7);

        const [vendorContracts, customerContracts] = await Promise.all([
            prisma.vendorContract.findMany({
                where: {
                    companyId,
                    status: 'Active',
                    endDate: { gte: pastDate, lte: futureDate }
                },
                include: { vendor: { select: { name: true } } }
            }).catch(() => []),
            prisma.customerContract.findMany({
                where: {
                    companyId,
                    status: 'Active',
                    endDate: { gte: pastDate, lte: futureDate }
                },
                include: { customer: { select: { name: true } } }
            }).catch(() => [])
        ]);

        const combined = [
            ...vendorContracts.map(c => ({
                id: c.id,
                contractNumber: c.contractNumber,
                title: c.title,
                partyName: c.vendor?.name || 'Unknown Vendor',
                endDate: c.endDate,
                type: 'Vendor'
            })),
            ...customerContracts.map(c => ({
                id: c.id,
                contractNumber: c.contractNumber,
                title: c.title,
                partyName: c.customer?.name || 'Unknown Customer',
                endDate: c.endDate,
                type: 'Customer'
            }))
        ];

        const result = combined.map(contract => {
            const endDate = new Date(contract.endDate);
            const daysUntilExpiry = Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));

            return {
                id: contract.id,
                contractNumber: contract.contractNumber,
                title: contract.title,
                vendorName: contract.partyName, // Front-end expects vendorName or similar
                endDate: contract.endDate,
                daysUntilExpiry,
                urgency: daysUntilExpiry <= 7 ? 'high' : 'normal',
                reminderType: 'contract_expiry',
                partyType: contract.type
            };
        });

        return {
            success: true,
            count: result.length,
            data: result.sort((a, b) => new Date(a.endDate).getTime() - new Date(b.endDate).getTime()),
        };
    } catch (err) {
        logger.error("getContractExpiryReminders error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Get consolidated reminder dashboard for all entity types
 */
export async function getConsolidatedReminderDashboard(companyId) {
    try {
        const [invoices, bills, contracts] = await Promise.all([
            getOverdueInvoiceReminders(companyId),
            getUpcomingVendorBillReminders(companyId),
            getContractExpiryReminders(companyId),
        ]);

        // Calculate totals
        const totalReminders =
            (invoices.success ? invoices.count : 0) +
            (bills.success ? bills.count : 0) +
            (contracts.success ? contracts.count : 0);

        const criticalCount =
            (invoices.success ? invoices.data.filter(i => i.urgency === 'critical').length : 0) +
            (bills.success ? bills.data.filter(b => b.urgency === 'critical').length : 0);

        return {
            success: true,
            summary: {
                total: totalReminders,
                critical: criticalCount,
                invoices: invoices.success ? invoices.count : 0,
                vendorBills: bills.success ? bills.count : 0,
                contracts: contracts.success ? contracts.count : 0,
            },
            invoices: invoices.success ? invoices.data.slice(0, 10) : [],
            vendorBills: bills.success ? bills.data.slice(0, 10) : [],
            contracts: contracts.success ? contracts.data.slice(0, 10) : [],
        };
    } catch (err) {
        logger.error("getConsolidatedReminderDashboard error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Get overdue invoice reminders (wrapper for consistency)
 */
async function getOverdueInvoiceReminders(companyId) {
    try {
        const now = new Date();

        const invoices = await prisma.invoice.findMany({
            where: {
                companyId,
                status: { in: ['Unpaid', 'PartiallyPaid', 'sent'] },
                dueDate: { lt: now }
            },
            include: {
                customer: { select: { id: true, name: true } }
            },
            orderBy: { dueDate: 'asc' },
            take: 50
        });

        const result = invoices.map(inv => {
            const dueDate = new Date(inv.dueDate);
            const daysOverdue = Math.floor((now - dueDate) / (1000 * 60 * 60 * 24));

            return {
                id: inv.id,
                invoiceNumber: inv.invoiceNumber,
                customerId: inv.customerId,
                customerName: inv.customer?.name,
                totalAmount: inv.totalAmount,
                balanceDue: inv.totalAmount - (inv.paidAmount || 0),
                dueDate: inv.dueDate,
                daysOverdue,
                urgency: daysOverdue > 14 ? 'critical' : (daysOverdue > 7 ? 'high' : 'normal'),
                reminderType: 'invoice_overdue',
            };
        });

        return {
            success: true,
            count: result.length,
            data: result,
        };
    } catch (err) {
        logger.error("getOverdueInvoiceReminders error:", err);
        return { success: false, message: err.message };
    }
}

/**
 * Create internal notification for vendor bill due
 */
export async function notifyVendorBillDue(companyId, bill) {
    try {
        // Create in-app notification for finance team
        await prisma.notification.create({
            data: {
                companyId,
                type: 'CUSTOM',
                title: 'Vendor Bill Due Soon',
                message: `Bill ${bill.billNumber} for ₹${bill.totalAmount?.toLocaleString()} to ${bill.vendorName} is due on ${new Date(bill.dueDate).toLocaleDateString()}.`,
                actionUrl: `/vendor-bills/${bill.id}`,
                actionLabel: 'View Bill',
                referenceType: 'VENDOR_BILL',
                referenceId: bill.id,
                priority: bill.urgency === 'critical' ? 'URGENT' : 'NORMAL',
            }
        });

        return { success: true };
    } catch (err) {
        logger.error("notifyVendorBillDue error:", err);
        return { success: false, message: err.message };
    }
}

export default {
    getUpcomingVendorBillReminders,
    getContractExpiryReminders,
    getConsolidatedReminderDashboard,
    notifyVendorBillDue,
    CONFIG,
};
