import { PaymentService } from '../../services/payment/paymentService.js';
import prisma from '../../utils/prisma.js';
import crypto from 'crypto';
import { createLogger } from '../../common/middleware/logger.js';
import { doubleEntryService } from '../../services/accounting/doubleEntryService.js';
import bankTransactionAutoService from '../../services/banking/bankTransactionAutoService.js';
import { generatePaymentReceiptPDFBuffer } from '../../utils/invoice/pdfGenerator.js';
import DocumentNumberService from '../../services/document/documentNumberService.js';
import { uploadBufferToS3 } from '../../utils/invoice/s3Upload.js';
import { getPresignedUrl } from '../../common/services/s3Service.js';
import auditService from '../../services/audit/AuditService.js';

const paymentService = new PaymentService();
const logger = createLogger('paymentController');

/**
 * Create payment link for an invoice
 */
export const createPaymentLink = async (req, res) => {
    try {
        const { invoiceId } = req.params;
        const { companyId } = req.context;

        if (!companyId) {
            return res.status(401).json({
                success: false,
                message: 'Unauthorized - No company ID found',
            });
        }

        const result = await paymentService.createPaymentLink(invoiceId, companyId);

        res.json({
            success: true,
            message: 'Payment link created successfully',
            data: result,
        });
    } catch (error) {
        console.error('Create payment link error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to create payment link',
        });
    }
};

/**
 * Get payment details by token (public endpoint for customers)
 */
export const getPaymentDetails = async (req, res) => {
    try {
        const { token } = req.params;

        const { invoice, payment } = await paymentService.getPaymentDetailsByToken(token);

        res.json({
            success: true,
            data: {
                invoice: {
                    invoiceNumber: invoice.invoiceNumber,
                    totalAmount: invoice.totalAmount,
                    issueDate: invoice.issueDate,
                    dueDate: invoice.dueDate,
                    items: invoice.items,
                    customer: {
                        name: invoice.customer.name,
                        email: invoice.customer.email,
                        phone: invoice.customer.phone,
                    },
                    company: {
                        name: invoice.company.name,
                        email: invoice.company.email,
                        phone: invoice.company.phone,
                        logoUrl: invoice.company.logoUrl,
                    },
                },
                payment: {
                    orderId: payment?.gatewayOrderId,
                    amount: invoice.totalAmount,
                },
                razorpayKey: process.env.RAZORPAY_KEY_ID,
            },
        });
    } catch (error) {
        console.error('Get payment details error:', error);
        res.status(error.message.includes('expired') ? 400 : 404).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Verify payment after successful transaction
 */
export const verifyPayment = async (req, res) => {
    try {
        const paymentData = req.body;

        if (!paymentData.razorpay_order_id || !paymentData.razorpay_payment_id || !paymentData.razorpay_signature) {
            return res.status(400).json({
                success: false,
                message: 'Missing payment verification data',
            });
        }

        const payment = await paymentService.handlePaymentSuccess(paymentData);

        // Pre-sign receipt URL if it exists
        if (payment.receiptUrl) {
            payment.receiptUrl = await getPresignedUrl(payment.receiptUrl);
        }

        res.json({
            success: true,
            message: 'Payment verified successfully',
            data: payment,
        });

        // Audit Log entry
        setImmediate(async () => {
            try {
                // Since this is a public endpoint, userId/employeeId might be null
                // but the payment entity has companyId
                await auditService.logPaymentAction({
                    payment,
                    action: 'VERIFY_PAYMENT_GATEWAY',
                    req
                });
            } catch (err) {
                console.error(`Audit logging failed for payment verification: ${err.message}`);
            }
        });
    } catch (error) {
        console.error('Verify payment error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Payment verification failed',
        });
    }
};

/**
 * Handle Razorpay webhook events
 */
export const handleWebhook = async (req, res) => {
    try {
        const signature = req.headers['x-razorpay-signature'];
        const body = JSON.stringify(req.body);

        // Verify webhook signature
        const expectedSignature = crypto
            .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET)
            .update(body)
            .digest('hex');

        if (signature !== expectedSignature) {
            console.error('❌ Invalid webhook signature');
            return res.status(400).json({ success: false, message: 'Invalid signature' });
        }

        const event = req.body.event;
        const payload = req.body.payload.payment.entity;

        // console.log(`📥 Webhook received: ${event}`);

        if (event === 'payment.captured') {
            await paymentService.handlePaymentSuccess({
                razorpay_order_id: payload.order_id,
                razorpay_payment_id: payload.id,
                razorpay_signature: signature,
            });
        } else if (event === 'payment.failed') {
            await paymentService.handlePaymentFailure(
                payload.order_id,
                payload.error_description || 'Payment failed'
            );
        }

        res.json({ success: true });
    } catch (error) {
        console.error('Webhook error:', error);
        res.status(500).json({ success: false, message: error.message });
    }
};

