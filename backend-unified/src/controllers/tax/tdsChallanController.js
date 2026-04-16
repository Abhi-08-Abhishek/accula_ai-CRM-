// controllers/tax/tdsChallanController.js
import { PrismaClient } from "@prisma/client";
const prisma = new PrismaClient();

/**
 * Record a new TDS Challan
 */
export const recordChallan = async (req, res) => {
    try {
        const {
            bsrCode,
            challanNumber,
            challanDate,
            amount,
            interest = 0,
            fee = 0,
            paymentMode,
            bankName,
            quarter,
            financialYear,
            notes,
            transactionIds = [] // IDs of VendorTransaction to link
        } = req.body;

        const companyId = req.companyId;

        if (!bsrCode || !challanNumber || !challanDate || !amount || !quarter || !financialYear) {
            return res.status(400).json({ success: false, message: "Missing required fields" });
        }

        const totalAmount = parseFloat(amount) + parseFloat(interest) + parseFloat(fee);

        const challan = await prisma.$transaction(async (tx) => {
            // 1. Create the Challan
            const newChallan = await tx.tDSChallan.create({
                data: {
                    companyId,
                    bsrCode,
                    challanNumber,
                    challanDate: new Date(challanDate),
                    amount: parseFloat(amount),
                    interest: parseFloat(interest),
                    fee: parseFloat(fee),
                    totalAmount,
                    paymentMode,
                    bankName,
                    quarter,
                    financialYear,
                    notes
                }
            });

            // 2. Link transactions if provided
            if (transactionIds.length > 0) {
                await tx.vendorTransaction.updateMany({
                    where: {
                        id: { in: transactionIds },
                        companyId
                    },
                    data: {
                        tdsChallanId: newChallan.id
                    }
                });
            }

            return newChallan;
        });

        res.json({ success: true, data: challan });
    } catch (error) {
        console.error("Error recording TDS challan:", error);
        res.status(500).json({ success: false, message: "Failed to record TDS challan" });
    }
};

/**
 * Get all challans for a company
 */
export const getChallans = async (req, res) => {
    try {
        const { quarter, financialYear } = req.query;
        const companyId = req.companyId;

        const where = { companyId };
        if (quarter) where.quarter = quarter;
        if (financialYear) where.financialYear = financialYear;

        const challans = await prisma.tDSChallan.findMany({
            where,
            include: {
                _count: {
                    select: { transactions: true }
                }
            },
            orderBy: { challanDate: 'desc' }
        });

        res.json({ success: true, data: challans });
    } catch (error) {
        console.error("Error fetching TDS challans:", error);
        res.status(500).json({ success: false, message: "Failed to fetch TDS challans" });
    }
};

/**
 * Link transactions to an existing challan
 */
export const linkTransactionsToChallan = async (req, res) => {
    try {
        const { challanId, transactionIds } = req.body;
        const companyId = req.companyId;

        if (!challanId || !transactionIds || transactionIds.length === 0) {
            return res.status(400).json({ success: false, message: "Challan ID and transaction IDs are required" });
        }

        await prisma.vendorTransaction.updateMany({
            where: {
                id: { in: transactionIds },
                companyId
            },
            data: {
                tdsChallanId: challanId
            }
        });

        res.json({ success: true, message: "Transactions linked successfully" });
    } catch (error) {
        console.error("Error linking transactions to challan:", error);
        res.status(500).json({ success: false, message: "Failed to link transactions" });
    }
};
