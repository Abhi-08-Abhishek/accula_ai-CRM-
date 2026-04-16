import prisma from "../../utils/prisma.js";
import { doubleEntryService } from "../../services/accounting/doubleEntryService.js";
import { createLogger } from "../../common/middleware/logger.js";
import { bankRuleService } from "../../services/banking/bankRuleService.js";
import aiReconciliationEngine from "../../services/banking/aiReconciliationEngine.js";

const logger = createLogger('bank-reconciliation');

/**
 * Helper to get human-readable category for bank transactions
 */
const getCategoryLabel = (matchedType) => {
    if (!matchedType) return 'Uncategorized';

    const labels = {
        'payment': 'Customer Payment',
        'vendor_payment': 'Vendor Payment',
        'expense': 'Expense',
        'bill': 'Bill Payment',
        'manual': 'Manual Reconciliation',
        'payout': 'Payout'
    };

    return labels[matchedType] || matchedType.charAt(0).toUpperCase() + matchedType.slice(1).replace(/_/g, ' ');
};

// ============================================
// BANK ACCOUNT CRUD
// ============================================

// Get all bank accounts for company
export const getAllBankAccounts = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const accounts = await prisma.bankAccount.findMany({
            where: { companyId },
            orderBy: { createdAt: 'desc' },
            include: {
                _count: { select: { transactions: true } }
            }
        });

        // Calculate unreconciled count for each account
        const accountsWithStats = await Promise.all(accounts.map(async (acc) => {
            const unreconciledCount = await prisma.bankTransaction.count({
                where: { bankAccountId: acc.id, isReconciled: false }
            });
            return { ...acc, unreconciledCount };
        }));

        return res.json({ success: true, accounts: accountsWithStats });
    } catch (err) {
        console.error("Error fetching bank accounts:", err);
        return res.status(500).json({ success: false, message: "Failed to fetch bank accounts" });
    }
};

// Create bank account
export const createBankAccount = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { accountName, bankName, accountNumber, ifscCode, accountType, openingBalance = 0 } = req.body;

        if (!accountName || !bankName || !accountNumber) {
            return res.status(400).json({ success: false, message: "Account name, bank name, and account number are required" });
        }

        // STRICT: Only ONE bank account allowed per company (multi-tenant SaaS)
        const existingAccount = await prisma.bankAccount.findFirst({
            where: { companyId }
        });

        if (existingAccount) {
            return res.status(400).json({
                success: false,
                message: "Only one bank account is allowed per company. Please update the existing account instead.",
                errorType: "SINGLE_ACCOUNT_LIMIT",
                existingAccountId: existingAccount.id
            });
        }

        // First account is always primary
        const account = await prisma.bankAccount.create({
            data: {
                companyId,
                accountName,
                bankName,
                accountNumber,
                ifscCode,
                accountType: accountType || 'Savings',
                openingBalance: Number(openingBalance) || 0,
                currentBalance: Number(openingBalance) || 0,
                isPrimary: true // Always primary since only one allowed
            }
        });

        return res.status(201).json({ success: true, message: "Bank account created", account });
    } catch (err) {
        console.error("Error creating bank account:", err);
        if (err.code === 'P2002') {
            return res.status(400).json({ success: false, message: "An account with this number already exists" });
        }
        return res.status(500).json({ success: false, message: "Failed to create bank account" });
    }
};

// Update bank account
export const updateBankAccount = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { accountName, bankName, ifscCode, accountType, isPrimary, isActive } = req.body;

        const existing = await prisma.bankAccount.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        if (isPrimary && !existing.isPrimary) {
            await prisma.bankAccount.updateMany({
                where: { companyId, isPrimary: true },
                data: { isPrimary: false }
            });
        }

        const account = await prisma.bankAccount.update({
            where: { id },
            data: {
                ...(accountName && { accountName }),
                ...(bankName && { bankName }),
                ...(ifscCode !== undefined && { ifscCode }),
                ...(accountType && { accountType }),
                ...(isPrimary !== undefined && { isPrimary }),
                ...(isActive !== undefined && { isActive })
            }
        });

        return res.json({ success: true, message: "Bank account updated", account });
    } catch (err) {
        console.error("Error updating bank account:", err);
        return res.status(500).json({ success: false, message: "Failed to update bank account" });
    }
};

// Delete bank account
export const deleteBankAccount = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.bankAccount.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        await prisma.bankAccount.delete({ where: { id } });

        return res.json({ success: true, message: "Bank account deleted" });
    } catch (err) {
        console.error("Error deleting bank account:", err);
        return res.status(500).json({ success: false, message: "Failed to delete bank account" });
    }
};

