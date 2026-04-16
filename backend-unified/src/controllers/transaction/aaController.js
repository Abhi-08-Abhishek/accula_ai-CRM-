/**
 * Account Aggregator Controller
 * Handles AA consent flow, bank account linking, and transaction sync
 */

import setuAAService from '../../services/transaction/setuAAService.js';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('aa-controller');

class AAController {
    /**
     * Create consent request for bank linking
     */
    async createConsent(req, res) {
        try {
            const { companyId, userId } = req.auth;
            const { mobileNumber, dataMonths = 12 } = req.body;

            if (!mobileNumber) {
                return res.status(400).json({
                    success: false,
                    error: 'Mobile number is required',
                });
            }

            // Calculate date range
            const dataTo = new Date();
            const dataFrom = new Date();
            dataFrom.setMonth(dataFrom.getMonth() - dataMonths);

            // Frontend redirect URL after consent
            const redirectUrl = `${process.env.FRONTEND_URL}/transactions?consent=complete`;

            // Create consent request with Setu
            const result = await setuAAService.createConsentRequest({
                mobileNumber,
                redirectUrl,
                dataFrom,
                dataTo,
            });

            if (!result.success) {
                return res.status(400).json({
                    success: false,
                    error: result.error,
                });
            }

            // Save consent to database
            const consent = await prisma.aAConsent.create({
                data: {
                    companyId,
                    userId,
                    consentHandle: result.data.consentHandle,
                    status: 'pending',
                    redirectUrl: result.data.redirectUrl,
                    purpose: 'bank_transactions',
                    fiTypes: ['DEPOSIT'],
                    consentStart: result.data.consentStart,
                    consentExpiry: result.data.consentExpiry,
                    dataFetchFrom: result.data.dataFetchFrom,
                    dataFetchTo: result.data.dataFetchTo,
                },
            });

            res.json({
                success: true,
                data: {
                    consentId: consent.id,
                    redirectUrl: result.data.redirectUrl,
                    status: 'pending',
                },
            });
        } catch (error) {
            logger.error(`Create consent error: ${error.message}`);
            res.status(500).json({
                success: false,
                error: 'Failed to create consent request',
            });
        }
    }

    /**
     * Handle consent notification webhook from Setu
     */
    async handleConsentWebhook(req, res) {
        try {
            const { consentHandle, consentId, status, accounts } = req.body;

            // Validate webhook signature if configured
            const signature = req.headers['x-signature'];
            if (!setuAAService.validateWebhookSignature(req.body, signature)) {
                return res.status(401).json({ error: 'Invalid signature' });
            }

            // Find consent in database
            const consent = await prisma.aAConsent.findUnique({
                where: { consentHandle },
            });

            if (!consent) {
                return res.status(404).json({ error: 'Consent not found' });
            }

            // Update consent status
            await prisma.aAConsent.update({
                where: { id: consent.id },
                data: {
                    consentId,
                    status: status.toLowerCase(),
                },
            });

            // If consent approved, save linked bank accounts
            if (status === 'ACTIVE' && accounts) {
                for (const account of accounts) {
                    await prisma.bankAccount.upsert({
                        where: {
                            companyId_accountNumber: {
                                companyId: consent.companyId,
                                accountNumber: account.maskedAccNumber,
                            },
                        },
                        update: {
                            consentId,
                            consentStatus: 'active',
                            linkRefNumber: account.linkRefNumber,
                        },
                        create: {
                            companyId: consent.companyId,
                            bankName: account.fipName || 'Unknown Bank',
                            accountNumber: account.maskedAccNumber,
                            accountType: account.accType?.toLowerCase() || 'savings',
                            fipId: account.fipId,
                            linkRefNumber: account.linkRefNumber,
                            consentId,
                            consentStatus: 'active',
                        },
                    });
                }

                // Trigger initial data fetch
                this.triggerDataFetch(consent.id, consentId);
            }

            res.json({ success: true });
        } catch (error) {
            logger.error(`Consent webhook error: ${error.message}`);
            res.status(500).json({ error: 'Webhook processing failed' });
        }
    }

