/**
 * Double Entry Accounting Service
 * Handles automatic journal entry creation for all financial transactions
 * Ensures complete audit trail and GL integrity
 */

import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('doubleEntryService');

/**
 * Account Types
 */
const ACCOUNT_TYPES = {
    ASSET: 'ASSET',
    LIABILITY: 'LIABILITY',
    EQUITY: 'EQUITY',
    INCOME: 'INCOME',
    EXPENSE: 'EXPENSE'
};

/**
 * Tally Standard Groups
 * Essential for migration parity
 */
export const STANDARD_GROUPS = {
    // Assets
    FIXED_ASSETS: { name: 'Fixed Assets', type: ACCOUNT_TYPES.ASSET },
    INVESTMENTS: { name: 'Investments', type: ACCOUNT_TYPES.ASSET },
    CURRENT_ASSETS: { name: 'Current Assets', type: ACCOUNT_TYPES.ASSET },
    BANK_ACCOUNTS: { name: 'Bank Accounts', type: ACCOUNT_TYPES.ASSET, parent: 'Current Assets' },
    CASH_IN_HAND: { name: 'Cash-in-Hand', type: ACCOUNT_TYPES.ASSET, parent: 'Current Assets' },
    SUNDRY_DEBTORS: { name: 'Sundry Debtors', type: ACCOUNT_TYPES.ASSET, parent: 'Current Assets' },
    STOCK_IN_HAND: { name: 'Stock-in-Hand', type: ACCOUNT_TYPES.ASSET, parent: 'Current Assets' },
    LOANS_AND_ADVANCES_ASSET: { name: 'Loans & Advances (Asset)', type: ACCOUNT_TYPES.ASSET, parent: 'Current Assets' },

    // Liabilities
    CAPITAL_ACCOUNT: { name: 'Capital Account', type: ACCOUNT_TYPES.LIABILITY },
    LOANS_LIABILITY: { name: 'Loans (Liability)', type: ACCOUNT_TYPES.LIABILITY },
    CURRENT_LIABILITIES: { name: 'Current Liabilities', type: ACCOUNT_TYPES.LIABILITY },
    DUTIES_AND_TAXES: { name: 'Duties & Taxes', type: ACCOUNT_TYPES.LIABILITY, parent: 'Current Liabilities' },
    PROVISIONS: { name: 'Provisions', type: ACCOUNT_TYPES.LIABILITY, parent: 'Current Liabilities' },
    SUNDRY_CREDITORS: { name: 'Sundry Creditors', type: ACCOUNT_TYPES.LIABILITY, parent: 'Current Liabilities' },

    // Equity
    RESERVES_AND_SURPLUS: { name: 'Reserves & Surplus', type: ACCOUNT_TYPES.EQUITY, parent: 'Capital Account' },

    // Revenue/Income
    SALES_ACCOUNTS: { name: 'Sales Accounts', type: ACCOUNT_TYPES.INCOME },
    DIRECT_INCOMES: { name: 'Direct Incomes', type: ACCOUNT_TYPES.INCOME },
    INDIRECT_INCOMES: { name: 'Indirect Incomes', type: ACCOUNT_TYPES.INCOME },

    // Expenses
    PURCHASE_ACCOUNTS: { name: 'Purchase Accounts', type: ACCOUNT_TYPES.EXPENSE },
    DIRECT_EXPENSES: { name: 'Direct Expenses', type: ACCOUNT_TYPES.EXPENSE },
    INDIRECT_EXPENSES: { name: 'Indirect Expenses', type: ACCOUNT_TYPES.EXPENSE }
};

/**
 * Standard account codes mapped to groups
 */
