import Razorpay from 'razorpay';
import crypto from 'crypto';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import { notifyInvoicePaid, notifyPaymentReceived } from '../notification/notificationEventEmitter.js';
import { emitToUser, broadcastToCompany } from '../notification/socketService.js';
import bankTransactionAutoService from '../banking/bankTransactionAutoService.js';
import doubleEntryService from '../accounting/doubleEntryService.js';
import requestReviewService from '../growth/RequestReviewService.js';
import dotenv from 'dotenv';
dotenv.config();
import DocumentNumberService from '../document/documentNumberService.js';
import { generatePaymentReceiptPDFBuffer } from '../../utils/invoice/pdfGenerator.js';
import { uploadBufferToS3 } from '../../utils/invoice/s3Upload.js';

const logger = createLogger('paymentService');

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

export class PaymentService {
    /**
     * Create payment link for invoice
     */
    async createPaymentLink(invoiceId, companyId) {
        const invoice = await prisma.invoice.findUnique({
            where: { id: invoiceId },
            include: { customer: true, company: true },
        });

        if (!invoice) throw new Error('Invoice not found');
        if (invoice.companyId !== companyId) throw new Error('Unauthorized');
        if (invoice.status === 'Paid') throw new Error('Invoice already paid');

        // Check for existing successful payment - prevent duplicate payments
        const existingSuccessfulPayment = await prisma.payment.findFirst({
            where: {
                invoiceId,
                status: 'Success'
            }
        });
        if (existingSuccessfulPayment) {
            throw new Error('Invoice already has a successful payment');
        }

        // Create Razorpay order
        const order = await razorpay.orders.create({
            amount: Math.round(invoice.totalAmount * 100), // Convert to paise
            currency: 'INR',
            receipt: invoice.invoiceNumber,
            notes: {
                invoiceId: invoice.id,
                companyId: invoice.companyId,
                customerId: invoice.customerId,
            },
        });

        // Generate unique payment token
        const paymentToken = crypto.randomBytes(32).toString('hex');
        const paymentLink = `${process.env.FRONTEND_URL}/pay/${paymentToken}`;
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + 30); // 30 days validity

        // Update invoice with payment link
        await prisma.invoice.update({
            where: { id: invoiceId },
            data: {
                paymentLink,
                paymentLinkExpiry: expiryDate,
            },
        });

        // Create payment record
        const payment = await prisma.payment.create({
            data: {
                invoiceId: invoice.id,
                companyId: invoice.companyId,
                customerId: invoice.customerId,
                amount: invoice.totalAmount,
                currency: 'INR',
                status: 'Pending',
                gateway: 'Razorpay',
                gatewayOrderId: order.id,
                customerEmail: invoice.customer.email,
                customerPhone: invoice.customer.phone,
                customerName: invoice.customer.name,
            },
        });

        logger.info(`Payment link created for invoice ${invoice.invoiceNumber}`);