    /**
     * Handle FI notification webhook (data ready)
     */
    async handleFIWebhook(req, res) {
        try {
            const { sessionId, status, fips } = req.body;

            // Validate webhook signature
            const signature = req.headers['x-signature'];
            if (!setuAAService.validateWebhookSignature(req.body, signature)) {
                return res.status(401).json({ error: 'Invalid signature' });
            }

            if (status === 'COMPLETED' && fips) {
                // Fetch and save transaction data
                for (const fip of fips) {
                    for (const account of fip.accounts || []) {
                        await this.fetchAndSaveTransactions(sessionId, fip.fipId, account.linkRefNumber);
                    }
                }
            }

            res.json({ success: true });
        } catch (error) {
            logger.error(`FI webhook error: ${error.message}`);
            res.status(500).json({ error: 'Webhook processing failed' });
        }
    }

    /**
     * Trigger data fetch for a consent
     */
    async triggerDataFetch(consentDbId, consentId) {
        try {
            const consent = await prisma.aAConsent.findUnique({
                where: { id: consentDbId },
            });

            if (!consent) return;

            // Create data session
            const sessionResult = await setuAAService.createDataSession(consentId, {
                from: consent.dataFetchFrom,
                to: consent.dataFetchTo,
            });

            if (sessionResult.success) {
                logger.info(`Data session created: ${sessionResult.data.id}`);
            }
        } catch (error) {
            logger.error(`Trigger data fetch error: ${error.message}`);
        }
    }

    /**
     * Fetch and save transactions from AA
     */
    async fetchAndSaveTransactions(sessionId, fipId, linkRefNumber) {
        try {
            // Find bank account by link ref
            const bankAccount = await prisma.bankAccount.findFirst({
                where: { linkRefNumber },
            });

            if (!bankAccount) {
                logger.error(`Bank account not found for linkRef: ${linkRefNumber}`);
                return;
            }

            // Fetch FI data
            const fiResult = await setuAAService.getFIData(sessionId, fipId, linkRefNumber);

            if (!fiResult.success) {
                logger.error(`Failed to fetch FI data: ${fiResult.error}`);
                return;
            }

            // Transform transactions
            const transactions = setuAAService.transformTransactions(fiResult.data, bankAccount.id);

            // Save to database
            for (const tx of transactions) {
                // Check if transaction exists in bankTransaction table
                const existing = await prisma.bankTransaction.findFirst({
                    where: {
                        companyId: bankAccount.companyId,
                        externalRef: tx.externalId,
                    },
                });

                if (!existing) {
                    await prisma.bankTransaction.create({
                        data: {
                            companyId: bankAccount.companyId,
                            bankAccountId: bankAccount.id,
                            date: tx.date,
                            description: tx.description,
                            amount: tx.amount,
                            type: tx.type, // Already mapped to Deposit/Withdrawal in service
                            source: 'account_aggregator',
                            externalRef: tx.externalId,
                            importedFrom: 'bank-api'
                        },
                    });
                }
            }

            // Update last synced time
            await prisma.bankAccount.update({
                where: { id: bankAccount.id },
                data: { lastSyncedAt: new Date() },
            });

            logger.info(`Synced ${transactions.length} transactions for account ${bankAccount.accountNumber}`);
        } catch (error) {
            logger.error(`Fetch and save transactions error: ${error.message}`);
        }
    }

    /**
     * Get linked bank accounts
     */
    async getLinkedAccounts(req, res) {
        try {
            const { companyId } = req.auth;

            const accounts = await prisma.bankAccount.findMany({
                where: { companyId },
                orderBy: { createdAt: 'desc' },
            });

            res.json({
                success: true,
                data: accounts,
            });
        } catch (error) {
            logger.error(`Get linked accounts error: ${error.message}`);
            res.status(500).json({
                success: false,
                error: 'Failed to fetch linked accounts',
            });
        }
    }