// ============================================
// BANK TRANSACTIONS
// ============================================

// Get transactions for a bank account
export const getAccountTransactions = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { accountId } = req.params;
        const { page = 1, limit = 50, status, from, to } = req.query;

        // Verify account belongs to company
        const account = await prisma.bankAccount.findFirst({
            where: { id: accountId, companyId }
        });

        if (!account) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        const where = { bankAccountId: accountId };
        if (status === 'reconciled') where.isReconciled = true;
        if (status === 'unreconciled') where.isReconciled = false;
        if (from) where.date = { ...where.date, gte: new Date(from) };
        if (to) where.date = { ...where.date, lte: new Date(to) };

        const [transactions, total] = await Promise.all([
            prisma.bankTransaction.findMany({
                where,
                orderBy: { date: 'desc' },
                skip: (Number(page) - 1) * Number(limit),
                take: Number(limit)
            }),
            prisma.bankTransaction.count({ where })
        ]);

        // Map categories for frontend display
        const mappedTransactions = transactions.map(t => ({
            ...t,
            category: getCategoryLabel(t.matchedType)
        }));

        const stats = {
            totalDeposits: await prisma.bankTransaction.aggregate({
                where: { bankAccountId: accountId, type: 'Deposit' },
                _sum: { amount: true }
            }).then(r => r._sum.amount || 0),
            totalWithdrawals: await prisma.bankTransaction.aggregate({
                where: { bankAccountId: accountId, type: 'Withdrawal' },
                _sum: { amount: true }
            }).then(r => r._sum.amount || 0),
            unreconciledCount: await prisma.bankTransaction.count({
                where: { bankAccountId: accountId, isReconciled: false }
            })
        };

        return res.json({ success: true, transactions: mappedTransactions, total, page: Number(page), limit: Number(limit), account, stats });
    } catch (err) {
        console.error("Error fetching transactions:", err);
        return res.status(500).json({ success: false, message: "Failed to fetch transactions" });
    }
};

// Add manual transaction
export const addTransaction = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { accountId } = req.params;
        const { date, description, reference, type, amount } = req.body;

        if (!date || !description || !type || !amount) {
            return res.status(400).json({ success: false, message: "Date, description, type, and amount are required" });
        }

        const account = await prisma.bankAccount.findFirst({
            where: { id: accountId, companyId }
        });

        if (!account) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        const transaction = await prisma.bankTransaction.create({
            data: {
                bankAccountId: accountId,
                companyId,
                date: new Date(date),
                description,
                reference,
                type,
                amount: Number(amount),
                importedFrom: 'manual'
            }
        });

        // Update account balance
        const balanceChange = type === 'Deposit' ? Number(amount) : -Number(amount);
        await prisma.bankAccount.update({
            where: { id: accountId },
            data: { currentBalance: { increment: balanceChange } }
        });

        return res.status(201).json({ success: true, message: "Transaction added", transaction });
    } catch (err) {
        console.error("Error adding transaction:", err);
        return res.status(500).json({ success: false, message: "Failed to add transaction" });
    }
};

// Delete a transaction
export const deleteTransaction = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { transactionId } = req.params;

        // Find the transaction and verify ownership
        const transaction = await prisma.bankTransaction.findFirst({
            where: { id: transactionId },
            include: { bankAccount: true }
        });

        if (!transaction) {
            return res.status(404).json({ success: false, message: "Transaction not found" });
        }

        if (transaction.bankAccount.companyId !== companyId) {
            return res.status(403).json({ success: false, message: "Access denied" });
        }

        // Reverse the balance change before deleting
        const balanceChange = transaction.type === 'Deposit' ? -transaction.amount : transaction.amount;
        await prisma.bankAccount.update({
            where: { id: transaction.bankAccountId },
            data: { currentBalance: { increment: balanceChange } }
        });

        // Delete the transaction
        await prisma.bankTransaction.delete({
            where: { id: transactionId }
        });

        return res.json({ success: true, message: "Transaction deleted" });
    } catch (err) {
        console.error("Error deleting transaction:", err);
        return res.status(500).json({ success: false, message: "Failed to delete transaction" });
    }
};

// Update a transaction
export const updateTransaction = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { transactionId } = req.params;
        const { description, reference, category } = req.body;

        // Find the transaction and verify ownership
        const transaction = await prisma.bankTransaction.findFirst({
            where: { id: transactionId },
            include: { bankAccount: true }
        });

        if (!transaction) {
            return res.status(404).json({ success: false, message: "Transaction not found" });
        }

        if (transaction.bankAccount.companyId !== companyId) {
            return res.status(403).json({ success: false, message: "Access denied" });
        }

        const updated = await prisma.bankTransaction.update({
            where: { id: transactionId },
            data: {
                ...(description && { description }),
                ...(reference !== undefined && { reference }),
                ...(category && { category })
            }
        });

        return res.json({ success: true, message: "Transaction updated", transaction: updated });
    } catch (err) {
        console.error("Error updating transaction:", err);
        return res.status(500).json({ success: false, message: "Failed to update transaction" });
    }
};