        return {
            paymentLink,
            orderId: order.id,
            amount: invoice.totalAmount,
            payment,
        };
    }

    /**
     * Verify Razorpay payment signature
     */
    verifyPaymentSignature(orderId, paymentId, signature) {
        const text = `${orderId}|${paymentId}`;
        const generated_signature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(text)
            .digest('hex');

        return generated_signature === signature;
    }

    /**
     * Handle payment success
     */
    async handlePaymentSuccess(paymentData) {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = paymentData;

        // Verify signature
        const isValid = this.verifyPaymentSignature(
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        );

        if (!isValid) {
            throw new Error('Invalid payment signature');
        }

        // Find payment record
        const payment = await prisma.payment.findFirst({
            where: { gatewayOrderId: razorpay_order_id },
            include: { invoice: { include: { customer: true, company: true } } },
        });

        if (!payment) throw new Error('Payment record not found');

        // Atomic Confirmation & Sync
        const updatedPayment = await this.confirmPaymentAndSync(payment.id, payment.companyId, {
            method: 'Card', // Default to Card for online payments, or extract from razorpay payment info
            reference: razorpay_payment_id,
            paymentDate: new Date(),
            notes: `Razorpay Payment: ${razorpay_payment_id}`,
            extraData: {
                gatewayOrderId: razorpay_order_id,
                gatewayPaymentId: razorpay_payment_id,
                gatewaySignature: razorpay_signature
            }
        });

        // Send confirmation email
        await this.sendPaymentConfirmation(payment);

        // CREATE ADMIN NOTIFICATION for payment received
        try {
            const company = payment.invoice.company;
            const customer = payment.invoice.customer;
            const invoice = payment.invoice;

            // Notify company admin about payment received
            await notifyPaymentReceived({
                companyId: company.id,
                userId: company.createdById, // Notify company owner
                payment: updatedPayment,
                customer: customer,
            });

            // Also notify about invoice being paid
            await notifyInvoicePaid({
                companyId: company.id,
                userId: company.createdById,
                invoice: invoice,
                payment: updatedPayment,
            });

            logger.info(`Admin notification sent for payment on invoice ${invoice.invoiceNumber}`);
        } catch (notifError) {
            // Don't fail the payment if notification fails
            logger.error('Failed to create admin notification:', notifError);
        }

        // CREATE CUSTOMER NOTIFICATION (for portal users)
        try {
            const customerId = payment.customerId;
            const invoice = payment.invoice;
            const newStatus = (invoice.paidAmount || 0) >= invoice.totalAmount ? 'Paid' : 'PartiallyPaid';

            await prisma.customerNotification.create({
                data: {
                    customerId,
                    companyId: payment.companyId,
                    type: 'PaymentReceived',
                    title: 'Payment Successful',
                    message: `Your payment of ₹${payment.amount.toLocaleString()} for invoice ${invoice.invoiceNumber} has been confirmed. ${newStatus === 'Paid' ? 'Invoice is now fully paid.' : `Remaining balance: ₹${(invoice.totalAmount - (invoice.paidAmount || 0)).toLocaleString()}`}`,
                    relatedType: 'payment',
                    relatedId: payment.id
                }
            });
            logger.info(`Customer notification created for payment ${payment.id}`);
        } catch (custNotifError) {
            logger.error('Failed to create customer notification:', custNotifError);
        }

        logger.info(`Payment successful for invoice ${payment.invoice.invoiceNumber}`);

        return updatedPayment;
    }

    /**
     * Handle payment failure
     */
    async handlePaymentFailure(orderId, reason) {
        const payment = await prisma.payment.findFirst({
            where: { gatewayOrderId: orderId },
        });

        if (payment) {
            await prisma.payment.update({
                where: { id: payment.id },
                data: {
                    status: 'Failed',
                    failureReason: reason,
                },
            });
        }

        logger.warn(`Payment failed for order ${orderId}: ${reason}`);
    }

    /**
     * Send payment confirmation email
     */
    async sendPaymentConfirmation(payment) {
        try {
            const invoice = payment.invoice;
            const customer = invoice.customer;
            const company = invoice.company;

            logger.info(`Sending payment confirmation to ${customer.email} for invoice ${invoice.invoiceNumber}`);

            // Create payment confirmation email
            const emailHtml = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .success-icon { font-size: 60px; margin-bottom: 20px; }
        .amount { font-size: 36px; font-weight: bold; color: #10b981; margin: 20px 0; }
        .details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
        .detail-label { color: #666; }
        .detail-value { font-weight: bold; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div class="success-icon">✅</div>
            <h1>Payment Successful!</h1>
            <p>Thank you for your payment</p>
        </div>
        <div class="content">
            <div class="amount">₹${payment.amount.toFixed(2)}</div>
            
            <div class="details">
                <div class="detail-row">
                    <span class="detail-label">Invoice Number</span>
                    <span class="detail-value">${invoice.invoiceNumber}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Payment ID</span>
                    <span class="detail-value">${payment.gatewayPaymentId || 'N/A'}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Payment Date</span>
                    <span class="detail-value">${new Date(payment.completedAt).toLocaleDateString()}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Payment Method</span>
                    <span class="detail-value">${payment.method || 'Online'}</span>
                </div>
                <div class="detail-row">
                    <span class="detail-label">Status</span>
                    <span class="detail-value" style="color: #10b981;">✓ Paid</span>
                </div>
            </div>

            <p style="margin-top: 30px;">
                Your payment has been successfully processed. A receipt has been generated and your invoice is now marked as paid.
            </p>

            <p style="color: #666; font-size: 14px; margin-top: 20px;">
                If you have any questions about this payment, please contact ${company.name} at ${company.email} or ${company.phone}.
            </p>
        </div>
        <div class="footer">
            <p>This is an automated payment confirmation from ${company.name}</p>
            <p>Please do not reply to this email</p>
        </div>
    </div>
</body>
</html>
            `;

            // Send email using the existing email utility
            const nodemailer = await import('nodemailer');
            const transporter = nodemailer.default.createTransport({
                host: process.env.EMAIL_HOST,
                port: parseInt(process.env.EMAIL_PORT || '465'),
                secure: true,
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS,
                },
            });

            await transporter.sendMail({
                from: `"${company.name}" <${process.env.EMAIL_USER}>`,
                to: customer.email,
                subject: `✅ Payment Confirmation - Invoice ${invoice.invoiceNumber}`,
                html: emailHtml,
            });

            logger.info(`Payment confirmation email sent to ${customer.email}`);

        } catch (error) {
            logger.error('Error sending payment confirmation:', error);
        }
    }

    /**
     * Get payment details by token
     */
    async getPaymentDetailsByToken(token) {
        const invoice = await prisma.invoice.findFirst({
            where: { paymentLink: { endsWith: token } },
            include: {
                customer: true,
                company: true,
                items: true,
            },
        });

        if (!invoice) {
            throw new Error('Payment link not found or expired');
        }

        // Check if link is expired
        if (invoice.paymentLinkExpiry && new Date() > invoice.paymentLinkExpiry) {
            throw new Error('Payment link has expired');
        }

        // Check if already paid
        if (invoice.status === 'Paid') {
            throw new Error('Invoice already paid');
        }

        // Get payment record
        const payment = await prisma.payment.findFirst({
            where: { invoiceId: invoice.id, status: 'Pending' },
        });

        return {
            invoice,
            payment,
        };
    }

    /**
     * Unified Payment Confirmation Service (Best Approach)
     * Executes all financial updates (Status, Invoice, Bank, Ledger) in a single atomic transaction.
     * Prevents "drift" where payment is success but bank/ledger is missing.
     */
    async confirmPaymentAndSync(paymentId, companyId, options = {}) {
        const {
            method = 'BankTransfer',
            reference = null,
            paymentDate = new Date(),
            userId = null, // Triggered by this user
            notes = null,
            extraData = {}
        } = options;

        return await prisma.$transaction(async (tx) => {
            // 1. Fetch Payment & Invoice
            const payment = await tx.payment.findFirst({
                where: { id: paymentId, companyId },
                include: { invoice: { include: { customer: true } } }
            });

            if (!payment) throw new Error("Payment not found");
            if (payment.status !== 'Pending' && payment.status !== 'Initiated') {
                throw new Error(`Cannot confirm payment with status: ${payment.status}`);
            }

            // 2. Update Payment Status (and generate receipt)
            const receiptNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'PAYMENT_RECEIPT');

            // Re-fetch populated invoice for receipt generation
            const fullInvoice = await tx.invoice.findUnique({
                where: { id: payment.invoiceId },
                include: { customer: true, company: true }
            });

            let receiptUrl = null;
            try {
                const pdfBuffer = await generatePaymentReceiptPDFBuffer(
                    { ...payment, id: paymentId, amount: payment.amount, completedAt: paymentDate, receiptNumber: receiptNumber },
                    fullInvoice,
                    fullInvoice.company
                );
                const fileName = `RECEIPT_${receiptNumber}.pdf`;
                receiptUrl = await uploadBufferToS3(pdfBuffer, fileName, "receipts");
                logger.info(`✅ Receipt PDF generated and uploaded: ${receiptUrl}`);
            } catch (receiptError) {
                logger.error(`⚠️ Receipt generation failed for ${paymentId}: ${receiptError.message}`);
                // We DON'T fail the transaction if receipt PDF generation fails, 
                // but we logged the error. We can regenerate later if needed.
            }

            const updatedPayment = await tx.payment.update({
                where: { id: paymentId },
                data: {
                    status: 'Success',
                    method: method, // Validated enum
                    gatewayPaymentId: reference,
                    completedAt: paymentDate,
                    receiptNumber: receiptNumber,
                    receiptUrl: receiptUrl,
                    // notes field does not exist in Payment model, storing in metadata
                    metadata: {
                        ...(payment.metadata || {}),
                        notes: notes,
                        ...extraData
                    }
                }
            });

            // 3. Update Invoice Status
            if (payment.invoiceId) {
                const invoice = payment.invoice;
                const newPaidAmount = (invoice.paidAmount || 0) + payment.amount;
                const newStatus = newPaidAmount >= invoice.totalAmount ? 'Paid' : 'PartiallyPaid';

                await tx.invoice.update({
                    where: { id: payment.invoiceId },
                    data: {
                        paidAmount: newPaidAmount,
                        status: newStatus,
                        paidAt: newStatus === 'Paid' ? new Date() : invoice.paidAt
                    }
                });
            }

            // 4. Create Bank Transaction (Atomic)
            try {
                // Pass 'tx' to ensure it's part of this transaction. 
                // If this fails, the whole block rolls back.
                await bankTransactionAutoService.createFromCustomerPayment(
                    {
                        ...updatedPayment,
                        paymentDate: updatedPayment.completedAt,
                        reference: updatedPayment.gatewayPaymentId,
                        invoice: payment.invoice,
                        customerName: payment.invoice?.customer?.name
                    },
                    companyId,
                    tx
                );
            } catch (bankError) {
                logger.error(`[Atomic] Bank Sync Failed for ${paymentId}: ${bankError.message}`);
                throw new Error(`Bank Transaction Failed: ${bankError.message}`); // Force Rollback
            }

            // 5. Create Ledger Entry (Atomic)
            try {
                await doubleEntryService.createCustomerPaymentEntry({
                    ...updatedPayment,
                    invoice: payment.invoice,
                    customerName: payment.invoice?.customer?.name
                }, companyId, userId || 'SYSTEM', tx);
            } catch (ledgerError) {
                logger.error(`[Atomic] Ledger Sync Failed for ${paymentId}: ${ledgerError.message}`);
                throw new Error(`Ledger Entry Failed: ${ledgerError.message}`); // Force Rollback
            }

            logger.info(`✅ Atomic Payment Confirmation Complete for ${paymentId}`);

            // --- GROWTH TRIGGER: Golden Moment ---
            // If invoice is fully paid and on-time/early, ask for a review
            try {
                if (payment.invoiceId) {
                    const invoice = payment.invoice;
                    // Check if fully paid
                    const totalPaid = (invoice.paidAmount || 0) + payment.amount;

                    if (totalPaid >= invoice.totalAmount) {
                        // Check if on time (or no due date)
                        const isEarlyOrOnTime = !invoice.dueDate || new Date() <= new Date(invoice.dueDate);

                        if (isEarlyOrOnTime) {
                            // Don't await - let this happen in background
                            requestReviewService.requestReview({
                                companyId,
                                customerId: invoice.customerId,
                                invoiceId: invoice.id
                            }).catch(err => logger.warn(`Background review request failed: ${err.message}`));
                        }
                    }
                }
            } catch (growthError) {
                // Never block the payment transaction for growth features
                logger.warn(`Growth trigger failed: ${growthError.message}`);
            }

            // --- FEATURE UNLOCKED: Socket Notifications ---
            try {
                // 1. Notify Customer (Portal Toast)
                if (payment.invoice && payment.invoice.customerId) {
                    emitToUser({
                        companyId,
                        data: { customerId: payment.invoice.customerId },
                        event: 'FEATURE_UNLOCKED',
                        data: {
                            title: 'Premium Features Unlocked! 🚀',
                            message: `Payment successful! You now have access to premium features.`,
                            type: 'success',
                            confetti: true
                        }
                    });
                }

                // 2. Notify Company Dashboard (Team Celebration)
                broadcastToCompany({
                    companyId,
                    event: 'PAYMENT_RECEIVED_TOAST',
                    data: {
                        title: 'Payment Received! 💰',
                        message: `Received ₹${payment.amount} from ${payment.invoice?.customer?.name}`,
                        amount: payment.amount,
                        customerName: payment.invoice?.customer?.name
                    }
                });

            } catch (socketError) {
                logger.warn(`Socket notification failed: ${socketError.message}`);
            }

            return updatedPayment;
        });
    }
}

// Forced reload for update fix
