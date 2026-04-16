/**
 * Subscription Enforcement Middleware
 * Shared middleware to enforce plan limits across all services
 */
import prisma from '../../utils/prisma.js';

/**
 * Get subscription and plan for a company
 */
export const getCompanySubscription = async (companyId) => {
    if (!companyId) return null;

    const subscription = await prisma.subscription.findUnique({
        where: { companyId },
        include: {
            plan: true,
        },
    });

    return subscription;
};

/**
 * Check if subscription is active
 */
export const isSubscriptionActive = (subscription) => {
    if (!subscription) return false;
    return ['Active', 'Trialing'].includes(subscription.status);
};

/**
 * Get plan limits
 */
export const getPlanLimits = (subscription) => {
    if (!subscription || !subscription.plan) {
        return {
            maxInvoices: 0,
            maxCompanies: 1,
            maxUsers: 1,
            maxTeams: 0,
            features: {},
        };
    }

    const plan = subscription.plan;
    return {
        maxInvoices: plan.maxInvoices,
        maxCompanies: plan.maxCompanies,
        maxUsers: plan.maxUsers,
        maxTeams: plan.maxTeams,
        features: plan.features || {},
    };
};

/**
 * Check if a service is enabled in the plan
 * Note: chatbot-service is enabled by default for all active subscriptions
 */
export const isServiceEnabled = (subscription, serviceName) => {
    if (!subscription || !subscription.plan) return false;
    if (!isSubscriptionActive(subscription)) return false;

    // Core features - always enabled for active subscriptions
    const coreServices = ['chatbot-service', 'reminder-service', 'team-service'];
    if (coreServices.includes(serviceName)) {
        return true;
    }

    const features = subscription.plan.features || {};
    const services = features.services || {};
    const serviceConfig = services[serviceName];

    if (typeof serviceConfig === 'boolean') {
        return serviceConfig;
    }
    if (typeof serviceConfig === 'object') {
        return serviceConfig.enabled !== false;
    }
    return false;
};

/**
 * Get service-specific limit
 */
export const getServiceLimit = (subscription, serviceName, limitKey) => {
    if (!subscription || !subscription.plan) return 0;

    const features = subscription.plan.features || {};
    const services = features.services || {};
    const serviceConfig = services[serviceName];

    if (typeof serviceConfig === 'object') {
        return serviceConfig[limitKey] || null;
    }
    return null;
};

/**
 * Middleware to check subscription status
 * Blocks requests if subscription is not active
 */
export const requireActiveSubscription = async (req, res, next) => {
    try {
        // Check multiple sources for companyId
        const companyId = req.companyId ||
            req.context?.companyId ||
            req.auth?.companyId ||
            req.headers['x-company-id'] ||
            req.user?.companyId;

        if (!companyId) {
            return res.status(400).json({
                success: false,
                message: 'Company ID required',
            });
        }

        const subscription = await getCompanySubscription(companyId);

        if (!subscription) {
            return res.status(403).json({
                success: false,
                message: 'No subscription found. Please subscribe to continue.',
                code: 'NO_SUBSCRIPTION',
            });
        }

        if (!isSubscriptionActive(subscription)) {
            return res.status(403).json({
                success: false,
                message: 'Your subscription is not active. Please renew to continue.',
                code: 'SUBSCRIPTION_INACTIVE',
                status: subscription.status,
            });
        }

        // Attach subscription to request for later use
        req.subscription = subscription;
        req.planLimits = getPlanLimits(subscription);

        next();
    } catch (error) {
        console.error('Subscription check failed:', error);
        next(error);
    }
};

/**
 * Middleware to check if a specific service is enabled
 */
