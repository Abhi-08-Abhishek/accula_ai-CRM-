import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("customerPortalCreditNotes");


export const getCreditNotes = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { status, page = 1, limit = 20 } = req.query;

        const where = { customerId, companyId };
        if (status) where.status = status;

        const [creditNotes, total] = await Promise.all([
            prisma.creditNote.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    invoice: {
                        select: { id: true, invoiceNumber: true }
                    },
                    items: true
                }
            }),
            prisma.creditNote.count({ where })
        ]);

        res.json({
            success: true,
            data: {
                creditNotes,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        logger.error("Get credit notes error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch credit notes",
            error: error.message
        });
    }
};

/**
 * Get credit note by ID
 */
export const getCreditNoteById = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const creditNote = await prisma.creditNote.findFirst({
            where: { id, customerId, companyId },
            include: {
                invoice: {
                    select: { id: true, invoiceNumber: true, totalAmount: true }
                },
                items: true
            }
        });

        if (!creditNote) {
            return res.status(404).json({
                success: false,
                message: "Credit note not found"
            });
        }

        res.json({
            success: true,
            data: { creditNote }
        });
    } catch (error) {
        logger.error("Get credit note error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch credit note",
            error: error.message
        });
    }
};

/**
 * Get credit notes summary
 */
export const getCreditSummary = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        const creditNotes = await prisma.creditNote.findMany({
            where: { customerId, companyId },
            select: {
                status: true,
                totalAmount: true,
                balanceAmount: true,
                appliedAmount: true
            }
        });

        const summary = {
            totalCredits: creditNotes.length,
            totalValue: creditNotes.reduce((sum, cn) => sum + cn.totalAmount, 0),
            availableBalance: creditNotes.reduce((sum, cn) => sum + cn.balanceAmount, 0),
            appliedAmount: creditNotes.reduce((sum, cn) => sum + cn.appliedAmount, 0),
            openCredits: creditNotes.filter(cn => cn.status === 'Open').length
        };

        res.json({
            success: true,
            data: { summary }
        });
    } catch (error) {
        logger.error("Get credit summary error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get credit summary",
            error: error.message
        });
    }
};
