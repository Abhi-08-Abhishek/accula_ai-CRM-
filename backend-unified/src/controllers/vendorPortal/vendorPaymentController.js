import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import mediaService from "../../utils/media/mediaUploadService.js";

const logger = createLogger("vendorPayment");


export const recordPayment = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const {
            amount,
            method,
            referenceNumber,
            bankName,
            chequeNumber,
            chequeDate,
            paymentType,
            paymentDate,
            purchaseOrderId,
            notes
        } = req.body;

        // Validate required fields
        if (!amount || amount <= 0) {
            return res.status(400).json({
                success: false,
                message: "Valid amount is required"
            });
        }

        // Get vendor info for denormalization
        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId },
            select: { id: true, name: true, email: true }
        });

        if (!vendor) {
            return res.status(404).json({
                success: false,
                message: "Vendor not found"
            });
        }

        // Validate purchase order if provided
        if (purchaseOrderId) {
            const po = await prisma.purchaseOrder.findFirst({
                where: { id: purchaseOrderId, vendorId, companyId }
            });
            if (!po) {
                return res.status(404).json({
                    success: false,
                    message: "Purchase order not found or doesn't belong to this vendor"
                });
            }
        }

        // Create vendor payment record
        const payment = await prisma.vendorPayment.create({
            data: {
                vendorId,
                companyId,
                purchaseOrderId: purchaseOrderId || null,
                amount: parseFloat(amount),
                currency: "INR",
                status: "Pending",
                method: method || "BankTransfer",
                referenceNumber: referenceNumber || null,
                bankName: bankName || null,
                chequeNumber: chequeNumber || null,
                chequeDate: chequeDate ? new Date(chequeDate) : null,
                paymentType: paymentType || "General",
                paymentDate: paymentDate ? new Date(paymentDate) : new Date(),
                vendorName: vendor.name,
                vendorEmail: vendor.email,
                notes: notes || null,
                metadata: { source: "vendor_portal" }
            },
            include: {
                purchaseOrder: {
                    select: { id: true, poNumber: true, totalAmount: true }
                }
            }
        });

        // Create notification for admin (company)
        try {
            await prisma.notification.create({
                data: {
                    companyId,
                    type: "VendorPaymentPending",
                    title: "New Vendor Payment for Approval",
                    message: `Vendor ${vendor.name} has recorded a payment of ₹${amount.toLocaleString()}. Review and approve.`,
                    link: `/payments?tab=vendor`,
                    data: {
                        vendorPaymentId: payment.id,
                        vendorId,
                        vendorName: vendor.name,
                        amount
                    }
                }
            });
        } catch (notifError) {
            logger.warn("Failed to create payment notification:", notifError.message);
        }

        logger.info(`Vendor payment recorded: ${payment.id} by vendor ${vendorId} for ₹${amount}`);

        res.status(201).json({
            success: true,
            message: "Payment recorded successfully. It will be reviewed for approval.",
            payment: {
                id: payment.id,
                amount: payment.amount,
                method: payment.method,
                status: payment.status,
                paymentDate: payment.paymentDate,
                referenceNumber: payment.referenceNumber,
                purchaseOrder: payment.purchaseOrder
            }
        });
    } catch (error) {
        logger.error("Record vendor payment error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Failed to record payment"
        });
    }
};

/**
 * Get vendor's payment history
 */
export const getPayments = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { status, page = 1, limit = 20 } = req.query;

        const where = { vendorId, companyId };
        if (status && status !== "all") {
            where.status = status;
        }

        const [payments, total] = await Promise.all([
            prisma.vendorPayment.findMany({
                where,
                orderBy: { initiatedAt: "desc" },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    purchaseOrder: {
                        select: { id: true, poNumber: true }
                    }
                }
            }),
            prisma.vendorPayment.count({ where })
        ]);

        // Get payment stats
        const [totalPending, totalApproved, totalRejected] = await Promise.all([
            prisma.vendorPayment.aggregate({
                where: { vendorId, companyId, status: "Pending" },
                _sum: { amount: true },
                _count: true
            }),
            prisma.vendorPayment.aggregate({
                where: { vendorId, companyId, status: "Approved" },
                _sum: { amount: true },
                _count: true
            }),
            prisma.vendorPayment.aggregate({
                where: { vendorId, companyId, status: "Rejected" },
                _sum: { amount: true },
                _count: true
            })
        ]);

        // Presign receipt URLs
        const mappedPayments = await Promise.all(payments.map(async (p) => {
            if (p.receiptUrl) {
                p.receiptUrl = await mediaService.getPresignedUrl(p.receiptUrl);
            }
            return p;
        }));

        res.json({
            success: true,
            payments: mappedPayments,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            },
            stats: {
                pending: {
                    count: totalPending._count,
                    amount: totalPending._sum.amount || 0
                },
                approved: {
                    count: totalApproved._count,
                    amount: totalApproved._sum.amount || 0
                },
                rejected: {
                    count: totalRejected._count,
                    amount: totalRejected._sum.amount || 0
                }
            }
        });
    } catch (error) {
        logger.error("Get vendor payments error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch payments"
        });
    }
};