export const STANDARD_ACCOUNTS = {
    // Cash & Bank
    CASH: { code: '1000', name: 'Cash on Hand', type: ACCOUNT_TYPES.ASSET, group: 'Cash-in-Hand' },
    BANK: { code: '1010', name: 'Main Bank Account', type: ACCOUNT_TYPES.ASSET, group: 'Bank Accounts' },

    // GST (Duties & Taxes)
    GST_INPUT_CGST: { code: '1301', name: 'Input CGST', type: ACCOUNT_TYPES.ASSET, group: 'Duties & Taxes' },
    GST_INPUT_SGST: { code: '1302', name: 'Input SGST', type: ACCOUNT_TYPES.ASSET, group: 'Duties & Taxes' },
    GST_INPUT_IGST: { code: '1303', name: 'Input IGST', type: ACCOUNT_TYPES.ASSET, group: 'Duties & Taxes' },
    GST_OUTPUT_CGST: { code: '2101', name: 'Output CGST', type: ACCOUNT_TYPES.LIABILITY, group: 'Duties & Taxes' },
    GST_OUTPUT_SGST: { code: '2102', name: 'Output SGST', type: ACCOUNT_TYPES.LIABILITY, group: 'Duties & Taxes' },
    GST_OUTPUT_IGST: { code: '2103', name: 'Output IGST', type: ACCOUNT_TYPES.LIABILITY, group: 'Duties & Taxes' },

    // Capital & Reserves
    EQUITY_CAPITAL: { code: '3000', name: 'Equity Capital', type: ACCOUNT_TYPES.EQUITY, group: 'Capital Account' },
    RETAINED_EARNINGS: { code: '3100', name: 'Retained Earnings', type: ACCOUNT_TYPES.EQUITY, group: 'Reserves & Surplus' },

    // Sales & Purchases
    SALES_REVENUE: { code: '4000', name: 'General Sales', type: ACCOUNT_TYPES.INCOME, group: 'Sales Accounts' },
    GENERAL_SALES: { code: '4000', name: 'General Sales', type: ACCOUNT_TYPES.INCOME, group: 'Sales Accounts' }, // Alias
    PURCHASES: { code: '5000', name: 'General Purchases', type: ACCOUNT_TYPES.EXPENSE, group: 'Purchase Accounts' },

    // Common Expenses
    SALARY_EXPENSE: { code: '6100', name: 'Salary & Wages', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },
    RENT_EXPENSE: { code: '6200', name: 'Rent Expense', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },
    PROFESSIONAL_FEES: { code: '6700', name: 'Professional Fees', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },
    UTILITIES_EXPENSE: { code: '6300', name: 'Utilities Expense', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },
    MARKETING_EXPENSE: { code: '6400', name: 'Marketing Expense', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },
    TRAVEL_EXPENSE: { code: '6500', name: 'Travel Expense', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },
    OFFICE_EXPENSE: { code: '6600', name: 'Office Expense', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },
    DISCOUNT_ALLOWED: { code: '4100', name: 'Discount Allowed', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },
    DISCOUNT_RECEIVED: { code: '5100', name: 'Discount Received', type: ACCOUNT_TYPES.INCOME, group: 'Indirect Incomes' },
    ROUNDOFF: { code: '6900', name: 'Round-off', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },

    // Accounts Receivable / Payable
    ACCOUNTS_RECEIVABLE: { code: '1100', name: 'Accounts Receivable', type: ACCOUNT_TYPES.ASSET, group: 'Sundry Debtors' },
    ACCOUNTS_PAYABLE: { code: '2000', name: 'Accounts Payable', type: ACCOUNT_TYPES.LIABILITY, group: 'Sundry Creditors' },
    PURCHASE_ACCOUNT: { code: '5000', name: 'General Purchases', type: ACCOUNT_TYPES.EXPENSE, group: 'Purchase Accounts' },

    // TDS (Tax Deducted at Source)
    TDS_PAYABLE: { code: '2201', name: 'TDS Payable', type: ACCOUNT_TYPES.LIABILITY, group: 'Duties & Taxes' },
    TDS_RECEIVABLE: { code: '1401', name: 'TDS Receivable', type: ACCOUNT_TYPES.ASSET, group: 'Duties & Taxes' },
    EXCHANGE_GAIN_LOSS: { code: '6800', name: 'Exchange Gain/Loss', type: ACCOUNT_TYPES.EXPENSE, group: 'Indirect Expenses' },
};

class DoubleEntryService {
    /**
     * Initialize chart of accounts for a company with Tally-style hierarchy
     */
    async initializeChartOfAccounts(companyId) {
        const existingAccounts = await prisma.account.count({ where: { companyId } });

        if (existingAccounts > 0) {
            logger.info(`Company ${companyId} already has chart of accounts`);
            return { created: 0, existing: existingAccounts };
        }

        // 1. Create Primary Groups
        const groupsToCreate = Object.entries(STANDARD_GROUPS).filter(([_, g]) => !g.parent);
        const groupMap = new Map();

        for (const [key, g] of groupsToCreate) {
            const acc = await prisma.account.create({
                data: {
                    companyId,
                    name: g.name,
                    type: g.type,
                    isSystem: true,
                    isActive: true,
                    category: 'Group'
                }
            });
            groupMap.set(g.name, acc.id);
        }

        // 2. Create Sub-groups
        const subGroupsToCreate = Object.entries(STANDARD_GROUPS).filter(([_, g]) => g.parent);
        for (const [key, g] of subGroupsToCreate) {
            const parentId = groupMap.get(g.parent);
            const acc = await prisma.account.create({
                data: {
                    companyId,
                    name: g.name,
                    type: g.type,
                    isSystem: true,
                    isActive: true,
                    category: 'Group',
                    parentAccountId: parentId
                }
            });
            groupMap.set(g.name, acc.id);
        }

        // 3. Create Ledgers
        const ledgers = Object.values(STANDARD_ACCOUNTS).map(l => ({
            companyId,
            code: l.code,
            name: l.name,
            type: l.type,
            category: 'Ledger',
            isSystem: true,
            isActive: true,
            parentAccountId: groupMap.get(l.group)
        }));

        const result = await prisma.account.createMany({ data: ledgers });
        logger.info(`Initialized chart of accounts for company ${companyId}`);

        return { created: result.count + groupMap.size, existing: 0 };
    }


