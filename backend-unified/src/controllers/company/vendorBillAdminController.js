
import prisma from "../../utils/prisma.js";
import doubleEntryService from "../../services/accounting/doubleEntryService.js";

/**
 * Get all bill submissions (Admin)
 */
export const getBillSubmissions = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { vendorId, status, page = 1, limit = 20 } = req.query;

        const where = { companyId };

        if (vendorId) where.vendorId = vendorId;
        if (status && status !== 'all') where.status = status;

        const [submissions, total] = await Promise.all([
            prisma.vendorBillSubmission.findMany({
                where,
                include: {
                    vendor: {
                        select: { id: true, name: true, vendorCode: true }
                    },
                    purchaseOrder: {
                        select: { id: true, poNumber: true }
                    }
                },
                orderBy: { submittedAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit)
            }),
            prisma.vendorBillSubmission.count({ where })
        ]);

        res.json({
            success: true,
            data: {
                submissions,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        console.error('Get bill submissions error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Approve bill submission (Convert to Vendor Transaction/Bill)
 */
export const approveBillSubmission = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const { id } = req.params;
        const { notes } = req.body; // Optional admin notes

        const submission = await prisma.vendorBillSubmission.findFirst({
            where: { id, companyId, status: 'Pending' }
        });

        if (!submission) {
            return res.status(404).json({ success: false, message: "Bill submission not found or not pending" });
        }

        // Get createdBy for the transaction
        let createdBy = userId;
        if (!createdBy) {
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { createdById: true }
            });
            createdBy = company?.createdById;
        }

        // 1. Create the Bill (VendorTransaction)
        const bill = await prisma.vendorTransaction.create({
            data: {
                vendorId: submission.vendorId,
                companyId,
                transactionType: "Purchase",
                referenceNumber: submission.billNumber,
                date: submission.billDate,
                dueDate: submission.dueDate,
                amount: submission.totalAmount, // Assuming totalAmount includes tax for simplicity, or we treat it as total
                gstAmount: 0, // We take submission total as final. To be precise we'd need breakdown.
                totalAmount: submission.totalAmount,
                balanceAmount: submission.totalAmount,
                paidAmount: 0,
                status: "Pending", // Bill status (Unpaid)
                description: `Bill #${submission.billNumber} from Vendor Portal` + (submission.notes ? ` - ${submission.notes}` : ''),
                notes: notes,
                createdBy,
                // If PO exists, we could link it if VendorTransaction had poId, but usually it's metadata or description
                metadata: {
                    source: "VendorPortal",
                    submissionId: submission.id,
                    purchaseOrderId: submission.purchaseOrderId,
                    attachments: submission.attachments
                }
            }
        });

        // 2. Update Vendor Outstanding
        await prisma.vendor.update({
            where: { id: submission.vendorId, companyId },
            data: {
                outstandingAmount: { increment: submission.totalAmount },
                totalPurchases: { increment: submission.totalAmount },
                lastPurchaseDate: new Date()
            }
        });

        // 3. Add Ledger Entry (Double Entry)
        try {
            await doubleEntryService.createVendorBillEntry({
                id: bill.id,
                vendorId: bill.vendorId,
                totalAmount: bill.totalAmount,
                gstAmount: bill.gstAmount,
                referenceNumber: bill.referenceNumber,
                date: bill.date,
                description: bill.description
            }, companyId);
        } catch (ledgerError) {
            console.error("❌ Failed to create ledger entry for approved bill:", ledgerError.message);
        }

        // 4. Update Submission Status
        await prisma.vendorBillSubmission.update({
            where: { id },
            data: {
                status: 'Approved',
                convertedBillId: bill.id,
                reviewedBy: userId,
                reviewedAt: new Date(),
                reviewNotes: notes
            }
        });

        res.json({ success: true, message: "Bill approved and created", bill });
    } catch (error) {
        console.error('Approve bill submission error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Reject bill submission
 */
export const rejectBillSubmission = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const { id } = req.params;
        const { reason } = req.body;

        if (!reason) {
            return res.status(400).json({ success: false, message: "Rejection reason is required" });
        }

        const submission = await prisma.vendorBillSubmission.findFirst({
            where: { id, companyId, status: 'Pending' }
        });

        if (!submission) {
            return res.status(404).json({ success: false, message: "Bill submission not found or not pending" });
        }

        await prisma.vendorBillSubmission.update({
            where: { id },
            data: {
                status: 'Rejected',
                reviewedBy: userId,
                reviewedAt: new Date(),
                reviewNotes: reason
            }
        });

        res.json({ success: true, message: "Bill submission rejected" });
    } catch (error) {
        console.error('Reject bill submission error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Get stats for bill submissions
 */
export const getBillSubmissionStats = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const [pending, approved, rejected, total] = await Promise.all([
            prisma.vendorBillSubmission.count({ where: { companyId, status: 'Pending' } }),
            prisma.vendorBillSubmission.count({ where: { companyId, status: 'Approved' } }),
            prisma.vendorBillSubmission.count({ where: { companyId, status: 'Rejected' } }),
            prisma.vendorBillSubmission.count({ where: { companyId } })
        ]);

        res.json({
            success: true,
            stats: {
                pending,
                approved,
                rejected,
                total
            }
        });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};
