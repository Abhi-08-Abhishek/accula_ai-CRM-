import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { PaymentService } from "../../services/payment/paymentService.js";
import auditService from "../../services/audit/AuditService.js";

const logger = createLogger("paymentAdmin");

/**
 * Get all payments for admin (across all invoices)
 */
export const getAllPayments = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { status, customerId, page = 1, limit = 20 } = req.query;

        const where = { companyId };
        if (status) where.status = status;
        if (customerId) where.customerId = customerId;

        const [payments, total] = await Promise.all([
            prisma.payment.findMany({
                where,
                orderBy: { initiatedAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    invoice: { select: { id: true, invoiceNumber: true, totalAmount: true } },
                    customer: { select: { id: true, name: true, email: true } }
                }
            }),
            prisma.payment.count({ where })
        ]);

        // Debug logging
        logger.info(`Payments query - companyId: ${companyId}, filter: ${JSON.stringify(where)}, found: ${total}`);

        res.json({
            success: true,
            payments,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        logger.error("Get all payments error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch payments", error: error.message });
    }
};

/**
 * Get payment stats for admin dashboard
 */
export const getPaymentStats = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const [total, pending, completed, failed, totalAmount, pendingAmount] = await Promise.all([
            prisma.payment.count({ where: { companyId } }),
            prisma.payment.count({ where: { companyId, status: 'Pending' } }),
            prisma.payment.count({ where: { companyId, status: 'Success' } }),
            prisma.payment.count({ where: { companyId, status: 'Failed' } }),
            prisma.payment.aggregate({ where: { companyId, status: 'Success' }, _sum: { amount: true } }),
            prisma.payment.aggregate({ where: { companyId, status: 'Pending' }, _sum: { amount: true } })
        ]);

        res.json({
            success: true,
            stats: {
                total,
                pending,
                completed,
                failed,
                totalAmount: totalAmount._sum.amount || 0,
                pendingAmount: pendingAmount._sum.amount || 0
            }
        });
    } catch (error) {
        logger.error("Get payment stats error:", error);
        res.status(500).json({ success: false, message: "Failed to get stats", error: error.message });
    }
};

/**
 * Approve/Confirm a pending payment
 * @deprecated Customer payments are now auto-confirmed via Razorpay gateway.
 * This endpoint is kept for backward compatibility but should not be used for new integrations.
 */
export const approvePayment = async (req, res) => {
    // Log deprecation warning
    logger.warn(`[DEPRECATED] approvePayment called - Customer payments should auto-confirm via gateway`);

    try {
        const { companyId, userId, employeeId } = req.auth;
        const { id } = req.params;
        const { paymentMethod, referenceNumber, notes } = req.body || {};

        const paymentService = new PaymentService();

        // Atomic Confirmation & Sync
        const updatedPayment = await paymentService.confirmPaymentAndSync(id, companyId, {
            method: paymentMethod,
            reference: referenceNumber,
            notes: notes,
            userId: userId || employeeId
        });

        logger.info(`Payment ${id} approved by user ${userId || employeeId}`);

        res.json({
            success: true,
            message: "Payment approved successfully",
            payment: updatedPayment
        });

        // Audit Log
        setImmediate(async () => {
            try {
                await auditService.logPaymentAction({
                    payment: updatedPayment,
                    action: 'APPROVE_PAYMENT',
                    userId,
                    employeeId,
                    req
                });
            } catch (err) {
                console.error(`Audit logging failed for payment approval (admin): ${err.message}`);
            }
        });
    } catch (error) {
        logger.error("Approve payment error:", error);
        res.status(500).json({ success: false, message: "Failed to approve payment", error: error.message });
    }
};

/**
 * Reject a pending payment
 * @deprecated Customer payments are now auto-confirmed via Razorpay gateway.
 * This endpoint is kept for backward compatibility but should not be used for new integrations.
 */
export const rejectPayment = async (req, res) => {
    // Log deprecation warning
    logger.warn(`[DEPRECATED] rejectPayment called - Customer payments should auto-confirm via gateway`);

    try {
        const { companyId, userId, employeeId } = req.auth;
        const { id } = req.params;
        const { reason } = req.body || {};

        const payment = await prisma.payment.findFirst({
            where: { id, companyId }
        });

        if (!payment) {
            return res.status(404).json({ success: false, message: "Payment not found" });
        }

        if (payment.status !== 'Pending' && payment.status !== 'Initiated') {
            return res.status(400).json({ success: false, message: `Cannot reject payment with status: ${payment.status}` });
        }

        const updatedPayment = await prisma.payment.update({
            where: { id },
            data: {
                status: 'Failed',
                failureReason: reason || 'Rejected by admin',
                completedAt: new Date()
            }
        });

        logger.info(`Payment ${id} rejected by user ${userId || employeeId}`);

        res.json({
            success: true,
            message: "Payment rejected",
            payment: updatedPayment
        });

        // Audit Log
        setImmediate(async () => {
            try {
                await auditService.logPaymentAction({
                    payment: updatedPayment,
                    action: 'REJECT_PAYMENT',
                    userId,
                    employeeId,
                    req,
                    metadata: { reason }
                });
            } catch (err) {
                console.error(`Audit logging failed for payment rejection (admin): ${err.message}`);
            }
        });
    } catch (error) {
        logger.error("Reject payment error:", error);
        res.status(500).json({ success: false, message: "Failed to reject payment", error: error.message });
    }
};
