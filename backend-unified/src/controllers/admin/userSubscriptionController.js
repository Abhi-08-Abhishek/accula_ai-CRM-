import subscriptionService from '../../services/admin/subscriptionService.js';
import emailService from '../../services/admin/emailService.js';
import { asyncHandler } from '../../utils/admin/helpers.js';
import { ValidationError } from '../../utils/admin/errors.js';
import prisma from '../../utils/prisma.js';

/**
 * User-facing Subscription Controller (Tenant operations)
 */
class UserSubscriptionController {
    /**
     * Get current subscription
     * GET /api/subscriptions/current
     */
    getCurrentSubscription = asyncHandler(async (req, res) => {
        const { companyId } = req;

        const subscription = await subscriptionService.getByCompanyId(companyId);

        res.json({
            success: true,
            data: subscription,
        });
    });

    /**
     * Create trial subscription
     * POST /api/subscriptions/trial
     */
    createTrial = asyncHandler(async (req, res) => {
        // Allow companyId from body for new signups where JWT doesn't have it yet
        const companyId = req.companyId || req.body.companyId;
        const { userId } = req;
        const { planType = 'Annual' } = req.body || {};

        if (!companyId) {
            return res.status(400).json({
                success: false,
                error: 'Company ID is required',
            });
        }

        const subscription = await subscriptionService.createTrialSubscription(companyId, planType);

        // Send welcome email (don't wait)
        emailService.sendTrialStartedEmail(
            { email: req.user?.email, name: req.user?.name },
            { name: req.company?.name || req.body.companyName },
            subscription
        ).catch(console.error);

        res.status(201).json({
            success: true,
            message: 'Free trial started successfully',
            data: subscription,
        });
    });

    /**
     * Upgrade subscription
     * POST /api/subscriptions/upgrade
     */
    upgradeSubscription = asyncHandler(async (req, res) => {
        const { companyId, userId } = req;
        const { planId } = req.body;

        if (!planId) {
            throw new ValidationError('Plan ID is required');
        }

        const subscription = await subscriptionService.upgradeSubscription(companyId, planId, userId);

        res.json({
            success: true,
            message: 'Subscription upgraded successfully',
            data: subscription,
        });
    });

    /**
     * Cancel subscription
     * POST /api/subscriptions/cancel
     */
    cancelSubscription = asyncHandler(async (req, res) => {
        const { companyId, userId } = req;
        const { reason, cancelImmediately = false } = req.body || {};

        const subscription = await subscriptionService.cancelSubscription(
            companyId,
            reason,
            userId,
            cancelImmediately
        );

        // Send cancellation email
        emailService.sendSubscriptionCancelledEmail(
            { email: req.user?.email, name: req.user?.name },
            { name: req.company?.name },
            subscription
        ).catch(console.error);

        res.json({
            success: true,
            message: 'Subscription cancelled successfully',
            data: subscription,
        });
    });

    /**
     * Get subscription history
     * GET /api/subscriptions/history
     */
    getHistory = asyncHandler(async (req, res) => {
        const { companyId } = req;

        const history = await subscriptionService.getHistory(companyId);

        res.json({
            success: true,
            data: history,
        });
    });

    /**
     * Check subscription status
     * GET /api/subscriptions/status
     */
    checkStatus = asyncHandler(async (req, res) => {
        const { companyId } = req;

        const isActive = await subscriptionService.isActive(companyId);

        res.json({
            success: true,
            data: {
                isActive,
            },
        });
    });

    /**
     * Get subscription usage vs limits
     * GET /api/subscriptions/usage
     */
    getUsage = asyncHandler(async (req, res) => {
        const { companyId } = req;

        const subscription = await subscriptionService.getByCompanyId(companyId);
        const plan = subscription.plan;

        // Get current counts from respective services (simplified for now)
        // In production, these would call the actual services
        const usage = {
            invoices: {
                used: 0,
                limit: plan?.maxInvoices || null,
                unlimited: plan?.maxInvoices === null,
            },
            companies: {
                used: 1, // At least the current company
                limit: plan?.maxCompanies || 1,
                unlimited: plan?.maxCompanies === null,
            },
            users: {
                used: 1, // At least the current user
                limit: plan?.maxUsers || 1,
                unlimited: plan?.maxUsers === null,
            },
            teams: {
                used: 0,
                limit: plan?.maxTeams ?? 0,
                unlimited: plan?.maxTeams === null,
            },
        };

        // Get actual counts from database using shared prisma client
        try {
            const invoiceCount = await prisma.invoice.count({
                where: { companyId }
            });
            usage.invoices.used = invoiceCount;

            const teamCount = await prisma.team.count({
                where: { companyId }
            });
            usage.teams.used = teamCount;

            // Count companies for the user who created this company
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { createdById: true }
            });
            if (company?.createdById) {
                const companyCount = await prisma.company.count({
                    where: { createdById: company.createdById }
                });
                usage.companies.used = companyCount;
            }
        } catch (err) {
            console.error('Failed to get usage counts:', err.message);
        }

        // Get features from plan
        const features = plan?.features || {};

        res.json({
            success: true,
            data: {
                subscription: {
                    id: subscription.id,
                    status: subscription.status,
                    planName: plan?.displayName || plan?.name,
                    planType: plan?.planType,
                    price: plan?.price || 0,
                    currentPeriodEnd: subscription.currentPeriodEnd,
                    trialEnd: subscription.trialEnd,
                },

                usage,
                features,
                limits: {
                    maxInvoices: plan?.maxInvoices,
                    maxCompanies: plan?.maxCompanies,
                    maxUsers: plan?.maxUsers,
                    maxTeams: plan?.maxTeams,
                },
            },
        });
    });
}

export default new UserSubscriptionController();
