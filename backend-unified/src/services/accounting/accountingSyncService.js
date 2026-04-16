/**
 * Accounting Sync Service
 * Deep scans and auto-reconciles invoices, payments, and journal entries
 * Ensures data integrity between transaction records and GL accounts
 */

import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import doubleEntryService, { STANDARD_ACCOUNTS } from '../accounting/doubleEntryService.js';

const logger = createLogger('accountingSyncService');

class AccountingSyncService {
    /**
     * Deep scan and synchronize all accounting data for a company
     * Creates missing journal entries and updates account balances
     */
    async deepScanAndSync(companyId, options = {}) {
        const { dryRun = false } = options;

        logger.info(`Starting deep scan for company ${companyId} (dryRun: ${dryRun})`);

        const results = {
            invoicesScanned: 0,
            invoicesMissingJE: 0,
            journalEntriesCreated: 0,
            paymentsScanned: 0,
            paymentsMissingJE: 0,
            vendorPaymentsScanned: 0,
            vendorPaymentsMissingJE: 0,
            accountsRecalculated: 0,
            errors: []
        };

        try {
            // 1. Sync missing invoice journal entries
            await this.syncInvoiceJournalEntries(companyId, results, dryRun);

            // 2. Sync missing customer payment journal entries
            await this.syncCustomerPaymentJournalEntries(companyId, results, dryRun);

            // 3. Sync missing vendor payment journal entries
            await this.syncVendorPaymentJournalEntries(companyId, results, dryRun);

            // 4. Recalculate account balances from journal entries
            if (!dryRun) {
                await this.recalculateAccountBalances(companyId, results);
            }

            logger.info(`Deep scan complete for company ${companyId}:`, results);
            return { success: true, ...results };
        } catch (error) {
            logger.error(`Deep scan failed for company ${companyId}:`, error);
            results.errors.push(error.message);
            return { success: false, ...results };
        }
    }

    /**
     * Scan invoices and create missing journal entries
     */
    async syncInvoiceJournalEntries(companyId, results, dryRun) {
        // Get all invoices (non-draft) that should have journal entries
        const invoices = await prisma.invoice.findMany({
            where: {
                companyId,
                status: { notIn: ['draft'] }
            },
            include: {
                customer: { select: { name: true } }
            }
        });

        results.invoicesScanned = invoices.length;

        for (const invoice of invoices) {
            // Skip Proforma Invoices (non-accounting documents)
            if (invoice.invoiceNumber.startsWith('PI-')) {
                continue;
            }

            // Check if journal entry exists for this invoice
            const existingJE = await prisma.journalEntry.findFirst({
                where: {
                    companyId,
                    entryType: 'invoice',
                    reference: invoice.invoiceNumber
                }
            });

            if (!existingJE) {
                results.invoicesMissingJE++;

                if (!dryRun) {
                    try {
                        await doubleEntryService.createSalesInvoiceEntry(invoice, companyId);
                        results.journalEntriesCreated++;
                        logger.info(`Created JE for invoice ${invoice.invoiceNumber}`);
                    } catch (err) {
                        const errorMsg = err instanceof Error ? err.message : String(err);
                        logger.error(`Failed to create JE for invoice ${invoice.invoiceNumber}: ${errorMsg}`);
                        // Log full error and invoice for internal debugging
                        console.error(`[SYNC_ERROR] ${invoice.invoiceNumber}:`, {
                            error: errorMsg,
                            invoice: {
                                id: invoice.id,
                                number: invoice.invoiceNumber,
                                total: invoice.totalAmount,
                                subTotal: invoice.subTotal,
                                cgst: invoice.cgst,
                                sgst: invoice.sgst,
                                igst: invoice.igst
                            },
                            stack: err instanceof Error ? err.stack : undefined
                        });
                        results.errors.push(`Invoice ${invoice.invoiceNumber}: ${errorMsg}`);
                    }
                }
            }
        }
    }

    /**
     * Scan customer payments and create missing journal entries
     */
    async syncCustomerPaymentJournalEntries(companyId, results, dryRun) {
        const payments = await prisma.payment.findMany({
            where: {
                companyId,
                status: 'Success'
            },
            include: {
                customer: { select: { name: true } },
                invoice: { select: { invoiceNumber: true } }
            }
        });

        results.paymentsScanned = payments.length;

        for (const payment of payments) {
            const reference = `PAY-${payment.gatewayPaymentId || payment.id}`;

            const existingJE = await prisma.journalEntry.findFirst({
                where: {
                    companyId,
                    entryType: 'payment',
                    reference
                }
            });

            if (!existingJE) {
                results.paymentsMissingJE++;

                if (!dryRun) {
                    try {
                        await doubleEntryService.createCustomerPaymentEntry(
                            { ...payment, customerName: payment.customer?.name },
                            companyId,
                            'SYNC_SERVICE'
                        );
                        results.journalEntriesCreated++;
                        logger.info(`Created JE for payment ${payment.id}`);
                    } catch (err) {
                        logger.error(`Failed to create JE for payment ${payment.id}:`, err.message);
                        results.errors.push(`Payment ${payment.id}: ${err.message}`);
                    }
                }
            }
        }
    }