export const requireService = (serviceName) => {
    return async (req, res, next) => {
        try {
            // Check multiple sources for companyId
            const companyId = req.companyId ||
                req.context?.companyId ||
                req.auth?.companyId ||
                req.user?.companyId;

            const subscription = req.subscription || await getCompanySubscription(companyId);

            if (!subscription) {
                return res.status(403).json({
                    success: false,
                    message: 'No subscription found',
                    code: 'NO_SUBSCRIPTION',
                });
            }

            if (!isServiceEnabled(subscription, serviceName)) {
                const planName = subscription.plan?.displayName || subscription.plan?.name;
                return res.status(403).json({
                    success: false,
                    message: `This feature is not available in your current plan (${planName}). Please upgrade to access this feature.`,
                    code: 'FEATURE_NOT_AVAILABLE',
                    service: serviceName,
                });
            }

            req.subscription = subscription;
            next();
        } catch (error) {
            console.error(`Service check failed for ${serviceName}:`, error);
            next(error);
        }
    };
};

/**
 * Check invoice limit before creation
 */
export const checkInvoiceLimit = async (req, res, next) => {
    try {
        // Check multiple sources for companyId
        const companyId = req.companyId ||
            req.context?.companyId ||
            req.auth?.companyId ||
            req.user?.companyId;

        // console.log('🔍 checkInvoiceLimit - companyId:', companyId);

        if (!companyId) {
            return res.status(400).json({
                success: false,
                message: 'Company ID is required to create invoices',
                code: 'COMPANY_ID_REQUIRED',
            });
        }

        const subscription = req.subscription || await getCompanySubscription(companyId);
        // console.log('🔍 checkInvoiceLimit - subscription:', subscription ? { status: subscription.status, planType: subscription.plan?.planType } : null);

        if (!subscription || !isSubscriptionActive(subscription)) {
            return res.status(403).json({
                success: false,
                message: 'Active subscription required to create invoices',
                code: 'SUBSCRIPTION_REQUIRED',
            });
        }

        const maxInvoices = subscription.plan.maxInvoices;

        // null means unlimited
        if (maxInvoices === null) {
            req.subscription = subscription;
            return next();
        }

        // Count current invoices
        const currentCount = await prisma.invoice.count({
            where: { companyId },
        });

        if (currentCount >= maxInvoices) {
            return res.status(403).json({
                success: false,
                message: `Invoice limit reached (${maxInvoices}). Please upgrade your plan to create more invoices.`,
                code: 'INVOICE_LIMIT_REACHED',
                limit: maxInvoices,
                current: currentCount,
            });
        }

        req.subscription = subscription;
        req.invoiceLimit = { max: maxInvoices, current: currentCount };
        next();
    } catch (error) {
        console.error('Invoice limit check failed:', error);
        next(error);
    }
};

/**
 * Check company limit before creation
 * Enforces plan-based company limits:
 * - Free Trial: 1 company
 * - Standard (₹499): 1 company
 * - Pro (₹999): 5 companies
 * - Annual (₹4999): 10 companies
 */
export const checkCompanyLimit = async (req, res, next) => {
    try {
        const userId = req.auth?.userId;

        if (!userId) {
            return res.status(401).json({
                success: false,
                message: 'User authentication required',
                code: 'AUTH_REQUIRED',
            });
        }

        // Count user's current companies via CompanyUser relation
        const currentCount = await prisma.companyUser.count({
            where: { userId },
        });

        // If user has no companies yet, allow creating the first one
        // (they don't have a subscription until first company is created)
        if (currentCount === 0) {
            return next();
        }

        // Get user's first company to find their subscription
        const userCompany = await prisma.companyUser.findFirst({
            where: { userId },
            include: {
                company: {
                    include: {
                        subscription: {
                            include: { plan: true },
                        },
                    },
                },
            },
        });

        const subscription = userCompany?.company?.subscription;

        // If user has companies but no subscription, block (shouldn't happen normally)
        if (!subscription) {
            return res.status(403).json({
                success: false,
                message: 'No active subscription found. Please subscribe to create more companies.',
                code: 'NO_SUBSCRIPTION',
            });
        }

        // Check if subscription is active
        if (!['Active', 'Trialing'].includes(subscription.status)) {
            return res.status(403).json({
                success: false,
                message: 'Your subscription is not active. Please renew to create more companies.',
                code: 'SUBSCRIPTION_INACTIVE',
                status: subscription.status,
            });
        }

        const maxCompanies = subscription.plan?.maxCompanies;
        const planName = subscription.plan?.displayName || subscription.plan?.name || 'your plan';

        // null means unlimited
        if (maxCompanies === null) {
            return next();
        }

        // Check against limit
        if (currentCount >= maxCompanies) {
            // Provide helpful upgrade message based on current plan
            let upgradeMessage = '';
            const planType = subscription.plan?.planType;

            if (planType === 'FreeTrial' || planType === 'Monthly') {
                upgradeMessage = 'Upgrade to Pro (₹999/month) for up to 5 companies or Annual (₹4999/year) for up to 10 companies.';
            } else if (planType === 'Enterprise') {
                upgradeMessage = 'Upgrade to Annual Plan (₹4999/year) for up to 10 companies.';
            } else {
                upgradeMessage = 'Please contact support for enterprise plans with more companies.';
            }

            return res.status(403).json({
                success: false,
                message: `Company limit reached (${maxCompanies}). ${upgradeMessage}`,
                code: 'COMPANY_LIMIT_REACHED',
                limit: maxCompanies,
                current: currentCount,
                planName,
            });
        }

        next();
    } catch (error) {
        console.error('Company limit check failed:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to check company limit',
            error: error.message,
        });
    }
};

