// src/services/banking/bankTransactionAutoService.js
// Service to auto-create bank transactions from payments
// Links the transaction to the payment for reconciliation

import prisma from '../../utils/prisma.js';
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("banking-auto-service");

/**
 * Auto-creates a bank transaction when a payment is recorded
 * Links the transaction to the payment for reconciliation
 */
class BankTransactionAutoService {

    /**
     * Create bank transaction from customer payment (Deposit)
     * Call this after Payment.create()
     */
    async createFromCustomerPayment(payment, companyId, tx = prisma) {
        try {
            // Find primary bank account for the company - STRICTLY
            const bankAccount = await this.getPrimaryBankAccount(companyId, tx);
            const amount = Math.abs(Number(payment.amount));

            if (!bankAccount) {
                console.warn(`[BankingAutoService] No active bank account found for company ${companyId}. Transaction skipped for payment ${payment.id}.`);
                return null;
            }

            if (isNaN(amount) || amount === 0) {
                console.warn(`[BankingAutoService] Invalid amount ${payment.amount} for payment ${payment.id}. Skipping.`);
                return null;
            }

            // --- DUPLICATE DETECTION ---
            const existing = await tx.bankTransaction.findFirst({
                where: {
                    companyId,
                    matchedType: 'payment',
                    matchedId: payment.id
                }
            });

            if (existing) {
                console.info(`[BankingAutoService] Transaction already exists for payment ${payment.id}. Skipping to avoid duplicates.`);
                return existing;
            }

            // Create deposit transaction
            const transaction = await tx.bankTransaction.create({
                data: {
                    bankAccountId: bankAccount.id,
                    companyId,
                    date: payment.completedAt || payment.paymentDate || new Date(),
                    description: `Customer Payment - ${payment.customerName || 'Customer'} - Inv: ${payment.invoice?.invoiceNumber || payment.invoiceId || 'N/A'}`,
                    reference: payment.gatewayPaymentId || payment.reference || payment.id,
                    type: 'Deposit',
                    amount: amount,
                    importedFrom: 'auto_customer_payment',
                    // Auto-reconcile since we know the source
                    isReconciled: true,
                    matchedType: 'payment',
                    matchedId: payment.id,
                    reconciledAt: new Date()
                }
            });

            // Update bank account balance
            await tx.bankAccount.update({
                where: { id: bankAccount.id, companyId }, // Multi-tenant safety
                data: {
                    currentBalance: { increment: transaction.amount },
                    lastSyncedAt: new Date()
                }
            });

            logger.info(`Created Deposit of ${transaction.amount} in Account ${bankAccount.accountName} for Company ${companyId}`);
            return transaction;
        } catch (error) {
            console.error(`[BankingAutoService] Failed to create bank txn for payment ${payment.id}:`, error.message);
            throw error; // Propagate error to trigger transaction rollback
        }
    }

    /**
     * Create bank transaction from vendor payment (Withdrawal)
     * Call this after VendorPayment.create() with status='Success'
     */
    async createFromVendorPayment(vendorPayment, companyId) {
        try {
            // Find primary bank account for the company - STICTLY
            const bankAccount = await this.getPrimaryBankAccount(companyId);
            if (!bankAccount) {
                console.warn(`[BankingAutoService] No primary bank account found for company ${companyId}. Vendor payment skipped.`);
                return null;
            }

            // --- DUPLICATE DETECTION ---
            const existing = await prisma.bankTransaction.findFirst({
                where: {
                    companyId,
                    matchedType: 'vendor_payment',
                    matchedId: vendorPayment.id
                }
            });

            if (existing) {
                console.info(`[BankingAutoService] Withdrawal already exists for vendor payment ${vendorPayment.id}. Skipping.`);
                return existing;
            }

            // Create withdrawal transaction
            const transaction = await prisma.bankTransaction.create({
                data: {
                    bankAccountId: bankAccount.id,
                    companyId,
                    date: vendorPayment.paymentDate || new Date(),
                    description: `Vendor Payment - ${vendorPayment.vendorName || vendorPayment.vendor?.name || 'Vendor'} - Ref: ${vendorPayment.referenceNumber || 'N/A'}`,
                    reference: vendorPayment.referenceNumber || vendorPayment.id,
                    type: 'Withdrawal',
                    amount: Math.abs(Number(vendorPayment.amount)),
                    importedFrom: 'auto_vendor_payment',
                    // Auto-reconcile since we know the source
                    isReconciled: true,
                    matchedType: 'vendor_payment',
                    matchedId: vendorPayment.id,
                    reconciledAt: new Date()
                }
            });

            // Update bank account balance
            await prisma.bankAccount.update({
                where: { id: bankAccount.id, companyId }, // Multi-tenant safety
                data: {
                    currentBalance: { decrement: transaction.amount },
                    lastSyncedAt: new Date()
                }
            });

            logger.info(`Created Withdrawal of ${transaction.amount} in Account ${bankAccount.accountName} for Company ${companyId}`);
            return transaction;
        } catch (error) {
            console.error(`[BankingAutoService] Failed to create bank txn for vendor payment ${vendorPayment.id}:`, error.message);
            return null; // Don't fail the payment if bank txn fails
        }
    }