// Import transactions from CSV
export const importTransactions = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { accountId } = req.params;
        const { transactions: txns } = req.body;

        if (!Array.isArray(txns) || txns.length === 0) {
            return res.status(400).json({ success: false, message: "Transactions array required" });
        }

        const account = await prisma.bankAccount.findFirst({
            where: { id: accountId, companyId }
        });

        if (!account) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        let totalDeposits = 0;
        let totalWithdrawals = 0;
        let skippedCount = 0;

        // Pre-validate and filter transactions
        const validTxns = txns.filter(t => {
            const amt = Number(t.amount);
            const date = new Date(t.date);
            if (isNaN(amt) || amt === 0 || isNaN(date.getTime())) {
                skippedCount++;
                return false;
            }
            return true;
        });

        if (validTxns.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid transactions to import",
                skipped: skippedCount
            });
        }

        const created = await prisma.bankTransaction.createMany({
            data: validTxns.map(t => {
                const amt = Math.abs(Number(t.amount));
                const txnDate = new Date(t.date);
                const type = t.type || (Number(t.amount) >= 0 ? 'Deposit' : 'Withdrawal');
                if (type === 'Deposit') totalDeposits += amt;
                else totalWithdrawals += amt;

                return {
                    bankAccountId: accountId,
                    companyId,
                    date: txnDate,
                    description: t.description || `Imported ${txnDate.toISOString().split('T')[0]}`,
                    reference: t.reference,
                    type,
                    amount: amt,
                    importedFrom: 'csv',
                    externalRef: t.externalRef
                };
            }),
            skipDuplicates: true
        });

        // Update account balance
        const netChange = totalDeposits - totalWithdrawals;
        await prisma.bankAccount.update({
            where: { id: accountId },
            data: { currentBalance: { increment: netChange } }
        });

        return res.json({
            success: true,
            message: `Imported ${created.count} transactions` + (skippedCount > 0 ? `, skipped ${skippedCount} invalid` : ''),
            count: created.count,
            skipped: skippedCount,
            totalDeposits,
            totalWithdrawals
        });
    } catch (err) {
        console.error("Error importing transactions:", err);
        return res.status(500).json({ success: false, message: "Failed to import transactions", error: err.message });
    }
};

// ============================================
// RECONCILIATION
// ============================================

