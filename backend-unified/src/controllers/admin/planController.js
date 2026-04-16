// src/controllers/planController.js
// NOTE: Folder name is "Admin" (capital A) in the filesystem, so keep import case in sync
import planRepo from '../../repositories/admin/planRepository.js';
import { asyncHandler } from '../../utils/admin/helpers.js';

/**
 * Plan Management Controller (Admin)
 * Allows admins to create, update, and manage subscription plans
 */
class PlanController {
    /**
     * Get all subscription plans
     * GET /api/plans
     */
    getAllPlans = asyncHandler(async (req, res) => {
        const { isActive, isPublic } = req.query;

        const filters = {};
        if (isActive !== undefined) filters.isActive = isActive === 'true';
        if (isPublic !== undefined) filters.isPublic = isPublic === 'true';

        const plans = await planRepo.findAll(filters);

        res.json({
            success: true,
            data: plans,
        });
    });

    /**
     * Get plan by ID
     * GET /api/plans/:id
     */
    getPlanById = asyncHandler(async (req, res) => {
        const { id } = req.params;

        const plan = await planRepo.findById(id);

        if (!plan) {
            return res.status(404).json({
                success: false,
                error: 'Plan not found',
            });
        }

        res.json({
            success: true,
            data: plan,
        });
    });

    /**
     * Create new subscription plan
     * POST /api/plans
     */
    createPlan = asyncHandler(async (req, res) => {
        const {
            name,
            displayName,
            description,
            planType,
            billingCycle,
            price,
            currency = 'INR',
            features,
            maxUsers,
            maxCompanies,
            maxInvoices,
            trialDays = 30,
            isPublic = true,
            isActive = true,
            sortOrder = 0,
            servicePermissions,
        } = req.body;

        // Validate required fields
        if (!name || !displayName || !planType || !billingCycle || price === undefined) {
            return res.status(400).json({
                success: false,
                error: 'Missing required fields: name, displayName, planType, billingCycle, price',
            });
        }

        // Validate planType
        const validPlanTypes = ['FreeTrial', 'Monthly', 'Annual', 'Enterprise', 'Legacy'];
        if (!validPlanTypes.includes(planType)) {
            return res.status(400).json({
                success: false,
                error: `Invalid planType. Must be one of: ${validPlanTypes.join(', ')}`,
            });
        }

        // Validate billingCycle
        const validBillingCycles = ['Monthly', 'Yearly', 'OneTime'];
        if (!validBillingCycles.includes(billingCycle)) {
            return res.status(400).json({
                success: false,
                error: `Invalid billingCycle. Must be one of: ${validBillingCycles.join(', ')}`,
            });
        }

        // Check if plan with same type already exists
        const existingPlan = await planRepo.findByType(planType);
        if (existingPlan) {
            return res.status(409).json({
                success: false,
                error: `Plan with type '${planType}' already exists`,
            });
        }

        // Merge features with service permissions
        const planFeatures = {
            ...features,
            services: servicePermissions || this.getDefaultServicePermissions(planType),
        };

        const planData = {
            name,
            displayName,
            description,
            planType,
            billingCycle,
            price,
            currency,
            features: planFeatures,
            maxUsers,
            maxCompanies,
            maxInvoices,
            trialDays,
            isPublic,
            isActive,
            sortOrder,
        };

        const plan = await planRepo.create(planData);

        res.status(201).json({
            success: true,
            message: 'Subscription plan created successfully',
            data: plan,
        });
    });

    /**
     * Update subscription plan
     * PUT /api/plans/:id
     */
    updatePlan = asyncHandler(async (req, res) => {
        const { id } = req.params;
        const updateData = req.body;

        // Check if plan exists
        const existingPlan = await planRepo.findById(id);
        if (!existingPlan) {
            return res.status(404).json({
                success: false,
                error: 'Plan not found',
            });
        }

        // If updating service permissions, merge with existing features
        if (updateData.servicePermissions) {
            updateData.features = {
                ...existingPlan.features,
                services: updateData.servicePermissions,
            };
            delete updateData.servicePermissions;
        }

        const updatedPlan = await planRepo.update(id, updateData);

        res.json({
            success: true,
            message: 'Plan updated successfully',
            data: updatedPlan,
        });
    });

    /**
     * Delete (deactivate) subscription plan
     * DELETE /api/plans/:id
     */
    deletePlan = asyncHandler(async (req, res) => {
        const { id } = req.params;

        const plan = await planRepo.findById(id);
        if (!plan) {
            return res.status(404).json({
                success: false,
                error: 'Plan not found',
            });
        }

        // Soft delete by setting isActive to false
        await planRepo.delete(id);

        res.json({
            success: true,
            message: 'Plan deactivated successfully',
        });
    });

