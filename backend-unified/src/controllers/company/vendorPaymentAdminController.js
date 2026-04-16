/**
 * Vendor Payment Admin Controller - Simplified
 * Direct payment creation (no approval workflow)
 */

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import vendorPaymentService from "../../services/vendor/vendorPaymentService.js";
import { getPresignedUrl } from "../../common/services/s3Service.js";

const logger = createLogger("vendorPaymentAdmin");

// Create a vendor payment - routes to gateway or manual payment
export const createVendorPayment = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { vendorId, amount, method, referenceNumber, bankName, chequeNumber, chequeDate, paymentDate, purchaseOrderId, notes } = req.body;

        if (!vendorId) return res.status(400).json({ success: false, message: "Vendor ID is required" });
        if (!amount || amount <= 0) return res.status(400).json({ success: false, message: "Valid amount is required" });
        if (!method) return res.status(400).json({ success: false, message: "Payment method is required" });

        const validMethods = ['Cash', 'Cheque', 'BankTransfer', 'UPI'];
        if (!validMethods.includes(method)) {
            return res.status(400).json({
                success: false,
                message: `Invalid payment method. Use: ${validMethods.join(', ')}`
            });
        }

        // Route to gateway payment for BankTransfer/UPI (creates Razorpay order)
        const gatewayMethods = ['BankTransfer', 'UPI'];
        if (gatewayMethods.includes(method)) {
            const result = await vendorPaymentService.createGatewayPayment({
                vendorId,
                amount: parseFloat(amount),
                method,
                notes,
                purchaseOrderId,
                paymentDate,
            }, companyId, userId || employeeId);

            return res.status(201).json({
                success: true,
                message: result.isExisting
                    ? "Existing payment link returned"
                    : "Gateway payment created - share link with vendor",
                payment: result.payment,
                paymentLink: result.paymentLink,
                orderId: result.orderId,
                razorpayKeyId: result.razorpayKeyId
            });
        }

        // Manual payment (Cash/Cheque) - direct Success
        const payment = await vendorPaymentService.createPayment({
            vendorId,
            amount: parseFloat(amount),
            method,
            referenceNumber,
            notes,
            purchaseOrderId,
            chequeNumber,
            chequeDate,
            paymentDate,
            bankName,
        }, companyId, userId || employeeId);

        res.status(201).json({
            success: true,
            message: "Payment recorded successfully",
            payment
        });

    } catch (error) {
        logger.error("Create vendor payment error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// Get all vendor payments
export const getAllVendorPayments = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { vendorId, status, purchaseOrderId, page = 1, limit = 50 } = req.query;

        const where = { companyId };
        if (vendorId) where.vendorId = vendorId;
        if (status) where.status = status;
        if (purchaseOrderId) where.purchaseOrderId = purchaseOrderId;

        const [payments, total] = await Promise.all([
            prisma.vendorPayment.findMany({
                where,
                include: {
                    vendor: { select: { id: true, name: true, vendorCode: true } },
                    purchaseOrder: { select: { id: true, poNumber: true, totalAmount: true } },
                },
                orderBy: { initiatedAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
            }),
            prisma.vendorPayment.count({ where })
        ]);

        // Pre-sign receipt URLs
        for (const payment of payments) {
            if (payment.receiptUrl) {
                payment.receiptUrl = await getPresignedUrl(payment.receiptUrl);
            }
        }

        res.json({
            success: true,
            payments,
            pagination: { page: parseInt(page), limit: parseInt(limit), total, pages: Math.ceil(total / limit) }
        });

    } catch (error) {
        logger.error("Get vendor payments error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// Get payment stats
export const getVendorPaymentStats = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const [total, pending, approved, rejected, totalAmount, pendingAmount] = await Promise.all([
            prisma.vendorPayment.count({ where: { companyId } }),
            prisma.vendorPayment.count({ where: { companyId, status: 'Pending' } }),
            prisma.vendorPayment.count({ where: { companyId, status: 'Success' } }),
            prisma.vendorPayment.count({ where: { companyId, status: { in: ['Failed', 'Cancelled'] } } }),
            prisma.vendorPayment.aggregate({
                where: { companyId, status: 'Success' },
                _sum: { amount: true }
            }),
            prisma.vendorPayment.aggregate({
                where: { companyId, status: 'Pending' },
                _sum: { amount: true }
            })
        ]);

        res.json({
            success: true,
            stats: {
                total,
                pending,
                approved,
                rejected,
                completed: approved, // Alias for backward compatibility
                totalAmount: totalAmount._sum.amount || 0,
                pendingAmount: pendingAmount._sum.amount || 0,
                totalPaid: totalAmount._sum.amount || 0 // Alias for backward compatibility
            }
        });

    } catch (error) {
        logger.error("Get payment stats error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// Get single payment details
export const getVendorPaymentDetails = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const payment = await vendorPaymentService.getPaymentById(id, companyId);

        if (!payment) {
            return res.status(404).json({ success: false, message: "Payment not found" });
        }

        // Pre-sign receipt URL
        if (payment.receiptUrl) {
            payment.receiptUrl = await getPresignedUrl(payment.receiptUrl);
        }

        res.json({ success: true, payment });

    } catch (error) {
        logger.error("Get payment details error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};

// Cancel a vendor payment (only Pending or Processing status can be cancelled)
export const cancelVendorPayment = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { id } = req.params;
        const { reason } = req.body;

        // Find the payment
        const payment = await prisma.vendorPayment.findFirst({
            where: { id, companyId }
        });

        if (!payment) {
            return res.status(404).json({ success: false, message: "Payment not found" });
        }

        // Only Pending or Processing payments can be cancelled
        if (!['Pending', 'Processing'].includes(payment.status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot cancel payment with status '${payment.status}'. Only Pending or Processing payments can be cancelled.`
            });
        }

        // Update the payment status to Cancelled
        const updatedPayment = await prisma.vendorPayment.update({
            where: { id },
            data: {
                status: 'Cancelled',
                reviewedBy: userId || employeeId,
                reviewedAt: new Date(),
                reviewNotes: reason || null,
                failureReason: reason || null
            },
            include: {
                vendor: { select: { id: true, name: true } },
                purchaseOrder: { select: { id: true, poNumber: true } }
            }
        });

        logger.info(`Vendor payment ${id} cancelled by ${userId || employeeId}`);

        res.json({
            success: true,
            message: "Payment cancelled successfully",
            payment: updatedPayment
        });

    } catch (error) {
        logger.error("Cancel vendor payment error:", error);
        res.status(500).json({ success: false, message: error.message });
    }
};