    /**
     * Manual sync for a bank account
     */
    async syncAccount(req, res) {
        try {
            const { id } = req.params;
            const { companyId } = req.auth;

            const bankAccount = await prisma.bankAccount.findFirst({
                where: { id, companyId },
            });

            if (!bankAccount) {
                return res.status(404).json({
                    success: false,
                    error: 'Bank account not found',
                });
            }

            if (!bankAccount.consentId || bankAccount.consentStatus !== 'active') {
                return res.status(400).json({
                    success: false,
                    error: 'No active consent for this account',
                });
            }

            // Find consent
            const consent = await prisma.aAConsent.findFirst({
                where: { consentId: bankAccount.consentId },
            });

            if (!consent) {
                return res.status(400).json({
                    success: false,
                    error: 'Consent not found',
                });
            }

            // Create new data session
            const sessionResult = await setuAAService.createDataSession(bankAccount.consentId, {
                from: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), // Last 30 days
                to: new Date(),
            });

            if (!sessionResult.success) {
                return res.status(400).json({
                    success: false,
                    error: sessionResult.error,
                });
            }

            res.json({
                success: true,
                data: {
                    message: 'Sync initiated, transactions will be updated shortly',
                    sessionId: sessionResult.data.id,
                },
            });
        } catch (error) {
            logger.error(`Sync account error: ${error.message}`);
            res.status(500).json({
                success: false,
                error: 'Failed to sync account',
            });
        }
    }

    /**
     * Revoke consent and disconnect bank account
     */
    async revokeConsent(req, res) {
        try {
            const { id } = req.params;
            const { companyId } = req.auth;

            const bankAccount = await prisma.bankAccount.findFirst({
                where: { id, companyId },
            });

            if (!bankAccount) {
                return res.status(404).json({
                    success: false,
                    error: 'Bank account not found',
                });
            }

            // Update bank account status
            await prisma.bankAccount.update({
                where: { id },
                data: {
                    consentStatus: 'revoked',
                    consentId: null,
                },
            });

            // Update consent if exists
            if (bankAccount.consentId) {
                await prisma.aAConsent.updateMany({
                    where: { consentId: bankAccount.consentId },
                    data: { status: 'revoked' },
                });
            }

            res.json({
                success: true,
                data: { message: 'Bank account disconnected successfully' },
            });
        } catch (error) {
            logger.error(`Revoke consent error: ${error.message}`);
            res.status(500).json({
                success: false,
                error: 'Failed to revoke consent',
            });
        }
    }

    /**
     * Get consent status
     */
    async getConsentStatus(req, res) {
        try {
            const { consentHandle } = req.params;

            const consent = await prisma.aAConsent.findUnique({
                where: { consentHandle },
            });

            if (!consent) {
                return res.status(404).json({
                    success: false,
                    error: 'Consent not found',
                });
            }

            // Check with Setu for latest status
            const statusResult = await setuAAService.getConsentStatus(consentHandle);

            if (statusResult.success) {
                // Update local status
                const newStatus = statusResult.data.status?.toLowerCase() || consent.status;

                if (newStatus !== consent.status) {
                    await prisma.aAConsent.update({
                        where: { id: consent.id },
                        data: {
                            status: newStatus,
                            consentId: statusResult.data.consentId,
                        },
                    });
                }

                return res.json({
                    success: true,
                    data: {
                        status: newStatus,
                        consentId: statusResult.data.consentId,
                    },
                });
            }

            res.json({
                success: true,
                data: { status: consent.status },
            });
        } catch (error) {
            logger.error(`Get consent status error: ${error.message}`);
            res.status(500).json({
                success: false,
                error: 'Failed to get consent status',
            });
        }
    }
}

export default new AAController();
