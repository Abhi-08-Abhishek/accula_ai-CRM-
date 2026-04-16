import subscriptionService from '../../services/admin/subscriptionService.js';
import { RESTRICTED_FEATURES } from '../../utils/admin/constants.js';

/**
 * Subscription Validation Middleware
 * Checks if company has active subscription
 */
export const requireActiveSubscription = async (req, res, next) => {
    try {
        const { companyId } = req;

        if (!companyId) {
            return res.status(400).json({
                success: false,
                error: 'Company ID is required',
            });
        }

        const isActive = await subscriptionService.isActive(companyId);

        if (!isActive) {
            return res.status(403).json({
                success: false,
                error: 'Your subscription has expired. Please upgrade to continue.',
                code: 'SUBSCRIPTION_EXPIRED',
            });
        }

        next();
    } catch (error) {
        console.error('Subscription validation error:', error);
        next(error);
    }
};

/**
 * Feature Access Middleware
 * Checks if feature is available in current plan
 */
export const requireFeature = (feature) => {
    return async (req, res, next) => {
        try {
            const { companyId } = req;

            const isActive = await subscriptionService.isActive(companyId);

            if (!isActive && RESTRICTED_FEATURES.includes(feature)) {
                return res.status(403).json({
                    success: false,
                    error: 'This feature is not available in your current plan',
                    code: 'FEATURE_RESTRICTED',
                    feature,
                });
            }

            next();
        } catch (error) {
            console.error('Feature access error:', error);
            next(error);
        }
    };
};

export default {
    requireActiveSubscription,
    requireFeature,
};
