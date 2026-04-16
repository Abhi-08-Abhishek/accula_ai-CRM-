import prisma from '../../utils/prisma.js';
import doubleEntryService from '../../services/accounting/doubleEntryService.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('journalController');

/**
 * Create a manual Journal Voucher
 * POST /api/v1/companies/accounting/journals
 */
export const createJournalVoucher = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const {
            date,
            reference,
            description,
            entries,
            voucherType = 'journal',
            costCenterId
        } = req.body;

        if (!entries || entries.length < 2) {
            return res.status(400).json({
                success: false,
                message: "A journal voucher must have at least two entries"
            });
        }

        // Validate balance before calling service
        const totalDebit = entries.reduce((sum, e) => sum + (Number(e.debit) || 0), 0);
        const totalCredit = entries.reduce((sum, e) => sum + (Number(e.credit) || 0), 0);

        if (Math.abs(totalDebit - totalCredit) > 0.01) {
            return res.status(400).json({
                success: false,
                message: `Voucher is not balanced. Debit: ₹${totalDebit.toFixed(2)}, Credit: ₹${totalCredit.toFixed(2)}`
            });
        }

        // Check for duplicate reference to avoid double entry
        if (reference) {
            const existing = await prisma.journalEntry.findFirst({
                where: {
                    companyId,
                    reference: reference,
                    entryType: voucherType
                }
            });

            if (existing) {
                return res.status(409).json({
                    success: false,
                    message: `A voucher with reference "${reference}" already exists`
                });
            }
        }

        const journalEntry = await doubleEntryService.createJournalEntry({
            companyId,
            date: date || new Date(),
            reference,
            description,
            entries: entries.map(e => ({
                accountCode: e.accountCode,
                debit: Number(e.debit) || 0,
                credit: Number(e.credit) || 0,
                description: e.description || description
            })),
            sourceType: voucherType,
            sourceId: `manual-${Date.now()}`,
            createdBy: req.auth.userId,
            costCenterId: costCenterId || null
        });

        res.status(201).json({
            success: true,
            data: journalEntry
        });
    } catch (error) {
        logger.error("Error creating journal voucher:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Failed to create journal voucher"
        });
    }
};

/**
 * List manual Journal Vouchers
 * GET /api/v1/companies/accounting/journals
 */
export const getJournalVouchers = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { page = 1, limit = 20, type } = req.query;

        const where = {
            companyId,
            entryType: type || { in: ['journal', 'receipt', 'payment', 'contra'] }
        };

        const [total, journals] = await Promise.all([
            prisma.journalEntry.count({ where }),
            prisma.journalEntry.findMany({
                where,
                include: {
                    debitAccount: { select: { name: true, code: true } },
                    creditAccount: { select: { name: true, code: true } },
                    creator: { select: { name: true } }
                },
                orderBy: { date: 'desc' },
                skip: (page - 1) * limit,
                take: Number(limit)
            })
        ]);

        res.json({
            success: true,
            data: journals,
            pagination: {
                total,
                page: Number(page),
                limit: Number(limit),
                totalPages: Math.ceil(total / limit)
            }
        });
    } catch (error) {
        logger.error("Error fetching journal vouchers:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch journal vouchers"
        });
    }
};

/**
 * Get single Journal Voucher detail
 */
export const getJournalVoucherById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const journal = await prisma.journalEntry.findFirst({
            where: { id, companyId },
            include: {
                debitAccount: true,
                creditAccount: true,
                creator: { select: { name: true } }
            }
        });

        if (!journal) {
            return res.status(404).json({
                success: false,
                message: "Journal voucher not found"
            });
        }

        // If metadata has entries but missing accountNames, populate them for the frontend
        if (journal.metadata?.entries && Array.isArray(journal.metadata.entries)) {
            const populatedEntries = await Promise.all(
                journal.metadata.entries.map(async (entry) => {
                    if (entry.accountName) return entry;

                    // Fetch account name if missing
                    const account = await prisma.account.findFirst({
                        where: {
                            OR: [
                                { code: entry.accountCode },
                                { id: entry.accountId }
                            ],
                            companyId
                        },
                        select: { name: true }
                    });

                    return {
                        ...entry,
                        accountName: account?.name || 'Unnamed Account'
                    };
                })
            );

            journal.metadata.entries = populatedEntries;
        }

        res.json({
            success: true,
            data: journal
        });
    } catch (error) {
        logger.error("Error fetching journal voucher details:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch journal voucher details"
        });
    }
};

/**
 * Void/Delete a Journal Voucher
 * Performs balance reversal
 */
export const voidJournalVoucher = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const journal = await prisma.journalEntry.findFirst({
            where: { id, companyId }
        });

        if (!journal) {
            return res.status(404).json({
                success: false,
                message: "Journal voucher not found"
            });
        }

        if (journal.metadata?.isVoided) {
            return res.status(400).json({
                success: false,
                message: "Voucher is already voided"
            });
        }

        // Reversal logic
        const entries = journal.metadata?.entries || [];
        if (entries.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Voucher metadata is missing entries, cannot perform atomic reversal"
            });
        }

        // Create reversal entries (Debit becomes Credit, Credit becomes Debit)
        const reversalEntries = entries.map(e => ({
            accountCode: e.accountCode,
            debit: e.credit || 0,
            credit: e.debit || 0,
            description: `REVERSAL: ${journal.description}`
        }));

        await doubleEntryService.createJournalEntry({
            companyId,
            date: new Date(),
            reference: `VOID-${journal.reference || journal.id}`,
            description: `Voiding Transaction: ${journal.description}`,
            entries: reversalEntries,
            sourceType: 'void',
            sourceId: journal.id,
            createdBy: req.auth.userId
        });

        // Mark original as voided
        const updatedMetadata = {
            ...(typeof journal.metadata === 'object' ? journal.metadata : {}),
            isVoided: true,
            voidedAt: new Date(),
            voidedBy: req.auth.userId
        };

        await prisma.journalEntry.update({
            where: { id },
            data: {
                metadata: updatedMetadata,
                description: `[VOIDED] ${journal.description}`
            }
        });

        res.json({
            success: true,
            message: "Journal voucher voided and balances reversed successfully"
        });
    } catch (error) {
        logger.error("Error voiding journal voucher:", error);
        res.status(500).json({
            success: false,
            message: "Failed to void journal voucher"
        });
    }
};