    /**
     * Get or create an account by code for a company
     */
    async getAccountByCode(companyId, code, tx = prisma) {
        const account = await tx.account.findFirst({
            where: { companyId, code }
        });

        if (!account) {
            throw new Error(`Account with code ${code} not found for company. Please initialize chart of accounts.`);
        }

        return account;
    }

    /**
     * Get account by type (for dynamic account selection)
     */
    async getAccountByType(companyId, accountType, category = null) {
        const where = { companyId, type: accountType };
        if (category) where.category = category;

        const account = await prisma.account.findFirst({ where });

        if (!account) {
            throw new Error(`No ${accountType} account found${category ? ` in category ${category}` : ''} for company`);
        }

        return account;
    }

    /**
     * Create a balanced journal entry
     * @throws Error if entries don't balance
     */
    async createJournalEntry(params, tx = prisma) {
        const {
            companyId,
            date,
            reference,
            description,
            entries,
            sourceType,
            sourceId,
            createdBy,
            projectId = null,
            costCenterId = null,
            currency = 'INR',
            exchangeRate = 1
        } = params;

        // Validate entries balance
        const totalDebit = entries.reduce((sum, e) => sum + (e.debit || 0), 0);
        const totalCredit = entries.reduce((sum, e) => sum + (e.credit || 0), 0);

        const tolerance = 0.01; // ₹0.01 tolerance for rounding
        if (Math.abs(totalDebit - totalCredit) > tolerance) {
            throw new Error(
                `Journal entry is not balanced. Debit: ₹${totalDebit.toFixed(2)}, Credit: ₹${totalCredit.toFixed(2)}`
            );
        }

        // --- DUPLICATE DETECTION ---
        // Check if an entry with this source already exists to prevent duplicates
        if (sourceType && sourceId) {
            const existing = await tx.journalEntry.findFirst({
                where: {
                    companyId,
                    entryType: sourceType,
                    reference: reference
                }
            });
            if (existing) {
                logger.info(`Journal entry already exists for ${sourceType} ${sourceId}. Skipping duplicate creation.`);
                return existing;
            }
        }

        // Get account IDs for all entries
        const accountMap = {};
        for (const entry of entries) {
            if (entry.accountCode && !accountMap[entry.accountCode]) {
                const account = await this.getAccountByCode(companyId, entry.accountCode, tx);
                accountMap[entry.accountCode] = { id: account.id, name: account.name };
            }
        }

        // Validate createdBy (ensure it's a valid user ID)
        let finalCreatedBy = createdBy;
        if (!createdBy || createdBy === 'SYSTEM') {
            const company = await tx.company.findUnique({
                where: { id: companyId },
                select: { createdById: true }
            });
            finalCreatedBy = company?.createdById || createdBy;
        }

        // Find debit and credit accounts for legacy journalEntry model
        const debitEntry = entries.find(e => e.debit > 0);
        const creditEntry = entries.find(e => e.credit > 0);

        // Core logic for creating entries
        const createLogic = async (innerTx) => {
            const journalEntry = await innerTx.journalEntry.create({
                data: {
                    companyId,
                    date: new Date(date),
                    reference,
                    description,
                    amount: totalDebit,
                    entryType: sourceType || 'general',
                    debitAccountId: accountMap[debitEntry?.accountCode]?.id || null,
                    creditAccountId: accountMap[creditEntry?.accountCode]?.id || null,
                    createdById: finalCreatedBy,
                    projectId,
                    costCenterId,
                    currency,
                    exchangeRate: Number(exchangeRate) || 1,
                    metadata: {
                        sourceType,
                        sourceId,
                        entries: entries.map(e => ({
                            accountCode: e.accountCode,
                            accountId: accountMap[e.accountCode]?.id,
                            accountName: accountMap[e.accountCode]?.name,
                            debit: e.debit || 0,
                            credit: e.credit || 0,
                            foreignAmount: e.foreignAmount || 0,
                            description: e.description
                        }))
                    }
                },
                include: {
                    debitAccount: true,
                    creditAccount: true
                }
            });

            // Update Account Balances
            for (const entry of entries) {
                const accountId = accountMap[entry.accountCode]?.id;
                const account = await innerTx.account.findUnique({ where: { id: accountId } });

                if (account) {
                    let balanceChange = 0;
                    const isDebitNormal = [ACCOUNT_TYPES.ASSET, ACCOUNT_TYPES.EXPENSE, ACCOUNT_TYPES.RECEIVABLE].includes(account.type);

                    if (isDebitNormal) {
                        balanceChange = (entry.debit || 0) - (entry.credit || 0);
                    } else {
                        balanceChange = (entry.credit || 0) - (entry.debit || 0);
                    }

                    await innerTx.account.update({
                        where: { id: accountId },
                        data: {
                            balance: {
                                increment: balanceChange
                            },
                            foreignBalance: {
                                increment: account.currency !== 'INR' ? (entry.debit || 0) - (entry.credit || 0) : 0
                            }
                        }
                    });
                }
            }

            return journalEntry;
        };

        // If tx is already a transaction client, use it. Otherwise start a new transaction.
        const result = (tx === prisma)
            ? await prisma.$transaction(createLogic)
            : await createLogic(tx);

        logger.info(`Created journal entry ${result.id}: ${description}`);
        return result;
    }