    /**
     * Scan vendor payments and create missing journal entries
     */
    async syncVendorPaymentJournalEntries(companyId, results, dryRun) {
        const vendorPayments = await prisma.vendorPayment.findMany({
            where: {
                companyId,
                status: { in: ['Success', 'Approved'] }
            },
            include: {
                vendor: { select: { name: true } }
            }
        });

        results.vendorPaymentsScanned = vendorPayments.length;

        for (const payment of vendorPayments) {
            const reference = `VPAY-${payment.referenceNumber || payment.id}`;

            const existingJE = await prisma.journalEntry.findFirst({
                where: {
                    companyId,
                    entryType: 'vendor_payment',
                    reference
                }
            });

            if (!existingJE) {
                results.vendorPaymentsMissingJE++;

                if (!dryRun) {
                    try {
                        await doubleEntryService.createVendorPaymentEntry(
                            { ...payment, vendorName: payment.vendor?.name },
                            companyId
                        );
                        results.journalEntriesCreated++;
                        logger.info(`Created JE for vendor payment ${payment.id}`);
                    } catch (err) {
                        logger.error(`Failed to create JE for vendor payment ${payment.id}:`, err.message);
                        results.errors.push(`VendorPayment ${payment.id}: ${err.message}`);
                    }
                }
            }
        }
    }

    /**
     * Recalculate all account balances from journal entries
     */
    async recalculateAccountBalances(companyId, results) {
        const accounts = await prisma.account.findMany({
            where: { companyId }
        });

        for (const account of accounts) {
            // Get all journal entries affecting this account
            const entries = await prisma.journalEntry.findMany({
                where: {
                    companyId,
                    OR: [
                        { debitAccountId: account.id },
                        { creditAccountId: account.id }
                    ]
                }
            });

            // Calculate balance based on account type
            let balance = 0;
            const isDebitNormal = ['Asset', 'Expense', 'Receivable', 'Bank', 'Cash'].includes(account.type);

            for (const entry of entries) {
                const amount = Number(entry.amount) || 0;
                const isDebit = entry.debitAccountId === account.id;

                if (isDebitNormal) {
                    balance += isDebit ? amount : -amount;
                } else {
                    balance += isDebit ? -amount : amount;
                }
            }

            // Update account balance
            await prisma.account.update({
                where: { id: account.id },
                data: { balance }
            });

            results.accountsRecalculated++;
        }

        logger.info(`Recalculated ${results.accountsRecalculated} account balances for company ${companyId}`);
    }

    /**
     * Quick check for data integrity issues
     */
    async healthCheck(companyId) {
        const [
            totalInvoices,
            invoicesWithJE,
            totalPayments,
            paymentsWithJE,
            incomeAccounts,
            expenseAccounts
        ] = await Promise.all([
            prisma.invoice.count({ where: { companyId, status: { notIn: ['draft'] } } }),
            prisma.journalEntry.count({ where: { companyId, entryType: 'invoice' } }),
            prisma.payment.count({ where: { companyId, status: 'Success' } }),
            prisma.journalEntry.count({ where: { companyId, entryType: 'payment' } }),
            prisma.account.findMany({ where: { companyId, type: 'Income' }, select: { balance: true } }),
            prisma.account.findMany({ where: { companyId, type: 'Expense' }, select: { balance: true } })
        ]);

        const totalIncome = incomeAccounts.reduce((sum, a) => sum + Number(a.balance), 0);
        const totalExpense = expenseAccounts.reduce((sum, a) => sum + Number(a.balance), 0);

        return {
            invoices: { total: totalInvoices, withJournalEntry: invoicesWithJE, missing: totalInvoices - invoicesWithJE },
            payments: { total: totalPayments, withJournalEntry: paymentsWithJE, missing: totalPayments - paymentsWithJE },
            accountBalances: { totalIncome, totalExpense, netProfit: totalIncome - totalExpense },
            needsSync: (totalInvoices - invoicesWithJE) > 0 || (totalPayments - paymentsWithJE) > 0
        };
    }
}

export const accountingSyncService = new AccountingSyncService();
export default accountingSyncService;
