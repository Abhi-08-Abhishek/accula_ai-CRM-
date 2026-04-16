// controllers/tax/tdsDeepScanController.js
import prisma from "../../utils/prisma.js";
import aiInsightsService from "../../services/gst-ai/aiInsightsService.js";

/**
 * Trigger a TDS Deep Scan (AI Audit)
 */
export const runTDSDeepScan = async (req, res) => {
    try {
        const companyId = req.companyId;

        // 1. Fetch relevant data for the audit

        // Total deductions
        const deductions = await prisma.vendorTransaction.aggregate({
            where: { companyId, transactionType: "Purchase", tdsAmount: { gt: 0 } },
            _sum: { tdsAmount: true },
            _count: { id: true }
        });

        // Unpaid/Un-linked liability
        const unpaidLiability = await prisma.vendorTransaction.aggregate({
            where: {
                companyId,
                transactionType: "Purchase",
                tdsAmount: { gt: 0 },
                tdsChallanId: null
            },
            _sum: { tdsAmount: true }
        });

        // Vendors missing PAN
        const missingPANVendors = await prisma.vendor.count({
            where: {
                companyId,
                OR: [{ pan: null }, { pan: "" }]
            }
        });

        // Simple 194C Threshold Check (Conceptual for Audit)
        // Find vendors with > 80k total bills in current FY (nearing 1L limit)
        const currentYear = new Date().getFullYear();
        const startDate = new Date(`${currentYear}-04-01`);

        const thresholds = await prisma.vendorTransaction.groupBy({
            by: ['vendorId'],
            where: {
                companyId,
                date: { gte: startDate },
                tdsSection: "194C"
            },
            _sum: { amount: true },
            having: {
                amount: {
                    _sum: { gt: 80000 }
                }
            }
        });

        // Logic for interest liability (late deposit)
        // TDS must be deposited by 7th of next month (except March: April 30th)
        const now = new Date();
        const currentMonth7th = new Date(now.getFullYear(), now.getMonth(), 7);
        const isPast7th = now > currentMonth7th;

        // Potential overdue: any transaction with tdsAmount > 0 and no challan, 
        // where the due date (7th of next month) has passed.
        const overdueTransactions = await prisma.vendorTransaction.findMany({
            where: {
                companyId,
                transactionType: "Purchase",
                tdsAmount: { gt: 0 },
                tdsChallanId: null,
                date: {
                    lt: new Date(now.getFullYear(), now.getMonth() - (isPast7th ? 0 : 1), 1) // Transactions from months where due date passed
                }
            },
            select: { id: true, date: true, tdsAmount: true, referenceNumber: true }
        });

        const overdueDetails = overdueTransactions.map(t => {
            const deductionDate = new Date(t.date);
            // Due date is 7th of the following month
            const dueDate = new Date(deductionDate.getFullYear(), deductionDate.getMonth() + 1, 7);

            // If deduction in March, due date is April 30th
            if (deductionDate.getMonth() === 2) {
                dueDate.setDate(30);
                dueDate.setMonth(3);
            }

            const daysOverdue = Math.max(0, Math.floor((now - dueDate) / (1000 * 60 * 60 * 24)));
            let estimatedInterest = 0;
            if (daysOverdue > 0) {
                // 1.5% interest per month or part of a month for delay in payment
                const monthsDelay = Math.ceil(daysOverdue / 30);
                estimatedInterest = (t.tdsAmount * 0.015 * monthsDelay);
            }

            return {
                id: t.id,
                ref: t.referenceNumber,
                date: t.date,
                amount: t.tdsAmount,
                daysOverdue,
                estimatedInterest: Math.round(estimatedInterest * 100) / 100
            };
        }).filter(d => d.daysOverdue > 0);

        // 2. Call AI Service
        const scanResult = await aiInsightsService.generateTDSDeepScan({
            totalTds: deductions._sum.tdsAmount || 0,
            vendorCount: deductions._count.id || 0,
            missingPANCount: missingPANVendors,
            unpaidLiability: unpaidLiability._sum.tdsAmount || 0,
            totalEstimatedInterest: overdueDetails.reduce((sum, d) => sum + d.estimatedInterest, 0),
            approachingThresholds: thresholds.map(t => ({ vendorId: t.vendorId, currentSpend: t._sum.amount })),
            overdueTransactions: overdueDetails
        }, companyId);

        res.json({ success: true, audit: scanResult });
    } catch (error) {
        console.error("Error running TDS deep scan:", error);
        res.status(500).json({ success: false, message: "Failed to perform TDS Deep Scan" });
    }
};
