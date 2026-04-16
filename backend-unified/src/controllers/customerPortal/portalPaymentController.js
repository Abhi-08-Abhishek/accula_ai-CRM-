import Razorpay from 'razorpay';
import crypto from 'crypto';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import { PaymentService } from '../../services/payment/paymentService.js';
import { getPresignedUrl } from '../../common/services/s3Service.js';
import dotenv from 'dotenv';
dotenv.config();

const logger = createLogger('portalPayment');
const paymentService = new PaymentService();

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

/**
 * Initiate payment for an invoice from customer portal
 */
export const initiatePayment = async (req, res) => {
    try {
        const { invoiceId } = req.params;
        const { customerId, companyId, portalAccessId } = req.portalAuth;

        // Check if customer portal access allows online payments
        const portalAccess = await prisma.customerPortalAccess.findUnique({
            where: { id: portalAccessId },
            select: { allowOnlinePayments: true }
        });

        if (!portalAccess?.allowOnlinePayments) {
            return res.status(403).json({
                success: false,
                message: 'Online payments are not enabled for your account'
            });
        }

        // Get invoice
        const invoice = await prisma.invoice.findFirst({
            where: {
                id: invoiceId,
                customerId,
                companyId
            },
            include: {
                customer: true,
                company: true
            }
        });

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        if (invoice.status === 'Paid') {
            return res.status(400).json({
                success: false,
                message: 'Invoice is already paid'
            });
        }

        // Check for existing successful payment - prevent duplicate payments
        const existingSuccessfulPayment = await prisma.payment.findFirst({
            where: {
                invoiceId,
                status: 'Success'
            }
        });
        if (existingSuccessfulPayment) {
            return res.status(400).json({
                success: false,
                message: 'Invoice already has a successful payment'
            });
        }

        // Calculate balance amount
        const balanceAmount = invoice.totalAmount - (invoice.paidAmount || 0);

        if (balanceAmount <= 0) {
            return res.status(400).json({
                success: false,
                message: 'No balance amount to pay'
            });
        }

        // Create Razorpay order
        const order = await razorpay.orders.create({
            amount: Math.round(balanceAmount * 100), // Convert to paise
            currency: 'INR',
            receipt: `portal_${invoice.invoiceNumber}`,
            notes: {
                invoiceId: invoice.id,
                companyId: invoice.companyId,
                customerId: invoice.customerId,
                source: 'customer_portal'
            }
        });

        // Create pending payment record
        const payment = await prisma.payment.create({
            data: {
                invoiceId: invoice.id,
                companyId: invoice.companyId,
                customerId: invoice.customerId,
                amount: balanceAmount,
                currency: 'INR',
                status: 'Pending',
                gateway: 'Razorpay',
                gatewayOrderId: order.id,
                customerEmail: invoice.customer.email,
                customerPhone: invoice.customer.phone,
                customerName: invoice.customer.name,
                metadata: { source: 'customer_portal' }
            }
        });

        logger.info(`Portal payment initiated for invoice ${invoice.invoiceNumber} by customer ${customerId}`);

        res.json({
            success: true,
            data: {
                orderId: order.id,
                amount: balanceAmount,
                currency: 'INR',
                razorpayKeyId: process.env.RAZORPAY_KEY_ID,
                paymentId: payment.id,
                invoice: {
                    id: invoice.id,
                    invoiceNumber: invoice.invoiceNumber,
                    totalAmount: invoice.totalAmount,
                    balanceAmount
                },
                customer: {
                    name: invoice.customer.name,
                    email: invoice.customer.email,
                    phone: invoice.customer.phone
                },
                company: {
                    name: invoice.company.name
                }
            }
        });
    } catch (error) {
        logger.error('Portal payment initiation failed:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to initiate payment'
        });
    }
};

/**
 * Verify payment after Razorpay checkout - INDUSTRIAL GRADE AUTO-COMPLETE
 * Directly confirms payment and updates invoice without manual admin approval
 */
export const verifyPayment = async (req, res) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

        // INDUSTRIAL GRADE: Delegate to unified PaymentService
        const updatedPayment = await paymentService.handlePaymentSuccess({
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        });

        // Refetch invoice to get updated status for the response
        const finalInvoice = await prisma.invoice.findUnique({
            where: { id: updatedPayment.invoiceId }
        });

        // Presign receipt URL if available
        if (updatedPayment.receiptUrl) {
            updatedPayment.receiptUrl = await getPresignedUrl(updatedPayment.receiptUrl);
        }

        res.json({
            success: true,
            message: 'Payment confirmed successfully',
            data: {
                paymentId: updatedPayment.id,
                status: 'Success',
                amount: updatedPayment.amount,
                receiptUrl: updatedPayment.receiptUrl,
                invoice: {
                    id: finalInvoice.id,
                    invoiceNumber: finalInvoice.invoiceNumber,
                    status: finalInvoice.status,
                    paidAmount: finalInvoice.paidAmount,
                    totalAmount: finalInvoice.totalAmount,
                    balanceAmount: finalInvoice.totalAmount - finalInvoice.paidAmount
                }
            }
        });
    } catch (error) {
        logger.error('Portal payment verification failed:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Payment verification failed'
        });
    }
};