/**
 * Get all payments for a company
 */
export const getAllPayments = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;
        const { status, method, limit = 50, offset = 0 } = req.query;

        const where = { companyId };
        if (status) where.status = status;
        if (method) where.method = method;

        const payments = await prisma.payment.findMany({
            where,
            include: {
                invoice: {
                    select: {
                        invoiceNumber: true,
                        totalAmount: true,
                    },
                },
                customer: {
                    select: {
                        name: true,
                        email: true,
                    },
                },
            },
            orderBy: { initiatedAt: 'desc' },
            take: parseInt(limit),
            skip: parseInt(offset),
        });

        const total = await prisma.payment.count({ where });

        // Presign receipt URLs
        const mappedPayments = await Promise.all(payments.map(async (p) => {
            if (p.receiptUrl) {
                p.receiptUrl = await getPresignedUrl(p.receiptUrl);
            }
            return p;
        }));

        res.json({
            success: true,
            data: mappedPayments,
            pagination: {
                total,
                limit: parseInt(limit),
                offset: parseInt(offset),
            },
        });
    } catch (error) {
        console.error('Get payments error:', error);
        res.status(500).json({
            success: false,
            message: error.message,
        });
    }
};

/**
 * Record a manual/cash payment for an invoice
 * Used by company staff to record payments received offline
 */
