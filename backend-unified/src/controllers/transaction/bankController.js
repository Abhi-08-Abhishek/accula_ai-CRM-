/**
 * Bank Controller
 * Handles RazorpayX banking operations - Multi-tenant version
 * Uses companyRazorpayXService for per-company credentials
 */

import { getServiceForCompany } from '../../services/transaction/companyRazorpayXService.js';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import bankTransactionAutoService from '../../services/banking/bankTransactionAutoService.js';
import doubleEntryService from '../../services/accounting/doubleEntryService.js';

const logger = createLogger('bank-controller');


class BankController {
    /**
     * Sync transactions from RazorpayX
     */
    async syncTransactions(req, res) {
        try {
            const companyId = req.auth?.companyId;

            if (!companyId) {
                return res.status(401).json({
                    success: false,
                    error: 'Unauthorized - Company ID not found',
                });
            }

            const { from, to, count = 50, skip = 0 } = req.query;

            // Get company-specific RazorpayX service
            const razorpayXService = await getServiceForCompany(companyId);

            // Fetch transactions from RazorpayX
            const result = await razorpayXService.fetchTransactions({
                from: from ? Math.floor(new Date(from).getTime() / 1000) : undefined,
                to: to ? Math.floor(new Date(to).getTime() / 1000) : undefined,
                count: parseInt(count),
                skip: parseInt(skip),
            });

            if (!result.success) {
                return res.status(400).json({
                    success: false,
                    error: result.error,
                });
            }

            // Transform and save transactions to database
            const savedTransactions = [];
            const transactions = result.data?.items || [];

            // Find bank account for this company
            const bankAccount = await prisma.bankAccount.findFirst({
                where: {
                    companyId,
                    OR: [
                        { accountNumber: razorpayXService.accountNumber },
                        { accountNumber: { contains: razorpayXService.accountNumber.slice(-4) } } // Fallback for masked/partial
                    ]
                }
            });

            if (!bankAccount) {
                logger.warn(`No bank account found for company ${companyId} with account number ${razorpayXService.accountNumber}. Using primary account if available.`);
            }

            for (const tx of transactions) {
                // Transform RazorpayX transaction format
                const amt = Math.abs(tx.amount) / 100; // Convert from paise
                const type = tx.type === 'credit' ? 'Deposit' : 'Withdrawal';

                // Check if transaction already exists in bankTransaction table
                const existing = await prisma.bankTransaction.findFirst({
                    where: {
                        companyId,
                        externalRef: tx.id,
                    },
                });

                if (!existing) {
                    const saved = await prisma.bankTransaction.create({
                        data: {
                            companyId,
                            bankAccountId: bankAccount?.id || (await prisma.bankAccount.findFirst({ where: { companyId, isPrimary: true } }))?.id,
                            date: new Date(tx.created_at * 1000),
                            description: tx.description || tx.utr || '',
                            amount: amt,
                            type: type,
                            source: 'razorpayx',
                            externalRef: tx.id,
                            importedFrom: 'bank-api'
                        },
                    });
                    savedTransactions.push(saved);
                }
            }

            res.json({
                success: true,
                data: {
                    synced: savedTransactions.length,
                    total: transactions.length,
                    newTransactions: savedTransactions,
                    hasMore: transactions.length === parseInt(count),
                },
            });
        } catch (error) {
            logger.error('Sync transactions error:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Failed to sync transactions',
            });
        }
    }

    /**
     * Get account balance from RazorpayX
     */
    async getBalance(req, res) {
        try {
            const companyId = req.auth?.companyId;

            if (!companyId) {
                return res.status(401).json({
                    success: false,
                    error: 'Unauthorized - Company ID not found',
                });
            }

            // Get company-specific RazorpayX service
            const razorpayXService = await getServiceForCompany(companyId);
            const result = await razorpayXService.getBalance();

            if (!result.success) {
                return res.status(400).json({
                    success: false,
                    error: result.error,
                });
            }

            res.json({
                success: true,
                data: {
                    balance: result.data.balance / 100, // Convert from paise
                    currency: result.data.currency || 'INR',
                },
            });
        } catch (error) {
            logger.error('Get balance error:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Failed to get balance',
            });
        }
    }

    /**
     * Create a payout
     */
    async createPayout(req, res) {
        try {
            const companyId = req.auth?.companyId;

            if (!companyId) {
                return res.status(401).json({
                    success: false,
                    error: 'Unauthorized - Company ID not found',
                });
            }

            const {
                fundAccountId,
                amount,
                mode,
                purpose,
                narration,
                referenceId,
            } = req.body;

            if (!fundAccountId || !amount) {
                return res.status(400).json({
                    success: false,
                    error: 'Fund account ID and amount are required',
                });
            }

            // Get company-specific RazorpayX service
            const razorpayXService = await getServiceForCompany(companyId);
            const result = await razorpayXService.createPayout({
                fundAccountId,
                amount,
                mode: mode || 'IMPS',
                purpose: purpose || 'payout',
                narration,
                referenceId,
            });

            if (!result.success) {
                return res.status(400).json({
                    success: false,
                    error: result.error,
                });
            }

            try {
                await bankTransactionAutoService.createFromPayout(
                    {
                        id: result.data.id,
                        amount: amount,
                        purpose: purpose,
                        narration: narration,
                        referenceId: referenceId,
                        date: new Date()
                    },
                    companyId
                );

                // --- Ledger Integration (New) ---
                // Record the payout in the general ledger for formal reporting
                await doubleEntryService.createPayoutJournalEntry(
                    {
                        id: result.data.id,
                        amount: amount,
                        purpose: purpose,
                        narration: narration,
                        referenceId: referenceId,
                        date: new Date()
                    },
                    companyId
                );
            } catch (bankingError) {
                logger.error('Banking/Ledger update failed for payout:', bankingError);
            }

            res.json({
                success: true,
                data: result.data,
            });
        } catch (error) {
            logger.error('Create payout error:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Failed to create payout',
            });
        }
    }

    /**
     * Get payouts list
     */
    async getPayouts(req, res) {
        try {
            const companyId = req.auth?.companyId;

            if (!companyId) {
                return res.status(401).json({
                    success: false,
                    error: 'Unauthorized - Company ID not found',
                });
            }

            const { count = 50, skip = 0 } = req.query;

            // Get company-specific RazorpayX service
            const razorpayXService = await getServiceForCompany(companyId);
            const result = await razorpayXService.getPayouts({
                count: parseInt(count),
                skip: parseInt(skip),
            });

            if (!result.success) {
                return res.status(400).json({
                    success: false,
                    error: result.error,
                });
            }

            res.json({
                success: true,
                data: result.data,
            });
        } catch (error) {
            logger.error('Get payouts error:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Failed to get payouts',
            });
        }
    }

    /**
     * Create a contact for payouts
     */
    async createContact(req, res) {
        try {
            const companyId = req.auth?.companyId;

            if (!companyId) {
                return res.status(401).json({
                    success: false,
                    error: 'Unauthorized - Company ID not found',
                });
            }

            const { name, email, phone, type, referenceId } = req.body;

            if (!name) {
                return res.status(400).json({
                    success: false,
                    error: 'Contact name is required',
                });
            }

            // Get company-specific RazorpayX service
            const razorpayXService = await getServiceForCompany(companyId);
            const result = await razorpayXService.createContact({
                name,
                email,
                phone,
                type: type || 'vendor',
                referenceId,
            });

            if (!result.success) {
                return res.status(400).json({
                    success: false,
                    error: result.error,
                });
            }

            res.json({
                success: true,
                data: result.data,
            });
        } catch (error) {
            logger.error('Create contact error:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Failed to create contact',
            });
        }
    }

    /**
     * Create fund account for a contact
     */
    async createFundAccount(req, res) {
        try {
            const companyId = req.auth?.companyId;

            if (!companyId) {
                return res.status(401).json({
                    success: false,
                    error: 'Unauthorized - Company ID not found',
                });
            }

            const {
                contactId,
                accountHolderName,
                ifsc,
                accountNumber,
            } = req.body;

            if (!contactId || !accountHolderName || !ifsc || !accountNumber) {
                return res.status(400).json({
                    success: false,
                    error: 'Contact ID, account holder name, IFSC, and account number are required',
                });
            }

            // Get company-specific RazorpayX service
            const razorpayXService = await getServiceForCompany(companyId);
            const result = await razorpayXService.createFundAccount({
                contactId,
                accountHolderName,
                ifsc,
                accountNumber,
            });

            if (!result.success) {
                return res.status(400).json({
                    success: false,
                    error: result.error,
                });
            }

            res.json({
                success: true,
                data: result.data,
            });
        } catch (error) {
            logger.error('Create fund account error:', error);
            res.status(500).json({
                success: false,
                error: error.message || 'Failed to create fund account',
            });
        }
    }
}

export default new BankController();