// Get unreconciled transactions with suggested matches
export const getUnreconciledWithMatches = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { accountId } = req.params;

        const account = await prisma.bankAccount.findFirst({
            where: { id: accountId, companyId }
        });

        if (!account) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        // Get unreconciled transactions
        const unreconciled = await prisma.bankTransaction.findMany({
            where: { bankAccountId: accountId, isReconciled: false },
            orderBy: { date: 'desc' }
        });

        // Find potential matches for each transaction
        const withMatches = await Promise.all(unreconciled.map(async (txn) => {
            const matches = [];
            const tolerance = 0.01; // 1% variance allowed
            const minAmt = txn.amount * (1 - tolerance);
            const maxAmt = txn.amount * (1 + tolerance);

            if (txn.type === 'Deposit') {
                // Look for matching payments (money in)
                const payments = await prisma.payment.findMany({
                    where: {
                        companyId,
                        amount: { gte: minAmt, lte: maxAmt },
                        completedAt: {
                            gte: new Date(txn.date.getTime() - 3 * 24 * 60 * 60 * 1000), // ±3 days
                            lte: new Date(txn.date.getTime() + 3 * 24 * 60 * 60 * 1000)
                        }
                    },
                    include: { invoice: { select: { invoiceNumber: true } } },
                    take: 5
                });
                payments.forEach(p => matches.push({
                    type: 'payment',
                    id: p.id,
                    amount: p.amount,
                    date: p.completedAt || p.initiatedAt,
                    reference: p.invoice?.invoiceNumber || p.gatewayPaymentId,
                    confidence: Math.abs(p.amount - txn.amount) < 0.01 ? 'high' : 'medium'
                }));
            } else {
                // Look for matching expenses (money out)
                const expenses = await prisma.expense.findMany({
                    where: {
                        companyId,
                        totalAmount: { gte: minAmt, lte: maxAmt },
                        date: {
                            gte: new Date(txn.date.getTime() - 3 * 24 * 60 * 60 * 1000),
                            lte: new Date(txn.date.getTime() + 3 * 24 * 60 * 60 * 1000)
                        }
                    },
                    include: { category: { select: { name: true } } },
                    take: 5
                });
                expenses.forEach(e => matches.push({
                    type: 'expense',
                    id: e.id,
                    amount: e.totalAmount,
                    date: e.date,
                    reference: e.invoiceNumber || e.category?.name,
                    confidence: Math.abs(e.totalAmount - txn.amount) < 0.01 ? 'high' : 'medium'
                }));

                // Also look for matching vendor payments (for RazorpayX payouts)
                const vendorPayments = await prisma.vendorPayment.findMany({
                    where: {
                        companyId,
                        amount: { gte: minAmt, lte: maxAmt },
                        status: 'Success',
                        paymentDate: {
                            gte: new Date(txn.date.getTime() - 3 * 24 * 60 * 60 * 1000),
                            lte: new Date(txn.date.getTime() + 3 * 24 * 60 * 60 * 1000)
                        }
                    },
                    include: { vendor: { select: { name: true } } },
                    take: 5
                });
                vendorPayments.forEach(vp => matches.push({
                    type: 'vendor_payment',
                    id: vp.id,
                    amount: vp.amount,
                    date: vp.paymentDate,
                    reference: vp.referenceNumber || vp.vendor?.name,
                    confidence: Math.abs(vp.amount - txn.amount) < 0.01 ? 'high' : 'medium'
                }));
            }

            return {
                ...txn,
                category: getCategoryLabel(txn.matchedType),
                suggestedMatches: matches
            };
        }));

        return res.json({ success: true, transactions: withMatches, account });
    } catch (err) {
        console.error("Error getting unreconciled:", err);
        return res.status(500).json({ success: false, message: "Failed to get unreconciled transactions" });
    }
};

// Reconcile a transaction (match with entity)
export const reconcileTransaction = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { transactionId } = req.params;
        const { matchedType, matchedId, tdsAmount = 0, projectId = null } = req.body;

        const txn = await prisma.bankTransaction.findFirst({
            where: { id: transactionId, companyId },
            include: { bankAccount: true }
        });

        if (!txn) {
            return res.status(404).json({ success: false, message: "Transaction not found" });
        }

        // --- Execute Reconciliation in Transaction ---
        const result = await prisma.$transaction(async (tx) => {
            // 1. Fetch the matched entity for accounting
            let matchedEntity = null;
            if (matchedId && matchedType) {
                switch (matchedType) {
                    case 'payment':
                        matchedEntity = await tx.payment.findUnique({ where: { id: matchedId } });
                        break;
                    case 'expense':
                        matchedEntity = await tx.expense.findUnique({ where: { id: matchedId } });
                        break;
                    case 'vendor_payment':
                        matchedEntity = await tx.vendorPayment.findUnique({ where: { id: matchedId } });
                        break;
                    case 'bill':
                        matchedEntity = await tx.bill.findUnique({ where: { id: matchedId } });
                        break;
                }
            }

            // 2. Create Journal Entry (Double Entry Accounting)
            if (matchedEntity) {
                // If it's a payment or vendor_payment, a journal entry already exists (DR Bank, CR AR/AP)
                // We only need to create a reconciliation entry if matching directly to an Invoice, Bill or Expense
                // that hasn't been paid yet in the system.
                const alreadyHasEntry = ['payment', 'vendor_payment'].includes(matchedType);

                if (!alreadyHasEntry) {
                    await doubleEntryService.createReconciliationEntry({
                        companyId,
                        bankTransaction: txn,
                        matchedEntity,
                        matchedType,
                        tdsAmount: Number(tdsAmount) || 0,
                        projectId,
                        userId: userId || employeeId
                    });
                }
            }

            // 3. Update Bank Transaction status
            const updated = await tx.bankTransaction.update({
                where: { id: transactionId },
                data: {
                    isReconciled: true,
                    reconciledAt: new Date(),
                    reconciledById: userId || employeeId,
                    matchedType: matchedType || null,
                    matchedId: matchedId || null,
                    projectId: projectId || null,
                    tdsAmount: Number(tdsAmount) || 0
                }
            });

            return updated;
        });

        return res.json({ success: true, message: "Transaction reconciled with accounting entries", transaction: result });
    } catch (err) {
        console.error("Error reconciling transaction:", err);
        return res.status(500).json({ success: false, message: "Failed to reconcile transaction" });
    }
};