/**
 * Get payment status
 */
export const getPaymentStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { customerId, companyId } = req.portalAuth;

        const payment = await prisma.payment.findFirst({
            where: {
                id,
                customerId,
                companyId
            },
            include: {
                invoice: {
                    select: {
                        invoiceNumber: true,
                        totalAmount: true,
                        status: true
                    }
                }
            }
        });

        if (!payment) {
            return res.status(404).json({
                success: false,
                message: 'Payment not found'
            });
        }

        // Presign receipt URL if available
        if (payment.receiptUrl) {
            payment.receiptUrl = await getPresignedUrl(payment.receiptUrl);
        }

        res.json({
            success: true,
            data: {
                id: payment.id,
                amount: payment.amount,
                status: payment.status,
                receiptUrl: payment.receiptUrl,
                createdAt: payment.initiatedAt,
                completedAt: payment.completedAt,
                invoice: payment.invoice
            }
        });
    } catch (error) {
        logger.error('Get payment status failed:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to get payment status'
        });
    }
};

/**
 * Submit payment confirmation for offline payments (Cash, Bank Transfer, UPI)
 * Customer notifies company that they've made a payment - awaits company verification
 */
export const submitPaymentConfirmation = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { invoiceId, amount, method, transactionId, notes } = req.body;

        // Validate required fields
        if (!invoiceId || !amount || !method) {
            return res.status(400).json({
                success: false,
                message: 'Invoice ID, amount, and payment method are required'
            });
        }

        // Validate payment method
        const validMethods = ['Cash', 'BankTransfer', 'UPI'];
        if (!validMethods.includes(method)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid payment method. Use Cash, BankTransfer, or UPI'
            });
        }

        // Get invoice and verify it belongs to customer
        const invoice = await prisma.invoice.findFirst({
            where: {
                id: invoiceId,
                customerId,
                companyId
            },
            include: {
                customer: { select: { name: true, email: true, phone: true } },
                company: { select: { name: true } }
            }
        });

        if (!invoice) {
            return res.status(404).json({
                success: false,
                message: 'Invoice not found'
            });
        }

        if (invoice.status === 'Paid') {
            return res.status(400).json({
                success: false,
                message: 'Invoice is already fully paid'
            });
        }

        // Calculate balance
        const balanceAmount = invoice.totalAmount - (invoice.paidAmount || 0);
        if (parseFloat(amount) > balanceAmount) {
            return res.status(400).json({
                success: false,
                message: `Amount exceeds balance due (₹${balanceAmount.toLocaleString('en-IN')})`
            });
        }

        // Create pending payment record for company to verify
        const payment = await prisma.payment.create({
            data: {
                invoiceId: invoice.id,
                companyId: invoice.companyId,
                customerId: invoice.customerId,
                amount: parseFloat(amount),
                currency: 'INR',
                status: 'Pending', // Awaiting company verification
                gateway: 'Manual',
                method: method,
                gatewayPaymentId: transactionId || null, // UTR/Reference number
                customerEmail: invoice.customer.email,
                customerPhone: invoice.customer.phone,
                customerName: invoice.customer.name,
                metadata: {
                    source: 'customer_portal',
                    submittedByCustomer: true,
                    transactionId: transactionId || null,
                    notes: notes || null,
                    submittedAt: new Date().toISOString()
                }
            }
        });

        logger.info(`Payment confirmation submitted by customer ${customerId} for invoice ${invoice.invoiceNumber} - Amount: ${amount}, Method: ${method}`);

        res.json({
            success: true,
            message: 'Payment confirmation submitted. Awaiting company verification.',
            data: {
                paymentId: payment.id,
                status: 'Pending',
                amount: payment.amount,
                method: payment.method,
                invoice: {
                    id: invoice.id,
                    invoiceNumber: invoice.invoiceNumber,
                    balanceAmount
                }
            }
        });
    } catch (error) {
        logger.error('Submit payment confirmation failed:', error);
        res.status(500).json({
            success: false,
            message: error.message || 'Failed to submit payment confirmation'
        });
    }
};