    /**
     * Seed default subscription plans
     * POST /api/plans/seed
     */
    seedPlans = asyncHandler(async (req, res) => {
        const defaultPlans = [
            {
                name: 'Free Trial',
                displayName: 'Free Trial',
                description: 'Try all features free for 30 days',
                planType: 'FreeTrial',
                billingCycle: 'Monthly',
                price: 0,
                currency: 'INR',
                features: {
                    invoices: 'unlimited',
                    transactions: 500,
                    users: 1,
                    companies: 1,
                    storage: '1GB',
                    reports: ['GSTR-1', 'GSTR-3B'],
                    chatbot: true,
                    emailSupport: true,
                    services: {
                        'invoice-service': true,
                        'transaction-service': { enabled: true, limit: 500 },
                        'report-service': { enabled: true, reports: ['GSTR-1', 'GSTR-3B'] },
                        'chatbot-service': true,
                        'reminder-service': false,
                        'team-service': false,
                        'gst-ai-service': true,
                        'company-service': { enabled: true, maxCompanies: 1 },
                    },
                },
                maxUsers: 1,
                maxCompanies: 1,
                maxInvoices: null,
                trialDays: 30,
                isPublic: true,
                isActive: true,
                sortOrder: 1,
            },
            {
                name: 'Standard',
                displayName: 'Standard Plan',
                description: 'For growing businesses - ₹499/month',
                planType: 'Monthly',
                billingCycle: 'Monthly',
                price: 499,
                currency: 'INR',
                features: {
                    invoices: 'unlimited',
                    transactions: 'unlimited',
                    users: 3,
                    companies: 1,
                    storage: '5GB',
                    reports: 'all',
                    chatbot: true,
                    emailSupport: true,
                    prioritySupport: true,
                    customTemplates: true,
                    recurringInvoices: true,
                    services: {
                        'invoice-service': true,
                        'transaction-service': true,
                        'report-service': true,
                        'chatbot-service': true,
                        'reminder-service': true,
                        'team-service': { enabled: true, maxMembers: 3 },
                        'gst-ai-service': true,
                        'company-service': { enabled: true, maxCompanies: 1 },
                    },
                },
                maxUsers: 3,
                maxCompanies: 1,
                maxInvoices: null,
                trialDays: 30,
                isPublic: true,
                isActive: true,
                sortOrder: 2,
            },
            {
                name: 'Pro',
                displayName: 'Pro Plan',
                description: 'For businesses that need more - ₹999/month',
                planType: 'Enterprise',
                billingCycle: 'Monthly',
                price: 999,
                currency: 'INR',
                features: {
                    invoices: 'unlimited',
                    transactions: 'unlimited',
                    users: 'unlimited',
                    companies: 5,
                    storage: '50GB',
                    reports: 'all',
                    chatbot: true,
                    emailSupport: true,
                    prioritySupport: true,
                    phoneSupport: true,
                    customTemplates: true,
                    recurringInvoices: true,
                    apiAccess: true,
                    customBranding: true,
                    accountManager: true,
                    services: {
                        'invoice-service': true,
                        'transaction-service': true,
                        'report-service': true,
                        'chatbot-service': true,
                        'reminder-service': true,
                        'team-service': true,
                        'gst-ai-service': true,
                        'company-service': { enabled: true, maxCompanies: 5 },
                    },
                },
                maxUsers: null,
                maxCompanies: 5,
                maxInvoices: null,
                trialDays: 30,
                isPublic: true,
                isActive: true,
                sortOrder: 3,
            },
            {
                name: 'Annual',
                displayName: 'Annual Plan',
                description: 'Best value - everything at discounted rate',
                planType: 'Annual',
                billingCycle: 'Yearly',
                price: 4999,
                currency: 'INR',
                features: {
                    invoices: 'unlimited',
                    transactions: 'unlimited',
                    users: 'unlimited',
                    companies: 10,
                    storage: '100GB',
                    reports: 'all',
                    chatbot: true,
                    emailSupport: true,
                    prioritySupport: true,
                    phoneSupport: true,
                    customTemplates: true,
                    recurringInvoices: true,
                    apiAccess: true,
                    customBranding: true,
                    accountManager: true,
                    slaGuarantee: true,
                    services: {
                        'invoice-service': true,
                        'transaction-service': true,
                        'report-service': true,
                        'chatbot-service': true,
                        'reminder-service': true,
                        'team-service': true,
                        'gst-ai-service': true,
                        'company-service': { enabled: true, maxCompanies: 10 },
                    },
                },
                maxUsers: null,
                maxCompanies: 10,
                maxInvoices: null,
                trialDays: 30,
                isPublic: true,
                isActive: true,
                sortOrder: 4,
            },
        ];

        const results = {
            created: [],
            existing: [],
        };

        for (const planData of defaultPlans) {
            const existing = await planRepo.findByType(planData.planType);

            if (existing) {
                results.existing.push(planData.name);
            } else {
                await planRepo.create(planData);
                results.created.push(planData.name);
            }
        }

        res.json({
            success: true,
            message: 'Plans seeded successfully',
            data: results,
        });
    });

    /**
     * Get default service permissions based on plan type
     */
    getDefaultServicePermissions(planType) {
        const servicePermissions = {
            FreeTrial: {
                'invoice-service': true,
                'transaction-service': { enabled: true, limit: 500 },
                'report-service': { enabled: true, reports: ['GSTR-1', 'GSTR-3B'] },
                'chatbot-service': true,
                'reminder-service': false,
                'team-service': false,
                'gst-ai-service': true,
                'company-service': { enabled: true, maxCompanies: 1 },
            },
            Monthly: {
                'invoice-service': true,
                'transaction-service': true,
                'report-service': true,
                'chatbot-service': true,
                'reminder-service': true,
                'team-service': { enabled: true, maxMembers: 3 },
                'gst-ai-service': true,
                'company-service': { enabled: true, maxCompanies: 1 },
            },
            Enterprise: {
                'invoice-service': true,
                'transaction-service': true,
                'report-service': true,
                'chatbot-service': true,
                'reminder-service': true,
                'team-service': true,
                'gst-ai-service': true,
                'company-service': { enabled: true, maxCompanies: 5 },
            },
            Annual: {
                'invoice-service': true,
                'transaction-service': true,
                'report-service': true,
                'chatbot-service': true,
                'reminder-service': true,
                'team-service': true,
                'gst-ai-service': true,
                'company-service': { enabled: true, maxCompanies: 10 },
            },
        };

        return servicePermissions[planType] || {};
    }
}

export default new PlanController();