// Unreconcile a transaction
export const unreconcileTransaction = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { transactionId } = req.params;

        const txn = await prisma.bankTransaction.findFirst({
            where: { id: transactionId, companyId }
        });

        if (!txn) {
            return res.status(404).json({ success: false, message: "Transaction not found" });
        }

        const updated = await prisma.bankTransaction.update({
            where: { id: transactionId },
            data: {
                isReconciled: false,
                reconciledAt: null,
                reconciledById: null,
                matchedType: null,
                matchedId: null
            }
        });

        return res.json({ success: true, message: "Transaction unreconciled", transaction: updated });
    } catch (err) {
        console.error("Error unreconciling transaction:", err);
        return res.status(500).json({ success: false, message: "Failed to unreconcile transaction" });
    }
};

// Get reconciliation summary
export const getReconciliationSummary = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { accountId } = req.params;

        const account = await prisma.bankAccount.findFirst({
            where: { id: accountId, companyId }
        });

        if (!account) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        const [totalTxns, reconciledTxns, depositsSum, withdrawalsSum] = await Promise.all([
            prisma.bankTransaction.count({ where: { bankAccountId: accountId } }),
            prisma.bankTransaction.count({ where: { bankAccountId: accountId, isReconciled: true } }),
            prisma.bankTransaction.aggregate({
                where: { bankAccountId: accountId, type: 'Deposit' },
                _sum: { amount: true }
            }),
            prisma.bankTransaction.aggregate({
                where: { bankAccountId: accountId, type: 'Withdrawal' },
                _sum: { amount: true }
            })
        ]);

        return res.json({
            success: true,
            summary: {
                account,
                totalTransactions: totalTxns,
                reconciledCount: reconciledTxns,
                unreconciledCount: totalTxns - reconciledTxns,
                reconciliationRate: totalTxns > 0 ? ((reconciledTxns / totalTxns) * 100).toFixed(1) : 0,
                totalDeposits: depositsSum._sum.amount || 0,
                totalWithdrawals: withdrawalsSum._sum.amount || 0,
                calculatedBalance: account.openingBalance + (depositsSum._sum.amount || 0) - (withdrawalsSum._sum.amount || 0),
                currentBalance: account.currentBalance
            }
        });
    } catch (err) {
        console.error("Error getting reconciliation summary:", err);
        return res.status(500).json({ success: false, message: "Failed to get summary" });
    }
};

// ============================================
// BATCH OPERATIONS & ADVANCED FEATURES
// ============================================

// Batch reconcile multiple transactions
export const batchReconcile = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { transactionIds } = req.body;

        if (!Array.isArray(transactionIds) || transactionIds.length === 0) {
            return res.status(400).json({ success: false, message: "Transaction IDs required" });
        }

        // Verify all transactions belong to company
        const transactions = await prisma.bankTransaction.findMany({
            where: {
                id: { in: transactionIds },
                companyId, // TENANT ISOLATION
                isReconciled: false
            }
        });

        if (transactions.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid unreconciled transactions found"
            });
        }

        // Only reconcile transactions that were found and belong to company
        const validIds = transactions.map(t => t.id);

        const result = await prisma.bankTransaction.updateMany({
            where: {
                id: { in: validIds },
                companyId // CRITICAL: Always include for multi-tenant
            },
            data: {
                isReconciled: true,
                reconciledAt: new Date(),
                reconciledById: userId || employeeId
            }
        });

        return res.json({
            success: true,
            message: `${result.count} transactions reconciled`,
            data: {
                requested: transactionIds.length,
                reconciled: result.count,
                skipped: transactionIds.length - result.count
            }
        });
    } catch (err) {
        console.error("Error batch reconciling:", err);
        return res.status(500).json({ success: false, message: "Failed to batch reconcile" });
    }
};

