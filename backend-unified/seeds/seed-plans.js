// Seed subscription plans directly to database
import prisma from '../src/utils/prisma.js';

const plans = [
    {
        name: 'Free Trial',
        displayName: 'Free Trial',
        description: 'Try all features free for 30 days',
        planType: 'FreeTrial',
        billingCycle: 'Monthly',
        price: 0,
        currency: 'INR',
        features: {
            invoices: 40,
            transactions: 500,
            users: 1,
            companies: 1,
            teams: 0,
            storage: '1GB',
            reports: true,
            chatbot: false,
            emailSupport: true,
            services: {
                'invoice-service': { enabled: true, limit: 40 },
                'transaction-service': { enabled: true, limit: 500 },
                'report-service': true,
                'chatbot-service': false,
                'reminder-service': false,
                'team-service': false,
                'gst-ai-service': true,
                'company-service': { enabled: true, maxCompanies: 1 },
            },
        },
        maxUsers: 1,
        maxCompanies: 1,
        maxInvoices: 40,
        maxTeams: 0,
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
            invoices: 200,
            transactions: 'unlimited',
            users: 3,
            companies: 1,
            teams: 1,
            storage: '5GB',
            reports: 'all',
            chatbot: true,
            emailSupport: true,
            prioritySupport: true,
            customTemplates: true,
            recurringInvoices: true,
            services: {
                'invoice-service': { enabled: true, limit: 200 },
                'transaction-service': true,
                'report-service': true,
                'chatbot-service': true,
                'reminder-service': true,
                'team-service': { enabled: true, maxTeams: 1, maxMembers: 3 },
                'gst-ai-service': true,
                'company-service': { enabled: true, maxCompanies: 1 },
            },
        },
        maxUsers: 3,
        maxCompanies: 1,
        maxInvoices: 200,
        maxTeams: 1,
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
            invoices: 500,
            transactions: 'unlimited',
            users: 'unlimited',
            companies: 5,
            teams: 'unlimited',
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
                'invoice-service': { enabled: true, limit: 500 },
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
        maxInvoices: 500,
        maxTeams: null,
        trialDays: 30,
        isPublic: true,
        isActive: true,
        sortOrder: 3,
    },
    {
        name: 'Annual',
        displayName: 'Annual Plan',
        description: 'Best value - ₹4999/year',
        planType: 'Annual',
        billingCycle: 'Yearly',
        price: 4999,
        currency: 'INR',
        features: {
            invoices: 'unlimited',
            transactions: 'unlimited',
            users: 'unlimited',
            companies: 10,
            teams: 'unlimited',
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
        maxTeams: null,
        trialDays: 30,
        isPublic: true,
        isActive: true,
        sortOrder: 4,
    },
];

async function seedPlans() {
    console.log('🌱 Seeding subscription plans...\n');

    try {
        // Use upsert to create or update plans without breaking foreign keys
        for (const plan of plans) {
            try {
                const result = await prisma.subscriptionPlan.upsert({
                    where: { name: plan.name },
                    update: {
                        displayName: plan.displayName,
                        description: plan.description,
                        planType: plan.planType,
                        billingCycle: plan.billingCycle,
                        price: plan.price,
                        currency: plan.currency,
                        features: plan.features,
                        maxUsers: plan.maxUsers,
                        maxCompanies: plan.maxCompanies,
                        maxInvoices: plan.maxInvoices,
                        maxTeams: plan.maxTeams,
                        trialDays: plan.trialDays,
                        isPublic: plan.isPublic,
                        isActive: plan.isActive,
                        sortOrder: plan.sortOrder,
                    },
                    create: plan,
                });
                console.log(`  ✅ Upserted plan "${plan.name}" (${plan.planType}) - ₹${plan.price}/${plan.billingCycle} - maxCompanies: ${plan.maxCompanies}`);
            } catch (error) {
                console.error(`  ❌ Failed to upsert "${plan.name}":`, error.message);
            }
        }

        console.log('\n✅ Subscription plans seeded successfully!');
    } catch (error) {
        console.error('❌ Failed to seed plans:', error.message);
    }
}


seedPlans()
    .catch((error) => {
        console.error('❌ Seed failed:', error);
        process.exit(1);
    })
    .finally(async () => {
        await prisma.$disconnect();
    });



