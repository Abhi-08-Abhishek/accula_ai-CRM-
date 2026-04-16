import { createLogger } from '../../common/middleware/logger.js';
import billingService from '../../services/admin/billingService.js';
import subscriptionService from '../../services/admin/subscriptionService.js';
// Keep repository imports consistent with actual folder name "Admin"
import invoiceRepo from '../../repositories/admin/invoiceRepository.js';
import emailService from '../../services/admin/emailService.js';
import pdfGenerator from '../../utils/admin/pdfGenerator.js';
import { uploadInvoicePDF, getDownloadUrl } from '../../utils/admin/s3Service.js';
import { asyncHandler } from '../../utils/admin/helpers.js';
import { ValidationError } from '../../utils/admin/errors.js';

const logger = createLogger('billingController');

/**
 * Billing Controller
 */
class BillingController {
    /**
     * Create payment order for subscription
     * POST /api/billing/create-order
     */
    createOrder = asyncHandler(async (req, res) => {
        // Allow companyId from body for new signups where JWT doesn't have it yet
        const companyId = req.companyId || req.body.companyId;
        const { planId, amount } = req.body;

        if (!companyId) {
            throw new ValidationError('Company ID is required');
        }

        if (!planId || !amount) {
            throw new ValidationError('Plan ID and amount are required');
        }

        // Try to get existing subscription, or create one
        let subscription = await subscriptionService.getByCompanyId(companyId);

        // If no subscription exists, create a trial subscription first
        if (!subscription) {
            logger.info(`No subscription found for company ${companyId}, creating trial subscription...`);
            subscription = await subscriptionService.createTrialSubscription(companyId, 'FreeTrial');
        }

        // Safety check: ensure we have a valid subscription
        if (!subscription) {
            return res.status(500).json({
                success: false,
                error: 'Failed to create or retrieve subscription. Please contact support.',
            });
        }

        // Validate: Check if user already has an active subscription for the same plan
        if (subscription.status === 'Active' && subscription.planId === planId) {
            return res.status(400).json({
                success: false,
                error: 'You already have an active subscription for this plan. Please choose a different plan or wait until your current subscription expires.',
            });
        }

        // Additional validation: Check if user has paid for this plan recently (within billing period)
        if (subscription.plan && subscription.plan.price > 0) {
            const now = new Date();
            const periodEnd = subscription.currentPeriodEnd ? new Date(subscription.currentPeriodEnd) : null;

            if (periodEnd && periodEnd > now && subscription.planId === planId) {
                return res.status(400).json({
                    success: false,
                    error: 'You have already paid for this plan. Your subscription is active until ' + periodEnd.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }),
                });
            }
        }

        const order = await billingService.createPaymentOrder(
            amount,
            'INR',
            companyId,
            subscription.id
        );