// Import transactions with duplicate detection
export const importTransactionsWithDupeCheck = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { accountId } = req.params;
        const { transactions: txns, skipDuplicates = true } = req.body;

        if (!Array.isArray(txns) || txns.length === 0) {
            return res.status(400).json({ success: false, message: "Transactions array required" });
        }

        const account = await prisma.bankAccount.findFirst({
            where: { id: accountId, companyId } // TENANT ISOLATION
        });

        if (!account) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        const results = { imported: [], duplicates: [], errors: [] };
        let totalDeposits = 0;
        let totalWithdrawals = 0;

        for (const txn of txns) {
            // Generate hash for duplicate detection (date + amount + first 50 chars of description)
            const descHash = (txn.description || '').substring(0, 50).toLowerCase().trim();
            const dateStr = new Date(txn.date).toISOString().split('T')[0];
            const hash = `${dateStr}|${Math.abs(Number(txn.amount))}|${descHash}`;

            // Check for existing transaction with same hash
            const existing = await prisma.bankTransaction.findFirst({
                where: {
                    bankAccountId: accountId,
                    companyId,
                    OR: [
                        { externalRef: txn.externalRef || undefined },
                        {
                            date: new Date(txn.date),
                            amount: Math.abs(Number(txn.amount)),
                            description: { contains: descHash.substring(0, 50), mode: 'insensitive' }
                        }
                    ]
                }
            });

            if (existing) {
                results.duplicates.push({
                    ...txn,
                    existingId: existing.id,
                    reason: 'Duplicate detected by date/amount/description match'
                });
                continue;
            }

            // Create transaction
            try {
                const amt = Math.abs(Number(txn.amount));
                if (isNaN(amt) || amt <= 0) {
                    results.errors.push({ ...txn, error: 'Invalid or zero amount' });
                    continue;
                }

                const txnDate = new Date(txn.date);
                if (isNaN(txnDate.getTime())) {
                    results.errors.push({ ...txn, error: 'Invalid date' });
                    continue;
                }

                const type = txn.type || (Number(txn.amount) >= 0 ? 'Deposit' : 'Withdrawal');

                if (type === 'Deposit') totalDeposits += amt;
                else totalWithdrawals += amt;

                const created = await prisma.bankTransaction.create({
                    data: {
                        bankAccountId: accountId,
                        companyId,
                        date: txnDate,
                        description: txn.description || `Imported ${txnDate.toISOString().split('T')[0]}`,
                        reference: txn.reference,
                        type,
                        amount: amt,
                        importedFrom: 'csv_with_dupe_check',
                        externalRef: txn.externalRef
                    }
                });
                results.imported.push(created);
            } catch (createErr) {
                results.errors.push({ ...txn, error: createErr.message });
            }
        }

        // Update account balance
        const netChange = totalDeposits - totalWithdrawals;
        if (results.imported.length > 0) {
            await prisma.bankAccount.update({
                where: { id: accountId },
                data: { currentBalance: { increment: netChange } }
            });
        }

        return res.json({
            success: true,
            message: `Import complete: ${results.imported.length} imported, ${results.duplicates.length} duplicates skipped`,
            data: {
                imported: results.imported.length,
                duplicates: results.duplicates.length,
                errors: results.errors.length,
                totalDeposits,
                totalWithdrawals,
                netChange,
                details: {
                    importedIds: results.imported.map(t => t.id),
                    duplicateDetails: results.duplicates,
                    errorDetails: results.errors
                }
            }
        });
    } catch (err) {
        console.error("Error importing with dupe check:", err);
        return res.status(500).json({ success: false, message: "Failed to import transactions" });
    }
};

// Verify balance against bank statement
export const verifyBalance = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { accountId } = req.params;
        const { statementBalance, statementDate } = req.body;

        if (statementBalance === undefined || !statementDate) {
            return res.status(400).json({
                success: false,
                message: "Statement balance and date are required"
            });
        }

        const account = await prisma.bankAccount.findFirst({
            where: { id: accountId, companyId } // TENANT ISOLATION
        });

        if (!account) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        const asOfDate = new Date(statementDate);
        asOfDate.setHours(23, 59, 59, 999);

        // Calculate book balance as of statement date
        const [deposits, withdrawals] = await Promise.all([
            prisma.bankTransaction.aggregate({
                where: {
                    bankAccountId: accountId,
                    companyId,
                    type: 'Deposit',
                    date: { lte: asOfDate }
                },
                _sum: { amount: true }
            }),
            prisma.bankTransaction.aggregate({
                where: {
                    bankAccountId: accountId,
                    companyId,
                    type: 'Withdrawal',
                    date: { lte: asOfDate }
                },
                _sum: { amount: true }
            })
        ]);

        const bookBalance = account.openingBalance
            + (deposits._sum.amount || 0)
            - (withdrawals._sum.amount || 0);

        const difference = Number(statementBalance) - bookBalance;

        // Get unreconciled items that might explain the difference
        const unreconciledItems = await prisma.bankTransaction.findMany({
            where: {
                bankAccountId: accountId,
                companyId,
                isReconciled: false,
                date: { lte: asOfDate }
            },
            orderBy: { amount: 'desc' },
            take: 20
        });

        const unreconciledDeposits = unreconciledItems
            .filter(t => t.type === 'Deposit')
            .reduce((sum, t) => sum + t.amount, 0);
        const unreconciledWithdrawals = unreconciledItems
            .filter(t => t.type === 'Withdrawal')
            .reduce((sum, t) => sum + t.amount, 0);

        return res.json({
            success: true,
            data: {
                account: {
                    id: account.id,
                    name: account.accountName,
                    bankName: account.bankName
                },
                statementDate,
                statementBalance: Number(statementBalance),
                bookBalance: Math.round(bookBalance * 100) / 100,
                difference: Math.round(difference * 100) / 100,
                isBalanced: Math.abs(difference) < 0.01,
                balanceStatus: Math.abs(difference) < 0.01 ? 'Balanced'
                    : difference > 0 ? 'UnderReported' : 'OverReported',
                unreconciled: {
                    count: unreconciledItems.length,
                    deposits: Math.round(unreconciledDeposits * 100) / 100,
                    withdrawals: Math.round(unreconciledWithdrawals * 100) / 100,
                    netEffect: Math.round((unreconciledDeposits - unreconciledWithdrawals) * 100) / 100,
                    items: unreconciledItems
                },
                adjustedBookBalance: Math.round((bookBalance + unreconciledDeposits - unreconciledWithdrawals) * 100) / 100
            }
        });
    } catch (err) {
        console.error("Error verifying balance:", err);
        return res.status(500).json({ success: false, message: "Failed to verify balance" });
    }
};