    /**
     * Create bank transaction from expense (Withdrawal)
     */
    async createFromExpense(expense, companyId) {
        try {
            const bankAccount = await this.getPrimaryBankAccount(companyId);
            if (!bankAccount) {
                console.warn(`[BankingAutoService] No primary bank account found for company ${companyId}. Expense skipped.`);
                return null;
            }

            // --- DUPLICATE DETECTION ---
            const existing = await prisma.bankTransaction.findFirst({
                where: {
                    companyId,
                    matchedType: 'expense',
                    matchedId: expense.id
                }
            });

            if (existing) return existing;

            const transaction = await prisma.bankTransaction.create({
                data: {
                    bankAccountId: bankAccount.id,
                    companyId,
                    date: expense.expenseDate || expense.date || new Date(),
                    description: `Expense - ${expense.category || 'General'} - ${expense.description || expense.id}`,
                    reference: expense.reference || expense.id,
                    type: 'Withdrawal',
                    amount: Math.abs(Number(expense.amount)),
                    importedFrom: 'auto_expense',
                    isReconciled: true,
                    matchedType: 'expense',
                    matchedId: expense.id,
                    reconciledAt: new Date()
                }
            });

            await prisma.bankAccount.update({
                where: { id: bankAccount.id, companyId }, // Multi-tenant safety
                data: {
                    currentBalance: { decrement: transaction.amount },
                    lastSyncedAt: new Date()
                }
            });

            logger.info(`Created Expense Withdrawal of ${transaction.amount} for Company ${companyId}`);
            return transaction;
        } catch (error) {
            console.error(`[BankingAutoService] Failed to create bank txn for expense ${expense.id}:`, error.message);
            return null;
        }
    }

    /**
     * Create bank transaction from generic payout (Withdrawal)
     * e.g. RazorpayX Payout
     */
    async createFromPayout(payout, companyId) {
        try {
            const bankAccount = await this.getPrimaryBankAccount(companyId);
            if (!bankAccount) {
                console.warn(`[BankingAutoService] No primary bank account found for company ${companyId}. Payout skipped.`);
                return null;
            }

            // --- DUPLICATE DETECTION ---
            const existing = await prisma.bankTransaction.findFirst({
                where: {
                    companyId,
                    matchedType: 'payout',
                    matchedId: payout.id
                }
            });

            if (existing) return existing;

            const transaction = await prisma.bankTransaction.create({
                data: {
                    bankAccountId: bankAccount.id,
                    companyId,
                    date: payout.payoutDate || payout.date || new Date(),
                    description: `Payout - ${payout.purpose || 'General'} - ${payout.narration || payout.id}`,
                    reference: payout.referenceId || payout.id,
                    type: 'Withdrawal',
                    amount: Math.abs(Number(payout.amount)),
                    importedFrom: 'auto_payout',
                    isReconciled: true,
                    matchedType: 'payout',
                    matchedId: payout.id,
                    reconciledAt: new Date()
                }
            });

            await prisma.bankAccount.update({
                where: { id: bankAccount.id, companyId },
                data: {
                    currentBalance: { decrement: transaction.amount },
                    lastSyncedAt: new Date()
                }
            });

            logger.info(`Created Payout Withdrawal of ${transaction.amount} for Company ${companyId}`);
            return transaction;
        } catch (error) {
            console.error(`[BankingAutoService] Failed to create bank txn for payout ${payout.id}:`, error.message);
            return null;
        }
    }

    /**
 * Get the primary bank account for a company
 * STRICT: No fallback - require explicit bank account setup
 * Throws error if no account found (multi-tenant SaaS requirement)
 */
    async getPrimaryBankAccount(companyId, tx = prisma, throwIfMissing = true) {
        // Strictly find account marked as primary
        let account = await tx.bankAccount.findFirst({
            where: { companyId, isPrimary: true, isActive: true },
            orderBy: { createdAt: 'asc' }
        });

        // If no primary, check for any active account (but still require one to exist)
        if (!account) {
            account = await tx.bankAccount.findFirst({
                where: { companyId, isActive: true },
                orderBy: { createdAt: 'asc' }
            });
        }

        // STRICT: No fallback - require account setup for multi-tenant SaaS
        if (!account && throwIfMissing) {
            console.error(`[BankingAutoService] CRITICAL: No bank account found for company ${companyId}. Payment blocked.`);
            throw new Error('No bank account configured. Please set up a bank account in Settings → Banking before recording payments.');
        }

        return account;
    }
}

export default new BankTransactionAutoService();