        res.json({
            success: true,
            data: {
                orderId: order.id,
                amount: order.amount,
                currency: order.currency,
                razorpayKey: process.env.RAZORPAY_KEY_ID,
            },
        });
    });

    /**
     * Verify payment and activate subscription
     * POST /api/billing/verify-payment
     */
    verifyPayment = asyncHandler(async (req, res) => {
        // Allow companyId from body for new signups where JWT doesn't have it yet
        const companyId = req.companyId || req.body.companyId;
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature, planId, planType } = req.body;

        if (!companyId) {
            throw new ValidationError('Company ID is required');
        }

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            throw new ValidationError('Payment details are required');
        }

        // Verify signature
        const isValid = await billingService.verifyPaymentSignature(
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        );

        if (!isValid) {
            return res.status(400).json({
                success: false,
                error: 'Invalid payment signature',
            });
        }

        // Use planId directly if provided, otherwise fall back to planType for backwards compatibility
        let targetPlanId = planId || null;

        logger.info(`verifyPayment received planId: "${planId}", planType: "${planType}"`);

        // If no planId but planType is provided, try to map it (backwards compatibility)
        if (!targetPlanId && planType) {
            // Map common plan type names to actual types for lookup
            let lookupType = planType;
            if (planType === 'standard' || planType === 'Standard') {
                lookupType = 'Monthly';
            } else if (planType === 'pro' || planType === 'Pro') {
                lookupType = 'Enterprise';
            } else if (planType === 'monthly') {
                lookupType = 'Monthly';
            } else if (planType === 'annual') {
                lookupType = 'Annual';
            }
            logger.info(`No planId provided, will use planType lookup: ${lookupType}`);
            targetPlanId = lookupType; // This will be used to look up the plan by type
        }

        if (!targetPlanId) {
            logger.warn(`WARNING: No planId or planType provided! Subscription plan will NOT be updated.`);
        } else {
            logger.info(`Using targetPlanId: "${targetPlanId}"`);
        }

        // Activate subscription with the plan ID
        const subscription = await subscriptionService.activateSubscription(
            companyId,
            razorpay_order_id,
            razorpay_payment_id,
            targetPlanId
        );

        // Create invoice for the payment (as Paid since payment is already verified)
        if (subscription.plan) {
            try {
                await billingService.createInvoice(
                    subscription.id,
                    companyId,
                    subscription.plan.price,
                    subscription.currentPeriodStart,
                    subscription.currentPeriodEnd,
                    {
                        status: 'Paid',
                        paidAt: new Date(),
                        razorpayOrderId: razorpay_order_id,
                        razorpayPaymentId: razorpay_payment_id
                    }
                );
            } catch (invoiceError) {
                console.error('Failed to create invoice:', invoiceError);
            }
        }

        // Send activation email
        emailService.sendSubscriptionActivatedEmail(
            { email: req.user?.email, name: req.user?.name },
            { name: req.company?.name },
            subscription
        ).catch(console.error);

        res.json({
            success: true,
            message: 'Payment verified and subscription activated',
            data: subscription,
        });
    });

    /**
     * Get billing invoices
     * GET /api/billing/invoices
     */
    getInvoices = asyncHandler(async (req, res) => {
        const { companyId } = req;

        const invoices = await invoiceRepo.findByCompanyId(companyId);

        res.json({
            success: true,
            data: invoices,
        });
    });

    /**
     * Get invoice by ID
     * GET /api/billing/invoices/:id
     */
    getInvoiceById = asyncHandler(async (req, res) => {
        const { id } = req.params;

        const invoice = await invoiceRepo.findById(id);

        if (!invoice) {
            return res.status(404).json({
                success: false,
                error: 'Invoice not found',
            });
        }

        res.json({
            success: true,
            data: invoice,
        });
    });

    /**
     * Retry failed payment
     * POST /api/billing/retry-payment/:invoiceId
     */
    retryPayment = asyncHandler(async (req, res) => {
        const { invoiceId } = req.params;

        const order = await billingService.retryPayment(invoiceId);

        if (!order) {
            return res.status(400).json({
                success: false,
                error: 'Cannot retry payment',
            });
        }

        res.json({
            success: true,
            message: 'Payment retry initiated',
            data: {
                orderId: order.id,
                amount: order.amount,
                razorpayKey: process.env.RAZORPAY_KEY_ID,
            },
        });
    });

    /**
     * Download invoice as PDF
     * GET /api/billing/invoices/:id/download
     * Returns pre-signed S3 URL for PDF download
     */
    downloadInvoice = asyncHandler(async (req, res) => {
        const { id } = req.params;
        const companyId = req.companyId || req.headers['x-company-id'];

        const invoice = await invoiceRepo.findById(id);

        if (!invoice) {
            return res.status(404).json({
                success: false,
                error: 'Invoice not found',
            });
        }

        // Verify the invoice belongs to the company
        if (invoice.companyId !== companyId) {
            return res.status(403).json({
                success: false,
                error: 'Access denied',
            });
        }

        // Check if PDF already exists in S3
        if (invoice.pdfUrl) {
            try {
                const downloadUrl = await getDownloadUrl(invoice.pdfUrl, 3600);
                return res.json({
                    success: true,
                    data: {
                        downloadUrl,
                        invoiceNumber: invoice.invoiceNumber,
                        expiresIn: 3600, // URL valid for 1 hour
                    },
                });
            } catch (error) {
                console.warn('⚠️ Existing S3 URL invalid, regenerating PDF...');
            }
        }

        // Get company info from the subscription relation
        const company = invoice.subscription?.company;

        // Prepare invoice data for the template
        const invoiceData = {
            invoiceNumber: invoice.invoiceNumber,
            createdAt: invoice.createdAt,
            status: invoice.status,
            billingPeriodStart: invoice.billingPeriodStart,
            billingPeriodEnd: invoice.billingPeriodEnd,
            amount: invoice.amount,
            tax: invoice.tax,
            totalAmount: invoice.totalAmount,
            company: company ? {
                name: company.name,
                email: company.email,
                address: company.address
            } : { name: 'Customer' },
            plan: invoice.subscription?.plan || {
                displayName: 'Subscription Plan',
                description: 'Monthly subscription service'
            }
        };

        try {
            logger.info(`Generating PDF for invoice: ${invoice.invoiceNumber}`);
            const pdfBuffer = await pdfGenerator.generateInvoicePDF(invoiceData);
            logger.info(`PDF generated, size: ${pdfBuffer.length} bytes`);

            // Upload to S3
            logger.info('Uploading to S3...');
            const { s3Url, downloadUrl } = await uploadInvoicePDF(
                pdfBuffer,
                invoice.invoiceNumber,
                companyId
            );

            // Store S3 URL in invoice record for future requests
            await invoiceRepo.update(invoice.id, { pdfUrl: s3Url });
            logger.info('Invoice PDF stored in S3');

            return res.json({
                success: true,
                data: {
                    downloadUrl,
                    s3Url,
                    invoiceNumber: invoice.invoiceNumber,
                    expiresIn: 3600,
                },
            });
        } catch (error) {
            logger.error(`PDF generation/upload error: ${error.message}`);
            return res.status(500).json({
                success: false,
                error: 'Failed to generate PDF invoice',
                details: error.message
            });
        }
    });
}

export default new BillingController();