/**
 * Check team limit before creation
 */
export const checkTeamLimit = async (req, res, next) => {
    try {
        // Check multiple sources for companyId
        const companyId = req.companyId ||
            req.context?.companyId ||
            req.auth?.companyId ||
            req.user?.companyId;
        const subscription = req.subscription || await getCompanySubscription(companyId);

        if (!subscription) {
            return res.status(403).json({
                success: false,
                message: 'Subscription required to create teams',
                code: 'SUBSCRIPTION_REQUIRED',
            });
        }

        // Check if team service is enabled
        if (!isServiceEnabled(subscription, 'team-service')) {
            return res.status(403).json({
                success: false,
                message: 'Team management is not available in your current plan. Please upgrade.',
                code: 'TEAMS_NOT_AVAILABLE',
            });
        }

        const maxTeams = subscription.plan.maxTeams;

        // null means unlimited
        if (maxTeams === null) {
            return next();
        }

        // Count current teams
        const currentCount = await prisma.team.count({
            where: { companyId },
        });

        if (currentCount >= maxTeams) {
            return res.status(403).json({
                success: false,
                message: `Team limit reached (${maxTeams}). Please upgrade your plan to create more teams.`,
                code: 'TEAM_LIMIT_REACHED',
                limit: maxTeams,
                current: currentCount,
            });
        }

        next();
    } catch (error) {
        console.error('Team limit check failed:', error);
        next(error);
    }
};

/**
 * Get subscription usage summary
 */
export const getSubscriptionUsage = async (companyId) => {
    const subscription = await getCompanySubscription(companyId);

    if (!subscription) {
        return null;
    }

    const [invoiceCount, teamCount, employeeCount] = await Promise.all([
        prisma.invoice.count({ where: { companyId } }),
        prisma.team.count({ where: { companyId } }),
        prisma.employee.count({ where: { companyId } }),
    ]);

    const limits = getPlanLimits(subscription);

    return {
        plan: {
            name: subscription.plan.displayName || subscription.plan.name,
            type: subscription.plan.planType,
        },
        status: subscription.status,
        usage: {
            invoices: {
                current: invoiceCount,
                limit: limits.maxInvoices,
                unlimited: limits.maxInvoices === null,
            },
            teams: {
                current: teamCount,
                limit: limits.maxTeams,
                unlimited: limits.maxTeams === null,
            },
            employees: {
                current: employeeCount,
                limit: limits.maxUsers,
                unlimited: limits.maxUsers === null,
            },
        },
        expiresAt: subscription.currentPeriodEnd || subscription.trialEnd,
    };
};

export default {
    getCompanySubscription,
    isSubscriptionActive,
    getPlanLimits,
    isServiceEnabled,
    getServiceLimit,
    requireActiveSubscription,
    requireService,
    checkInvoiceLimit,
    checkCompanyLimit,
    checkTeamLimit,
    getSubscriptionUsage,
};