export const recordManualPayment = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;
        const userId = req.auth?.userId;
        const employeeId = req.auth?.employeeId;

        const {
            invoiceId,
            salesOrderId,
            amount,
            method = 'Cash',  // Cash, Cheque, BankTransfer
            transactionId,    // Reference number (optional)
            notes,            // Any notes about the payment
            paidAt            // Date payment was received
        } = req.body;

        if ((!invoiceId && !salesOrderId) || !amount) {
            return res.status(400).json({
                success: false,
                message: 'Invoice/SalesOrder ID and amount are required',
            });
        }

        let invoice = null;
        let salesOrder = null;

        if (invoiceId) {
            invoice = await prisma.invoice.findFirst({
                where: { id: invoiceId, companyId },
                include: { customer: true, company: true }
            });
            if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
        }

        if (salesOrderId) {
            salesOrder = await prisma.salesOrder.findFirst({
                where: { id: salesOrderId, companyId },
                include: { customer: true }
            });
            if (!salesOrder) return res.status(404).json({ success: false, message: 'Sales Order not found' });
        }

        const customerId = invoice?.customerId || salesOrder?.customerId;
        const currency = invoice?.currency || salesOrder?.currency || 'INR';

        let receiptNumber = null;
        let receiptUrl = null;

        if (invoiceId) {
            try {
                // 1. Generate Receipt Number
                receiptNumber = await DocumentNumberService.generateNextNumber(prisma, companyId, 'PAYMENT_RECEIPT');

                const pdfBuffer = await generatePaymentReceiptPDFBuffer(
                    { amount: parseFloat(amount), completedAt: new Date(), receiptNumber: receiptNumber },
                    invoice,
                    invoice.company
                );
                const fileName = `RECEIPT_${receiptNumber}.pdf`;
                receiptUrl = await uploadBufferToS3(pdfBuffer, fileName, "receipts");
                logger.info(`✅ Manual Receipt PDF generated and uploaded: ${receiptUrl}`);
            } catch (receiptError) {
                logger.error(`⚠️ Manual Receipt generation failed for invoice ${invoice.invoiceNumber}: ${receiptError.message}`);
            }
        }

        // Create the payment record
        const payment = await prisma.payment.create({
            data: {
                invoiceId: invoiceId || null,
                salesOrderId: salesOrderId || null,
                companyId,
                customerId,
                amount: parseFloat(amount),
                currency,
                status: 'Success',
                type: salesOrderId && !invoiceId ? 'ADVANCE_DEPOSIT' : 'INVOICE_PAYMENT',
                gateway: 'Manual',
                method: method,
                receiptNumber,
                receiptUrl,
                gatewayPaymentId: transactionId || null,
                metadata: notes ? { notes } : null,
                initiatedAt: paidAt ? new Date(paidAt) : new Date(),
                completedAt: new Date(),
            }
        });

        let totalPaid = 0;
        let updatedInvoice = null;
        let updateData = {};

        if (invoiceId) {
            // Calculate total paid amount for this invoice
            const allInvoicePayments = await prisma.payment.aggregate({
                where: {
                    invoiceId,
                    status: 'Success'
                },
                _sum: { amount: true }
            });

            totalPaid = allInvoicePayments._sum.amount || 0;

            // Update invoice paidAmount and status
            updateData = {
                paidAmount: totalPaid,
                paidAt: new Date(),
            };

            // Mark as Paid if fully paid, else PartiallyPaid
            if (totalPaid >= invoice.totalAmount) {
                updateData.status = 'Paid';
            } else if (totalPaid > 0) {
                updateData.status = 'PartiallyPaid';
            }

            updatedInvoice = await prisma.invoice.update({
                where: { id: invoiceId },
                data: updateData
            });
        }

        // --- Banking Hub & Ledger Integration ---
        try {
            // 1. Create Bank Transaction & Update Balance (via Auto Service)
            await bankTransactionAutoService.createFromCustomerPayment(
                {
                    ...payment,
                    customerName: customerId ? (invoice?.customer?.name || salesOrder?.customer?.name) : null,
                    invoice: invoice || null
                },
                companyId
            );

            // 2. Create Ledger Entry
            await doubleEntryService.createCustomerPaymentEntry(
                {
                    ...payment,
                    customerName: customerId ? (invoice?.customer?.name || salesOrder?.customer?.name) : null,
                    invoice: invoice || null
                },
                companyId,
                req.auth?.userId
            );
        } catch (bankingError) {
            logger.error('Banking/Ledger update failed during manual recording:', bankingError);
        }

        logger.info(`💵 Manual payment recorded: ₹${amount} for ${invoiceId ? `invoice ${invoice.invoiceNumber}` : `order ${salesOrder.orderNumber}`}`);

        // Presign receipt URL before response
        if (payment.receiptUrl) {
            payment.receiptUrl = await getPresignedUrl(payment.receiptUrl);
        }

        res.json({
            success: true,
            message: `Payment of ₹${amount} recorded successfully`,
            data: {
                payment,
                invoice: invoiceId ? {
                    id: invoiceId,
                    invoiceNumber: invoice.invoiceNumber,
                    totalAmount: invoice.totalAmount,
                    paidAmount: totalPaid,
                    status: updateData.status || invoice.status
                } : null,
                salesOrder: salesOrderId ? {
                    id: salesOrderId,
                    orderNumber: salesOrder.orderNumber,
                    totalAmount: salesOrder.totalAmount,
                    status: salesOrder.status
                } : null
            }
        });

        // Audit Log entry
        setImmediate(async () => {
            try {
                await auditService.logPaymentAction({
                    payment,
                    action: 'RECORD_MANUAL_PAYMENT',
                    userId,
                    employeeId,
                    req
                });
            } catch (err) {
                console.error(`Audit logging failed for manual payment recording: ${err.message}`);
            }
        });
    } catch (error) {
        logger.error('Record manual payment error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to record payment'
        });
    }
};