    /**
     * Create journal entry for customer payment received
     * DR: Bank Account
     * CR: Accounts Receivable
     */
    async createCustomerPaymentEntry(payment, companyId, createdBy = 'SYSTEM', tx = prisma) {
        const entries = [
            {
                accountCode: STANDARD_ACCOUNTS.BANK.code,
                debit: payment.amount,
                credit: 0,
                description: `Payment received from ${payment.customerName || 'customer'}`
            },
            {
                accountCode: STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
                debit: 0,
                credit: payment.amount,
                description: `Invoice ${payment.invoice?.invoiceNumber || payment.invoiceId} payment`
            }
        ];

        return this.createJournalEntry({
            companyId,
            date: payment.completedAt || payment.paymentDate || new Date(),
            reference: `PAY-${payment.gatewayPaymentId || payment.id}`,
            description: `Customer Payment - Invoice ${payment.invoice?.invoiceNumber || 'N/A'}`,
            entries,
            sourceType: 'payment',
            sourceId: payment.id,
            createdBy
        }, tx);
    }

    /**
     * Create journal entry for sales invoice (with GST)
     * DR: Accounts Receivable (Total Amount)
     * CR: Sales Revenue (Base Amount)
     * CR: CGST Payable
     * CR: SGST Payable / IGST Payable
     */
    async createSalesInvoiceEntry(invoice, companyId) {
        const cgst = invoice.cgst || 0;
        const sgst = invoice.sgst || 0;
        const igst = invoice.igst || 0;
        const currentTax = cgst + sgst + igst;

        // Balance calculation (Total = Subtotal + Tax - Discount)
        const expectedTotal = invoice.subTotal + currentTax;
        const difference = expectedTotal - invoice.totalAmount;

        const entries = [
            {
                accountCode: STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
                debit: invoice.totalAmount,
                credit: 0,
                description: `Invoice to ${invoice.customer?.name || 'customer'}`
            },
            {
                accountCode: STANDARD_ACCOUNTS.SALES_REVENUE.code,
                debit: 0,
                credit: invoice.subTotal,
                description: 'Sales revenue'
            }
        ];

        // Handle Discount / Adjustment
        if (Math.abs(difference) > 0.01) {
            if (difference > 0) {
                // Total is LESS than expected (Discount given)
                entries.push({
                    accountCode: STANDARD_ACCOUNTS.DISCOUNT_ALLOWED.code,
                    debit: difference,
                    credit: 0,
                    description: 'Discount allowed'
                });
            } else {
                // Total is MORE than expected (Adjustment/Rounding)
                entries.push({
                    accountCode: STANDARD_ACCOUNTS.ROUNDOFF.code,
                    debit: 0,
                    credit: Math.abs(difference),
                    description: 'Round-off / Adjustment'
                });
            }
        }

        // Add GST entries if applicable
        if (cgst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_OUTPUT_CGST.code,
                debit: 0,
                credit: cgst,
                description: 'CGST on sales'
            });
        }
        if (sgst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_OUTPUT_SGST.code,
                debit: 0,
                credit: sgst,
                description: 'SGST on sales'
            });
        }
        if (igst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_OUTPUT_IGST.code,
                debit: 0,
                credit: igst,
                description: 'IGST on sales'
            });
        }

        return this.createJournalEntry({
            companyId,
            date: invoice.issueDate || new Date(),
            reference: invoice.invoiceNumber,
            description: `Sales Invoice to ${invoice.customer?.name || 'customer'}`,
            entries,
            sourceType: 'invoice',
            sourceId: invoice.id,
            createdBy: 'SYSTEM'
        });
    }

    /**
     * Create journal entry for credit note (Sales Return)
     * DR: Sales Revenue (Base Amount)
     * DR: CGST Payable (Asset reversal or Liability reduction)
     * DR: SGST/IGST Payable
     * CR: Accounts Receivable (Total Amount)
     */
    async createCreditNoteEntry(creditNote, companyId) {
        const cgst = creditNote.cgst || (creditNote.taxAmount ? creditNote.taxAmount / 2 : 0);
        const sgst = creditNote.sgst || (creditNote.taxAmount ? creditNote.taxAmount / 2 : 0);
        const totalTax = cgst + sgst;
        const subtotal = creditNote.subtotal || (creditNote.totalAmount - totalTax);

        const expectedTotal = subtotal + totalTax;
        const difference = expectedTotal - creditNote.totalAmount;

        const entries = [
            {
                accountCode: STANDARD_ACCOUNTS.SALES_REVENUE.code,
                debit: subtotal,
                credit: 0,
                description: `Sales return from ${creditNote.customer?.name || 'customer'}`
            },
            {
                accountCode: STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
                debit: 0,
                credit: creditNote.totalAmount,
                description: `Credit Note ${creditNote.creditNoteNumber}`
            }
        ];

        // Handle Discount reversal or Adjustment
        if (Math.abs(difference) > 0.01) {
            if (difference > 0) {
                // Return total is LESS than expected (Discount reversal)
                entries.push({
                    accountCode: STANDARD_ACCOUNTS.DISCOUNT_ALLOWED.code,
                    debit: 0,
                    credit: difference,
                    description: 'Discount reversal'
                });
            } else {
                entries.push({
                    accountCode: STANDARD_ACCOUNTS.ROUNDOFF.code,
                    debit: Math.abs(difference),
                    credit: 0,
                    description: 'Round-off / Adjustment'
                });
            }
        }

        // Reverse GST (Debit Output GST accounts)
        if (cgst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_OUTPUT_CGST.code,
                debit: cgst,
                credit: 0,
                description: 'CGST reversal on return'
            });
        }
        if (sgst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_OUTPUT_SGST.code,
                debit: sgst,
                credit: 0,
                description: 'SGST reversal on return'
            });
        }

        return this.createJournalEntry({
            companyId,
            date: creditNote.date || new Date(),
            reference: creditNote.creditNoteNumber,
            description: `Credit Note to ${creditNote.customer?.name || 'customer'}`,
            entries,
            sourceType: 'credit_note',
            sourceId: creditNote.id,
            createdBy: 'SYSTEM'
        });
    }

    /**
     * Create journal entry for vendor credit (Purchase Return)
     * DR: Accounts Payable (Total Amount)
     * CR: Purchase/Expense Account (Base Amount)
     * CR: GST Input Credit reversal
     */
    async createVendorCreditEntry(vendorCredit, companyId) {
        const cgst = vendorCredit.cgst || (vendorCredit.taxAmount ? vendorCredit.taxAmount / 2 : 0);
        const sgst = vendorCredit.sgst || (vendorCredit.taxAmount ? vendorCredit.taxAmount / 2 : 0);
        const totalTax = cgst + sgst;
        const subtotal = vendorCredit.amount || (vendorCredit.totalAmount - totalTax);

        const expectedTotal = subtotal + totalTax;
        const difference = expectedTotal - vendorCredit.totalAmount;

        const entries = [
            {
                accountCode: STANDARD_ACCOUNTS.ACCOUNTS_PAYABLE.code,
                debit: vendorCredit.totalAmount,
                credit: 0,
                description: `Vendor Credit from ${vendorCredit.vendor?.name || 'vendor'}`
            },
            {
                accountCode: STANDARD_ACCOUNTS.PURCHASE_ACCOUNT.code,
                debit: 0,
                credit: subtotal,
                description: 'Purchase return'
            }
        ];

        // Handle Discount reversal or Adjustment
        if (Math.abs(difference) > 0.01) {
            if (difference > 0) {
                // Credit total is LESS than expected (Discount received reversal/correction)
                entries.push({
                    accountCode: STANDARD_ACCOUNTS.DISCOUNT_RECEIVED.code,
                    debit: difference,
                    credit: 0,
                    description: 'Discount adjustment'
                });
            } else {
                entries.push({
                    accountCode: STANDARD_ACCOUNTS.ROUNDOFF.code,
                    debit: 0,
                    credit: Math.abs(difference),
                    description: 'Round-off / Adjustment'
                });
            }
        }

        // Reverse Input GST (Credit Input GST accounts)
        if (cgst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_INPUT_CGST.code,
                debit: 0,
                credit: cgst,
                description: 'Input CGST reversal'
            });
        }
        if (sgst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_INPUT_SGST.code,
                debit: 0,
                credit: sgst,
                description: 'Input SGST reversal'
            });
        }

        return this.createJournalEntry({
            companyId,
            date: vendorCredit.date || new Date(),
            reference: vendorCredit.creditNumber,
            description: `Vendor Credit from ${vendorCredit.vendor?.name || 'vendor'}`,
            entries,
            sourceType: 'vendor_credit',
            sourceId: vendorCredit.id,
            createdBy: 'SYSTEM'
        });
    }

    /**
     * Create journal entry for vendor payment
     * DR: Accounts Payable
     * CR: Bank Account
     */
    async createVendorPaymentEntry(vendorPayment, companyId) {
        const entries = [
            {
                accountCode: STANDARD_ACCOUNTS.ACCOUNTS_PAYABLE.code,
                debit: vendorPayment.amount,
                credit: 0,
                description: `Payment to ${vendorPayment.vendorName || vendorPayment.vendor?.name || 'vendor'}`
            },
            {
                accountCode: STANDARD_ACCOUNTS.BANK.code,
                debit: 0,
                credit: vendorPayment.amount,
                description: `Vendor payment via ${vendorPayment.method || 'bank transfer'}`
            }
        ];

        return this.createJournalEntry({
            companyId,
            date: vendorPayment.completedAt || vendorPayment.paymentDate || new Date(),
            reference: `VPAY-${vendorPayment.referenceNumber || vendorPayment.id}`,
            description: `Vendor Payment to ${vendorPayment.vendorName || 'vendor'}`,
            entries,
            sourceType: 'vendor_payment',
            sourceId: vendorPayment.id,
            createdBy: vendorPayment.metadata?.createdById || 'SYSTEM'
        });
    }

    /**
     * Create journal entry for generic payout
     * DR: Payout/Purpose Account (mapped from purpose)
     * CR: Bank Account
     */
    async createPayoutJournalEntry(payout, companyId, createdBy = 'SYSTEM') {
        const expenseAccountCode = await this.mapExpenseCategoryToAccount({ name: payout.purpose || 'General' }, companyId);

        const entries = [
            {
                accountCode: expenseAccountCode,
                debit: payout.amount,
                credit: 0,
                description: `Payout: ${payout.narration || payout.purpose || 'General'}`
            },
            {
                accountCode: STANDARD_ACCOUNTS.BANK.code,
                debit: 0,
                credit: payout.amount,
                description: `Bank withdrawal for payout ${payout.id}`
            }
        ];

        return this.createJournalEntry({
            companyId,
            date: payout.payoutDate || payout.date || new Date(),
            reference: `POUT-${payout.referenceId || payout.id}`,
            description: `Payout - ${payout.purpose || 'General'}`,
            entries,
            sourceType: 'payout',
            sourceId: payout.id,
            createdBy
        });
    }

    /**
     * Create journal entry for vendor bill/purchase
     * DR: Purchase/Expense Account
     * DR: GST Input Credit (CGST + SGST or IGST)
     * CR: Accounts Payable
     */
    async createVendorBillEntry(bill, companyId) {
        // Calculate GST from bill
        const cgst = bill.cgst || 0;
        const sgst = bill.sgst || 0;
        const igst = bill.igst || 0;
        const totalGst = (cgst + sgst + igst) || bill.gstAmount || 0;
        const baseAmount = bill.totalAmount - totalGst;
        const tdsAmount = bill.tdsAmount || 0;

        const entries = [
            {
                accountCode: STANDARD_ACCOUNTS.PURCHASE_ACCOUNT.code,
                debit: baseAmount,
                credit: 0,
                description: `Purchase from ${bill.vendor?.name || 'vendor'}`
            },
            {
                accountCode: STANDARD_ACCOUNTS.ACCOUNTS_PAYABLE.code,
                debit: 0,
                credit: bill.totalAmount - tdsAmount,
                description: `Bill payable to ${bill.vendor?.name || 'vendor'}`
            }
        ];

        // TDS Payable entry
        if (tdsAmount > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.TDS_PAYABLE.code,
                debit: 0,
                credit: tdsAmount,
                description: `TDS u/s ${bill.tdsSection || ''} on purchase from ${bill.vendor?.name || 'vendor'}`
            });
        }

        // Add GST input credit entries
        if (cgst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_INPUT_CGST.code,
                debit: cgst,
                credit: 0,
                description: 'Input CGST credit'
            });
        }
        if (sgst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_INPUT_SGST.code,
                debit: sgst,
                credit: 0,
                description: 'Input SGST credit'
            });
        }
        if (igst > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_INPUT_IGST.code,
                debit: igst,
                credit: 0,
                description: 'Input IGST credit'
            });
        }

        // Fallback: If no individual GST components provided but totalGst exists, split it
        if (totalGst > 0 && cgst === 0 && sgst === 0 && igst === 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_INPUT_CGST.code,
                debit: totalGst / 2,
                credit: 0,
                description: 'Input CGST credit (from total)'
            });
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_INPUT_SGST.code,
                debit: totalGst / 2,
                credit: 0,
                description: 'Input SGST credit (from total)'
            });
        }

        return this.createJournalEntry({
            companyId,
            date: bill.date || bill.billDate || new Date(),
            reference: `BILL-${bill.referenceNumber || bill.id}`,
            description: `Vendor Bill from ${bill.vendor?.name || 'vendor'}`,
            entries,
            sourceType: 'purchase',
            sourceId: bill.id,
            createdBy: bill.createdBy || 'SYSTEM',
            costCenterId: bill.costCenterId || null
        });
    }

    /**
     * Create journal entry for expense
     * DR: Expense Account (based on category)
     * DR: GST Input (if applicable)
     * CR: Bank/Cash Account
     */
    async createExpenseEntry(expense, companyId) {
        // Map expense category to account code
        const expenseAccountCode = await this.mapExpenseCategoryToAccount(expense.category, companyId);

        const gstAmount = expense.gstAmount || 0;
        const baseAmount = expense.amount || (expense.totalAmount - gstAmount);

        const entries = [
            {
                accountCode: expenseAccountCode,
                debit: baseAmount,
                credit: 0,
                description: expense.description || 'Expense'
            },
            {
                accountCode: expense.paymentMethod === 'Cash' ?
                    STANDARD_ACCOUNTS.CASH.code :
                    STANDARD_ACCOUNTS.BANK.code,
                debit: 0,
                credit: expense.totalAmount,
                description: `Expense payment via ${expense.paymentMethod || 'Bank'}`
            }
        ];

        // Add GST input if applicable
        if (gstAmount > 0) {
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_INPUT_CGST.code,
                debit: gstAmount / 2,
                credit: 0,
                description: 'Input CGST on expense'
            });
            entries.push({
                accountCode: STANDARD_ACCOUNTS.GST_INPUT_SGST.code,
                debit: gstAmount / 2,
                credit: 0,
                description: 'Input SGST on expense'
            });
            // Adjust base expense amount since GST was added
            entries[0].debit = baseAmount - gstAmount;
        }

        return this.createJournalEntry({
            companyId,
            date: expense.date || new Date(),
            reference: `EXP-${expense.invoiceNumber || expense.id}`,
            description: expense.description || 'Business Expense',
            entries,
            sourceType: 'expense',
            sourceId: expense.id,
            createdBy: expense.approvedBy || expense.createdBy || 'SYSTEM',
            costCenterId: expense.costCenterId || null
        });
    }

    /**
     * Map expense category to appropriate GL account
     */
    async mapExpenseCategoryToAccount(category, companyId) {
        // Check if company has custom mapping
        if (category?.glAccountCode) {
            return category.glAccountCode;
        }

        // Map by category name
        const categoryName = (category?.name || 'General').toLowerCase();

        const categoryMap = {
            'salary': STANDARD_ACCOUNTS.SALARY_EXPENSE.code,
            'wages': STANDARD_ACCOUNTS.SALARY_EXPENSE.code,
            'rent': STANDARD_ACCOUNTS.RENT_EXPENSE.code,
            'utilities': STANDARD_ACCOUNTS.UTILITIES_EXPENSE.code,
            'electricity': STANDARD_ACCOUNTS.UTILITIES_EXPENSE.code,
            'marketing': STANDARD_ACCOUNTS.MARKETING_EXPENSE.code,
            'advertising': STANDARD_ACCOUNTS.MARKETING_EXPENSE.code,
            'travel': STANDARD_ACCOUNTS.TRAVEL_EXPENSE.code,
            'conveyance': STANDARD_ACCOUNTS.TRAVEL_EXPENSE.code,
            'office': STANDARD_ACCOUNTS.OFFICE_EXPENSE.code,
            'stationery': STANDARD_ACCOUNTS.OFFICE_EXPENSE.code,
            'professional': STANDARD_ACCOUNTS.PROFESSIONAL_FEES.code,
            'legal': STANDARD_ACCOUNTS.PROFESSIONAL_FEES.code,
            'audit': STANDARD_ACCOUNTS.PROFESSIONAL_FEES.code,
            'bank': STANDARD_ACCOUNTS.BANK_CHARGES.code
        };

        // Find matching category
        for (const [key, code] of Object.entries(categoryMap)) {
            if (categoryName.includes(key)) {
                return code;
            }
        }

        // Default to operating expenses
        return STANDARD_ACCOUNTS.OPERATING_EXPENSES.code;
    }

    /**
     * Generate Trial Balance for a company
     */
    async getTrialBalance(companyId, asOfDate) {
        const entries = await prisma.journalEntry.findMany({
            where: {
                companyId,
                date: { lte: new Date(asOfDate) }
            },
            include: {
                debitAccount: true,
                creditAccount: true
            }
        });

        const balances = new Map();

        for (const entry of entries) {
            // Process debit account
            if (entry.debitAccount) {
                const code = entry.debitAccount.code;
                if (!balances.has(code)) {
                    balances.set(code, {
                        accountCode: code,
                        accountName: entry.debitAccount.name,
                        accountType: entry.debitAccount.type,
                        debit: 0,
                        credit: 0
                    });
                }
                balances.get(code).debit += entry.amount;
            }

            // Process credit account
            if (entry.creditAccount) {
                const code = entry.creditAccount.code;
                if (!balances.has(code)) {
                    balances.set(code, {
                        accountCode: code,
                        accountName: entry.creditAccount.name,
                        accountType: entry.creditAccount.type,
                        debit: 0,
                        credit: 0
                    });
                }
                balances.get(code).credit += entry.amount;
            }
        }

        // Calculate net balances
        const trialBalance = Array.from(balances.values()).map(b => ({
            ...b,
            balance: b.debit - b.credit,
            normalSide: [ACCOUNT_TYPES.ASSET, ACCOUNT_TYPES.EXPENSE, ACCOUNT_TYPES.RECEIVABLE]
                .includes(b.accountType) ? 'Debit' : 'Credit'
        }));

        // Sort by account code
        trialBalance.sort((a, b) => a.accountCode.localeCompare(b.accountCode));

        // Calculate totals
        const totals = {
            totalDebit: trialBalance.reduce((sum, b) => sum + b.debit, 0),
            totalCredit: trialBalance.reduce((sum, b) => sum + b.credit, 0)
        };

        return {
            asOfDate,
            accounts: trialBalance,
            totals,
            isBalanced: Math.abs(totals.totalDebit - totals.totalCredit) < 0.01
        };
    }

    /**
     * Create journal entry for advanced bank reconciliation
     * Handles: Matching Bank Txn with (Payment/Bill/Expense) + TDS splitting
     */
    async createReconciliationEntry(params) {
        const {
            companyId,
            bankTransaction,
            matchedEntity,
            matchedType,
            tdsAmount = 0,
            projectId = null,
            costCenterId = null,
            userId = 'SYSTEM'
        } = params;

        const entries = [];
        const isDeposit = bankTransaction.type === 'Deposit';

        if (isDeposit) {
            // Money In (Matching Payment/Invoice)
            // DR: Bank Account (Net Received)
            // DR: TDS Receivable (If any)
            // CR: Accounts Receivable (Gross Amount)

            entries.push({
                accountCode: STANDARD_ACCOUNTS.BANK.code,
                debit: bankTransaction.amount,
                credit: 0,
                description: `Bank deposit matched to ${matchedType}`
            });

            if (tdsAmount > 0) {
                entries.push({
                    accountCode: STANDARD_ACCOUNTS.TDS_RECEIVABLE.code,
                    debit: tdsAmount,
                    credit: 0,
                    description: 'TDS deducted by customer'
                });
            }

            entries.push({
                accountCode: STANDARD_ACCOUNTS.ACCOUNTS_RECEIVABLE.code,
                debit: 0,
                credit: bankTransaction.amount + tdsAmount,
                description: `Reconciliation of ${matchedType} ${matchedEntity.reference || ''}`
            });
        } else {
            // Money Out (Matching Bill/Expense/Vendor Payment)
            // DR: Accounts Payable / Expense (Gross Amount)
            // CR: Bank Account (Net Paid)
            // CR: TDS Payable (If any)

            const grossAmount = bankTransaction.amount + tdsAmount;

            if (matchedType === 'expense') {
                const expenseCode = await this.mapExpenseCategoryToAccount(matchedEntity.category, companyId);
                entries.push({
                    accountCode: expenseCode,
                    debit: grossAmount,
                    credit: 0,
                    description: `Expense reconciliation: ${matchedEntity.description || ''}`
                });
            } else {
                entries.push({
                    accountCode: STANDARD_ACCOUNTS.ACCOUNTS_PAYABLE.code,
                    debit: grossAmount,
                    credit: 0,
                    description: `Payment reconciliation for ${matchedType}`
                });
            }

            entries.push({
                accountCode: STANDARD_ACCOUNTS.BANK.code,
                debit: 0,
                credit: bankTransaction.amount,
                description: `Bank withdrawal matched to ${matchedType}`
            });

            if (tdsAmount > 0) {
                entries.push({
                    accountCode: STANDARD_ACCOUNTS.TDS_PAYABLE.code,
                    debit: 0,
                    credit: tdsAmount,
                    description: 'TDS payable to government'
                });
            }
        }

        return this.createJournalEntry({
            companyId,
            date: bankTransaction.date,
            reference: bankTransaction.reference || `RECON-${bankTransaction.id}`,
            description: `Bank Reconciliation: ${bankTransaction.description}`,
            entries,
            sourceType: 'bank_reconciliation',
            sourceId: bankTransaction.id,
            createdBy: userId,
            projectId,
            costCenterId
        });
    }
}

export const doubleEntryService = new DoubleEntryService();
export default doubleEntryService;