/**
 * Magic Reconcile (Automatic Rule-based and AI-powered Reconciliation)
 */
export const magicReconcile = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { accountId } = req.params;
        const { dryRun = false, autoApproveThreshold = 95 } = req.body;

        const account = await prisma.bankAccount.findFirst({
            where: { id: accountId, companyId }
        });

        if (!account) {
            return res.status(404).json({ success: false, message: "Bank account not found" });
        }

        // 1. Get all unreconciled transactions
        const unreconciled = await prisma.bankTransaction.findMany({
            where: { bankAccountId: accountId, isReconciled: false },
            orderBy: { date: 'desc' }
        });

        if (unreconciled.length === 0) {
            return res.json({ success: true, message: "No unreconciled transactions found", reconciledCount: 0 });
        }

        // 2. Fetch all potential matching entities (Invoices, Bills, Expenses) in one go (or chunked)
        // For performance, we limit the search window to ±15 days of the latest transaction
        const invoices = await prisma.invoice.findMany({
            where: { companyId, status: { in: ['sent', 'PartiallyPaid', 'Unpaid'] } },
            include: { customer: { select: { name: true } } }
        });

        const expenses = await prisma.expense.findMany({
            where: { companyId, status: 'Approved' }, // Only Approved expenses are ready for bank reconciliation
            include: { category: { select: { name: true } } }
        });

        const vendorPayments = await prisma.vendorPayment.findMany({
            where: { companyId, status: 'Success' },
            include: { vendor: { select: { name: true } } }
        });

        const patterns = await aiReconciliationEngine.getLearnedPatterns(companyId);

        const results = {
            reconciled: [],
            suggested: [],
            noMatch: []
        };

        // 3. Process each transaction
        for (const txn of unreconciled) {
            // A. Try DETERMINISTIC Bank Rules first
            const ruleMatch = (await bankRuleService.applyRulesToTransactions(companyId, [txn]))[0];

            if (ruleMatch) {
                if (!dryRun) {
                    // Auto-reconcile based on rule
                    await prisma.bankTransaction.update({
                        where: { id: txn.id },
                        data: {
                            isReconciled: true,
                            reconciledAt: new Date(),
                            reconciledById: userId || employeeId,
                            markAs: ruleMatch.markAs
                        }
                    });
                    await bankRuleService.trackRuleApplication(ruleMatch.ruleId);
                }
                results.reconciled.push({ transactionId: txn.id, matchType: 'rule', rule: ruleMatch.ruleName });
                continue;
            }

            // B. Try AI/Heuristic Matching
            let bestMatch = null;
            let bestScore = 0;

            const allPotentialEntities = [
                ...invoices.map(i => ({ entity: i, type: 'invoice', amount: i.totalAmount, date: i.dueDate || i.createdAt })),
                ...expenses.map(e => ({ entity: e, type: 'expense', amount: e.amount, date: e.expenseDate })),
                ...vendorPayments.map(vp => ({ entity: vp, type: 'vendor_payment', amount: vp.amount, date: vp.paymentDate }))
            ];

            for (const item of allPotentialEntities) {
                const score = aiReconciliationEngine.calculateMatchScore(txn, item.entity, patterns);
                if (score > bestScore) {
                    bestScore = score;
                    bestMatch = item;
                }
            }

            if (bestMatch && bestScore >= autoApproveThreshold) {
                if (!dryRun) {
                    // Execute reconciliation with accounting entries
                    await prisma.$transaction(async (tx) => {
                        await doubleEntryService.createReconciliationEntry({
                            companyId,
                            bankTransaction: txn,
                            matchedEntity: bestMatch.entity,
                            matchedType: bestMatch.type,
                            userId: userId || employeeId
                        });

                        await tx.bankTransaction.update({
                            where: { id: txn.id },
                            data: {
                                isReconciled: true,
                                reconciledAt: new Date(),
                                reconciledById: userId || employeeId,
                                matchedType: bestMatch.type,
                                matchedId: bestMatch.entity.id
                            }
                        });
                    });
                }
                results.reconciled.push({ transactionId: txn.id, matchType: 'ai', score: bestScore, entityType: bestMatch.type });
            } else if (bestMatch && bestScore > 50) {
                results.suggested.push({
                    transactionId: txn.id,
                    description: txn.description,
                    amount: txn.amount,
                    suggestion: {
                        type: bestMatch.type,
                        id: bestMatch.entity.id,
                        score: bestScore,
                        entityName: bestMatch.entity.customer?.name || bestMatch.entity.vendor?.name || bestMatch.entity.description
                    }
                });
            } else {
                results.noMatch.push(txn.id);
            }
        }

        return res.json({
            success: true,
            message: dryRun ? "Simulation complete" : "Magic Reconcile complete",
            processed: unreconciled.length,
            reconciled: results.reconciled.length,
            skipped: results.noMatch.length + results.suggested.length,
            errors: 0,
            data: {
                totalUnreconciled: unreconciled.length,
                reconciledCount: results.reconciled.length,
                suggestedCount: results.suggested.length,
                noMatchCount: results.noMatch.length,
                reconciled: results.reconciled,
                suggestions: results.suggested
            }
        });

    } catch (err) {
        console.error("Error in Magic Reconcile:", err);
        return res.status(500).json({ success: false, message: "Magic Reconcile failed", error: err.message });
    }
};