/**
 * Get payments for a specific invoice
 */
export const getInvoicePayments = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;
        const { invoiceId } = req.params;

        const payments = await prisma.payment.findMany({
            where: {
                invoiceId,
                companyId
            },
            orderBy: { initiatedAt: 'desc' }
        });

        // Presign receipt URLs
        const mappedPayments = await Promise.all(payments.map(async (p) => {
            if (p.receiptUrl) {
                p.receiptUrl = await getPresignedUrl(p.receiptUrl);
            }
            return p;
        }));

        res.json({
            success: true,
            data: mappedPayments
        });
    } catch (error) {
        logger.error('Get invoice payments error:', error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

/**
 * Approve a pending payment (submitted by customer)
 * Updates payment status to Success and updates invoice paidAmount
 */
export const approvePayment = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;
        const { paymentId } = req.params;

        // Use unified service for atomic update
        const updatedPayment = await paymentService.confirmPaymentAndSync(paymentId, companyId, {
            userId: req.auth?.userId,
            notes: 'Approved via Invoice Controller'
        });

        // Fetch invoice for response data and receipt generation (if needed)
        const invoice = await prisma.invoice.findUnique({
            where: { id: updatedPayment.invoiceId },
            include: { company: true, customer: true }
        });

        // The confirmPaymentAndSync service already handles receipt generation for Success payments,
        // but we need to ensure the most updated payment data is returned.

        // Pre-sign receipt URL if it exists
        if (updatedPayment.receiptUrl) {
            updatedPayment.receiptUrl = await getPresignedUrl(updatedPayment.receiptUrl);
        }

        res.json({
            success: true,
            message: `Payment of ₹${updatedPayment.amount} approved successfully`,
            data: {
                payment: updatedPayment,
                invoice: {
                    id: invoice.id,
                    invoiceNumber: invoice.invoiceNumber,
                    totalAmount: invoice.totalAmount,
                    paidAmount: invoice.paidAmount,
                    status: invoice.status
                }
            }
        });

        // Audit Log
        setImmediate(async () => {
            try {
                await auditService.logPaymentAction({
                    payment: updatedPayment,
                    action: 'APPROVE_PAYMENT',
                    userId: req.auth?.userId,
                    req
                });
            } catch (err) {
                console.error(`Audit logging failed for payment approval: ${err.message}`);
            }
        });
    } catch (error) {
        logger.error('Approve payment error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to approve payment'
        });
    }
};

/**
 * Reject a pending payment (submitted by customer)
 * Updates payment status to Failed
 */
export const rejectPayment = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;
        const { paymentId } = req.params;
        const { reason } = req.body;

        // Get the payment
        const payment = await prisma.payment.findFirst({
            where: {
                id: paymentId,
                companyId,
                status: 'Pending'
            },
            include: {
                invoice: { select: { invoiceNumber: true } }
            }
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: 'Pending payment not found'
            });
        }

        // Update payment status to Failed
        const updatedPayment = await prisma.payment.update({
            where: { id: paymentId },
            data: {
                status: 'Failed',
                metadata: {
                    ...(payment.metadata || {}),
                    rejectedBy: req.auth?.userId,
                    rejectedAt: new Date().toISOString(),
                    rejectionReason: reason || 'Payment verification failed'
                }
            }
        });

        logger.info(`❌ Payment rejected: ₹${payment.amount} for invoice ${payment.invoice.invoiceNumber}`);

        res.json({
            success: true,
            message: 'Payment rejected',
            data: { payment: updatedPayment }
        });

        // Audit Log
        setImmediate(async () => {
            try {
                await auditService.logPaymentAction({
                    payment: updatedPayment,
                    action: 'REJECT_PAYMENT',
                    userId: req.auth?.userId,
                    req,
                    metadata: { reason }
                });
            } catch (err) {
                console.error(`Audit logging failed for payment rejection: ${err.message}`);
            }
        });
    } catch (error) {
        logger.error('Reject payment error:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to reject payment'
        });
    }
};