/**
 * Get single payment details
 */
export const getPaymentDetails = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { id } = req.params;

        const payment = await prisma.vendorPayment.findFirst({
            where: { id, vendorId, companyId },
            include: {
                purchaseOrder: {
                    select: {
                        id: true,
                        poNumber: true,
                        totalAmount: true,
                        status: true,
                        date: true
                    }
                }
            }
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        // Generate presigned URL for receipt if exists
        if (payment.receiptUrl) {
            payment.receiptUrl = await mediaService.getPresignedUrl(payment.receiptUrl);
        }

        res.json({
            success: true,
            payment
        });
    } catch (error) {
        logger.error("Get payment details error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch payment details"
        });
    }
};

/**
 * Upload receipt for a payment
 */
export const uploadReceipt = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { id } = req.params;

        if (!req.file) {
            return res.status(400).json({
                success: false,
                message: "No file uploaded"
            });
        }

        const payment = await prisma.vendorPayment.findFirst({
            where: { id, vendorId, companyId }
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        if (payment.status !== "Pending") {
            return res.status(400).json({
                success: false,
                message: "Can only upload receipt for pending payments"
            });
        }

        // Upload to S3 using mediaService
        const uploadResult = await mediaService.uploadMedia(req.file.buffer, {
            companyId,
            entityType: 'vendor-payment',
            entityId: id,
            filename: req.file.originalname,
            mimeType: req.file.mimetype
        });

        // Update payment with receipt
        const updatedPayment = await prisma.vendorPayment.update({
            where: { id },
            data: {
                receiptUrl: uploadResult.url,
                receiptS3Key: uploadResult.key
            }
        });

        logger.info(`Receipt uploaded for vendor payment ${id}`);

        res.json({
            success: true,
            message: "Receipt uploaded successfully",
            receiptUrl: await mediaService.getPresignedUrl(updatedPayment.receiptUrl)
        });
    } catch (error) {
        logger.error("Upload receipt error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Failed to upload receipt"
        });
    }
};

/**
 * Cancel a pending payment
 */
export const cancelPayment = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { id } = req.params;

        const payment = await prisma.vendorPayment.findFirst({
            where: { id, vendorId, companyId }
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: "Payment not found"
            });
        }

        if (payment.status !== "Pending") {
            return res.status(400).json({
                success: false,
                message: `Cannot cancel payment with status: ${payment.status}`
            });
        }

        const updatedPayment = await prisma.vendorPayment.update({
            where: { id },
            data: {
                status: "Cancelled",
                notes: payment.notes ? `${payment.notes}\n\nCancelled by vendor.` : "Cancelled by vendor."
            }
        });

        logger.info(`Vendor payment ${id} cancelled by vendor ${vendorId}`);

        res.json({
            success: true,
            message: "Payment cancelled successfully",
            payment: {
                id: updatedPayment.id,
                status: updatedPayment.status
            }
        });
    } catch (error) {
        logger.error("Cancel vendor payment error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Failed to cancel payment"
        });
    }
};

/**
 * Get vendor payment statistics for dashboard
 */
export const getPaymentStats = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;

        const [pending, approved, rejected, recentPayments] = await Promise.all([
            prisma.vendorPayment.aggregate({
                where: { vendorId, companyId, status: "Pending" },
                _sum: { amount: true },
                _count: true
            }),
            prisma.vendorPayment.aggregate({
                where: { vendorId, companyId, status: "Approved" },
                _sum: { amount: true },
                _count: true
            }),
            prisma.vendorPayment.aggregate({
                where: { vendorId, companyId, status: "Rejected" },
                _sum: { amount: true },
                _count: true
            }),
            prisma.vendorPayment.findMany({
                where: { vendorId, companyId },
                orderBy: { initiatedAt: "desc" },
                take: 5,
                select: {
                    id: true,
                    amount: true,
                    status: true,
                    paymentDate: true,
                    method: true
                }
            })
        ]);

        res.json({
            success: true,
            stats: {
                pending: {
                    count: pending._count,
                    amount: pending._sum.amount || 0
                },
                approved: {
                    count: approved._count,
                    amount: approved._sum.amount || 0
                },
                rejected: {
                    count: rejected._count,
                    amount: rejected._sum.amount || 0
                },
                total: {
                    count: pending._count + approved._count + rejected._count,
                    amount: (pending._sum.amount || 0) + (approved._sum.amount || 0) + (rejected._sum.amount || 0)
                }
            },
            recentPayments
        });
    } catch (error) {
        logger.error("Get vendor payment stats error:", error);
        res.status(500).json({
            success: false,
            message: error.message || "Failed to fetch stats"
        });
    }
};
