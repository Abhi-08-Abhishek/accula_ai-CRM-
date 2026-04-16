import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('accountController');

/**
 * Get all ledger accounts for the company
 * GET /api/v1/accounting/accounts
 */
export const getAccounts = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const accounts = await prisma.account.findMany({
            where: { companyId, isActive: true },
            include: {
                parentAccount: {
                    select: { id: true, name: true, code: true }
                },
                childAccounts: {
                    select: { id: true, name: true, code: true }
                }
            },
            orderBy: [
                { category: 'asc' }, // Groups first
                { name: 'asc' }
            ]
        });


        res.json({
            success: true,
            data: accounts
        });
    } catch (error) {
        logger.error("Error fetching accounts:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch chart of accounts"
        });
    }
};

/**
 * Get an account by ID
 */
export const getAccountById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const account = await prisma.account.findFirst({
            where: { id, companyId },
            include: {
                parentAccount: true,
                childAccounts: true,
                debitEntries: { take: 10, orderBy: { date: 'desc' } },
                creditEntries: { take: 10, orderBy: { date: 'desc' } }
            }
        });


        if (!account) {
            return res.status(404).json({
                success: false,
                message: "Account not found"
            });
        }

        res.json({
            success: true,
            data: account
        });
    } catch (error) {
        logger.error("Error fetching account details:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch account details"
        });
    }
};