// Split a transaction into multiple categories
export const splitTransaction = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { transactionId } = req.params;
        const { splits } = req.body;

        if (!Array.isArray(splits) || splits.length < 2) {
            return res.status(400).json({
                success: false,
                message: "At least 2 splits are required"
            });
        }

        // Find the original transaction
        const original = await prisma.bankTransaction.findFirst({
            where: { id: transactionId, companyId } // TENANT ISOLATION
        });

        if (!original) {
            return res.status(404).json({ success: false, message: "Transaction not found" });
        }

        if (original.isSplit) {
            return res.status(400).json({
                success: false,
                message: "Transaction is already split"
            });
        }

        // Validate split amounts sum to original
        const splitTotal = splits.reduce((sum, s) => sum + (Number(s.amount) || 0), 0);
        if (Math.abs(splitTotal - original.amount) > 0.01) {
            return res.status(400).json({
                success: false,
                message: `Split amounts (${splitTotal}) must equal original amount (${original.amount})`
            });
        }

        // Create split transactions
        const createdSplits = await Promise.all(splits.map(async (split, index) => {
            return prisma.bankTransaction.create({
                data: {
                    bankAccountId: original.bankAccountId,
                    companyId,
                    date: original.date,
                    description: split.description || `${original.description} - Split ${index + 1}`,
                    reference: original.reference,
                    type: original.type,
                    amount: Number(split.amount),
                    importedFrom: 'split',
                    parentTransactionId: original.id,
                    categoryId: split.categoryId,
                    categoryName: split.categoryName
                }
            });
        }));

        // Mark original as split (but don't delete - keep for audit)
        await prisma.bankTransaction.update({
            where: { id: transactionId },
            data: {
                isSplit: true,
                isReconciled: true,
                reconciledAt: new Date(),
                reconciledById: userId || employeeId
            }
        });

        return res.json({
            success: true,
            message: `Transaction split into ${createdSplits.length} parts`,
            data: {
                originalId: transactionId,
                splits: createdSplits
            }
        });
    } catch (err) {
        console.error("Error splitting transaction:", err);
        return res.status(500).json({ success: false, message: "Failed to split transaction" });
    }
};

export default {
    getAllBankAccounts,
    createBankAccount,
    updateBankAccount,
    deleteBankAccount,
    getAccountTransactions,
    addTransaction,
    deleteTransaction,
    updateTransaction,
    importTransactions,
    getUnreconciledWithMatches,
    reconcileTransaction,
    unreconcileTransaction,
    getReconciliationSummary,
    // NEW: Advanced features
    batchReconcile,
    importTransactionsWithDupeCheck,
    verifyBalance,
    magicReconcile,
    splitTransaction,
};
