import razorpay from '../../config/admin/razorpay.js';
import invoiceRepo from '../../repositories/admin/invoiceRepository.js';
import subscriptionService from '../../services/admin/subscriptionService.js';
import { generateInvoiceNumber, calculateNextRetry } from '../../utils/admin/helpers.js';
import { PaymentError } from '../../utils/admin/errors.js';
import config from '../../config/admin/index.js';

/**
 * Razorpay Billing Service
 */
class BillingService {
    /**
     * Create Razorpay subscription
     */
    async createRazorpaySubscription(planId, companyId, customerDetails) {
        try {
            // Create or get customer
            const customer = await this.createOrGetCustomer(customerDetails);

            // Create subscription
            const subscription = await razorpay.subscriptions.create({
                plan_id: planId,
                customer_id: customer.id,
                total_count: 12, // For annual: 1 payment, for monthly: 12 payments
                quantity: 1,
                customer_notify: 1,
                notes: {
                    companyId,
                },
            });

            return {
                subscriptionId: subscription.id,
                customerId: customer.id,
                status: subscription.status,
            };
        } catch (error) {
            console.error('Razorpay subscription creation failed:', error);
            throw new PaymentError('Failed to create subscription', error);
        }
    }

    /**
     * Create or get Razorpay customer
     */
    async createOrGetCustomer(customerDetails) {
        try {
            const customer = await razorpay.customers.create({
                name: customerDetails.name,
                email: customerDetails.email,
                contact: customerDetails.phone || '',
                notes: {
                    companyId: customerDetails.companyId,
                },
            });

            return customer;
        } catch (error) {
            console.error('Razorpay customer creation failed:', error);
            throw new PaymentError('Failed to create customer', error);
        }
    }

    /**
     * Create payment order for subscription
     */
    async createPaymentOrder(amount, currency, companyId, subscriptionId) {
        try {
            // Receipt must be max 40 chars
            const shortSubId = subscriptionId.slice(-8);
            const timestamp = Date.now().toString().slice(-8);
            const receipt = `rcpt_${shortSubId}_${timestamp}`;

            const order = await razorpay.orders.create({
                amount: amount, // Already in paise from frontend
                currency: currency || 'INR',
                receipt: receipt,
                notes: {
                    companyId,
                    subscriptionId,
                    type: 'subscription_payment',
                },
            });

            return order;
        } catch (error) {
            console.error('Razorpay order creation failed:', error);
            throw new PaymentError('Failed to create payment order', error);
        }
    }

    /**
     * Verify payment signature
     */
    async verifyPaymentSignature(orderId, paymentId, signature) {
        try {
            const crypto = await import('crypto');
            const generatedSignature = crypto
                .createHmac('sha256', config.razorpay.keySecret)
                .update(`${orderId}|${paymentId}`)
                .digest('hex');

            return generatedSignature === signature;
        } catch (error) {
            console.error('Signature verification failed:', error);
            return false;
        }
    }

    /**
     * Create subscription invoice
     */
    async createInvoice(subscriptionId, companyId, amount, billingPeriodStart, billingPeriodEnd, options = {}) {
        const invoiceNumber = generateInvoiceNumber();
        const dueDate = new Date();
        dueDate.setDate(dueDate.getDate() + 7); // 7 days to pay

        const invoiceData = {
            subscriptionId,
            companyId,
            invoiceNumber,
            amount,
            tax: 0, // Add GST calculation if needed
            totalAmount: amount,
            currency: 'INR',
            billingPeriodStart,
            billingPeriodEnd,
            status: options.status || 'Pending',
            dueDate,
        };

        // Add payment details if provided (for already paid invoices)
        if (options.paidAt) invoiceData.paidAt = options.paidAt;
        if (options.razorpayOrderId) invoiceData.razorpayOrderId = options.razorpayOrderId;
        if (options.razorpayPaymentId) invoiceData.razorpayPaymentId = options.razorpayPaymentId;

        const invoice = await invoiceRepo.create(invoiceData);

        return invoice;
    }

    /**
     * Mark invoice as paid
     */
    async markInvoicePaid(invoiceId, razorpayPaymentId, paymentMethod) {
        const invoice = await invoiceRepo.update(invoiceId, {
            status: 'Paid',
            paidAt: new Date(),
            razorpayPaymentId,
            paymentMethod,
        });

        return invoice;
    }

    /**
     * Mark invoice as failed
     */
    async markInvoiceFailed(invoiceId, attemptCount) {
        const nextRetry = calculateNextRetry(attemptCount, config.subscription.paymentRetryIntervalHours);

        const invoice = await invoiceRepo.update(invoiceId, {
            status: 'Failed',
            attemptCount,
            lastAttemptAt: new Date(),
            nextRetryAt: attemptCount < config.subscription.paymentRetryAttempts ? nextRetry : null,
        });

        return invoice;
    }

    /**
     * Retry failed payment
     */
    async retryPayment(invoiceId) {
        const invoice = await invoiceRepo.findById(invoiceId);

        if (!invoice || invoice.status !== 'Failed') {
            return null;
        }

        if (invoice.attemptCount >= config.subscription.paymentRetryAttempts) {
            // Max retries reached, mark subscription as past due
            await subscriptionService.markPastDue(invoice.subscriptionId);
            return null;
        }

        // Create new payment order
        const order = await this.createPaymentOrder(
            invoice.totalAmount,
            invoice.currency,
            invoice.companyId,
            invoice.subscriptionId
        );

        // Update invoice with new order
        await invoiceRepo.update(invoiceId, {
            razorpayOrderId: order.id,
            attemptCount: invoice.attemptCount + 1,
            lastAttemptAt: new Date(),
        });

        return order;
    }

    /**
     * Cancel Razorpay subscription
     */
    async cancelRazorpaySubscription(razorpaySubscriptionId) {
        try {
            const subscription = await razorpay.subscriptions.cancel(razorpaySubscriptionId);
            return subscription;
        } catch (error) {
            console.error('Razorpay subscription cancellation failed:', error);
            throw new PaymentError('Failed to cancel subscription', error);
        }
    }

    /**
     * Get Razorpay subscription details
     */
    async getRazorpaySubscription(razorpaySubscriptionId) {
        try {
            const subscription = await razorpay.subscriptions.fetch(razorpaySubscriptionId);
            return subscription;
        } catch (error) {
            console.error('Failed to fetch Razorpay subscription:', error);
            throw new PaymentError('Failed to fetch subscription details', error);
        }
    }
}

export default new BillingService();
