'use client';

import { useState, useEffect } from 'react';
import { Check, Zap, Loader2 } from 'lucide-react';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useTheme } from '@/contexts/theme-context';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchPlans, selectPlans, selectIsLoading } from '@/store/slices/subscriptionSlice';

// Fallback plans for when API is unavailable
const fallbackPlans = [
    {
        id: 'trial',
        name: 'FreeTrial',
        displayName: 'Free Trial',
        price: 0,
        period: '14 days',
        description: 'Perfect for getting started',
        features: ['Full access to all features', 'Up to 40 invoices', 'Single user access', 'Email support'],
        cta: 'Start Free Trial',
        popular: false,
    },
    {
        id: 'standard',
        name: 'Standard',
        displayName: 'Standard',
        price: 499,
        period: 'month',
        description: 'For growing businesses',
        features: ['Up to 200 invoices', '1 Team allowed', 'All standard features', 'Priority support'],
        cta: 'Get Started',
        popular: true,
    },
    {
        id: 'pro',
        name: 'Pro',
        displayName: 'Professional',
        price: 999,
        period: 'month',
        description: 'For scaling businesses',
        features: ['Up to 500 invoices', 'Unlimited teams', 'Advanced analytics', 'Dedicated support'],
        cta: 'Go Pro',
        popular: false,
    },
];

interface Plan {
    id: string;
    name: string;
    displayName: string;
    description?: string;
    price: number;
    billingCycle?: string;
    features?: any;
    maxInvoices?: number;
    maxTeams?: number;
    maxUsers?: number;
}

export default function PricingPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const dispatch = useAppDispatch();
    const reduxPlans = useAppSelector(selectPlans);
    const plansLoading = useAppSelector(selectIsLoading);
    const [loading, setLoading] = useState<string | null>(null);
    const [plans, setPlans] = useState<any[]>(fallbackPlans);

    useEffect(() => {
        dispatch(fetchPlans());
    }, [dispatch]);

    // Transform Redux plans to display format when they change
    useEffect(() => {
        if (reduxPlans && reduxPlans.length > 0) {
            const transformedPlans = reduxPlans.map((plan: any) => ({
                id: plan.id,
                name: plan.name,
                displayName: plan.displayName || plan.name,
                price: plan.price || 0,
                period: plan.billingCycle === 'yearly' ? 'year' : 'month',
                description: plan.description || '',
                features: buildFeatureList(plan),
                cta: plan.price === 0 ? 'Start Free Trial' : 'Get Started',
                popular: plan.name === 'Standard',
                savings: plan.billingCycle === 'yearly' ? 'Save 20%' : undefined,
            }));
            setPlans(transformedPlans);
        }
    }, [reduxPlans]);

    const buildFeatureList = (plan: Plan): string[] => {
        const features: string[] = [];

        if (plan.maxInvoices === null) {
            features.push('Unlimited invoices');
        } else if (plan.maxInvoices) {
            features.push(`Up to ${plan.maxInvoices} invoices`);
        }

        if (plan.maxTeams === null) {
            features.push('Unlimited teams');
        } else if (plan.maxTeams === 0) {
            features.push('No team management');
        } else if (plan.maxTeams) {
            features.push(`Up to ${plan.maxTeams} teams`);
        }

        if (plan.maxUsers === null) {
            features.push('Unlimited users');
        } else if (plan.maxUsers) {
            features.push(`Up to ${plan.maxUsers} users`);
        }

        // Add features from plan.features object
        if (plan.features) {
            if (plan.features.chatbot) features.push('AI Chatbot');
            if (plan.features.reports) features.push('Financial Reports');
            if (plan.features.reminders) features.push('Smart Reminders');
            if (plan.features.api_access) features.push('API Access');
            if (plan.features.priority_support) features.push('Priority Support');
        }

        return features;
    };

    const handleSubscribe = async (planId: string, planName: string) => {
        setLoading(planId);
        try {
            if (planName === 'FreeTrial' || planName.toLowerCase().includes('trial')) {
                // Redirect to signup for trial
                window.location.href = '/signup';
            } else {
                // Redirect to checkout
                window.location.href = `/subscription/checkout?plan=${planName.toLowerCase()}`;
            }
        } catch (error) {
            console.error('Navigation error:', error);
        } finally {
            setLoading(null);
        }
    };

    return (
        <div className={cn(
            "min-h-screen py-12 px-4",
            isDark ? "bg-slate-950 text-white" : "bg-gradient-to-b from-gray-50 to-white"
        )}>
            <div className="max-w-7xl mx-auto">
                {/* Header */}
                <div className="text-center mb-12">
                    <Link href="/">
                        <Button variant="ghost" className="mb-6">← Back to Home</Button>
                    </Link>
                    <h1 className={cn("text-4xl font-bold mb-4", isDark ? "text-white" : "text-gray-900")}>
                        Simple, Transparent Pricing
                    </h1>
                    <p className={cn("text-xl", isDark ? "text-gray-400" : "text-gray-600")}>
                        Choose the perfect plan for your business
                    </p>
                </div>

                {/* Loading State */}
                {plansLoading ? (
                    <div className="flex justify-center py-16">
                        <Loader2 className="w-8 h-8 animate-spin text-blue-500" />
                    </div>
                ) : (
                    /* Pricing Cards */
                    <div className="grid md:grid-cols-3 gap-8 mb-12">
                        {plans.map((plan) => (
                            <Card
                                key={plan.id}
                                className={cn(
                                    "relative",
                                    plan.popular
                                        ? isDark
                                            ? 'border-blue-500 shadow-lg shadow-blue-500/20 scale-105'
                                            : 'border-blue-500 shadow-lg scale-105'
                                        : isDark
                                            ? 'bg-slate-900 border-slate-700'
                                            : 'border-gray-200'
                                )}
                            >
                                {plan.popular && (
                                    <div className="absolute -top-4 left-1/2 -translate-x-1/2">
                                        <Badge className="bg-blue-600 text-white px-4 py-1">
                                            <Zap className="w-3 h-3 mr-1 inline" />
                                            Most Popular
                                        </Badge>
                                    </div>
                                )}

                                <CardHeader>
                                    <CardTitle className={cn("text-2xl", isDark ? "text-white" : "")}>
                                        {plan.displayName}
                                    </CardTitle>
                                    <CardDescription className={isDark ? "text-gray-400" : ""}>
                                        {plan.description}
                                    </CardDescription>
                                    <div className="mt-4">
                                        <span className={cn("text-4xl font-bold", isDark ? "text-white" : "")}>
                                            {plan.price === 0 ? 'Free' : `₹${plan.price.toLocaleString()}`}
                                        </span>
                                        <span className={isDark ? "text-gray-400" : "text-gray-500"}>
                                            {plan.price > 0 ? `/${plan.period}` : ` for ${plan.period}`}
                                        </span>
                                        {plan.savings && (
                                            <Badge variant="secondary" className="ml-2 bg-green-100 text-green-700">
                                                {plan.savings}
                                            </Badge>
                                        )}
                                    </div>
                                </CardHeader>

                                <CardContent>
                                    <ul className="space-y-3">
                                        {plan.features.map((feature: string, index: number) => (
                                            <li key={index} className="flex items-start">
                                                <Check className="w-5 h-5 text-green-500 mr-2 flex-shrink-0 mt-0.5" />
                                                <span className={cn("text-sm", isDark ? "text-gray-300" : "")}>
                                                    {feature}
                                                </span>
                                            </li>
                                        ))}
                                    </ul>
                                </CardContent>

                                <CardFooter>
                                    <Button
                                        className={cn(
                                            "w-full py-6",
                                            plan.popular
                                                ? 'bg-blue-600 hover:bg-blue-700'
                                                : isDark
                                                    ? 'bg-slate-700 hover:bg-slate-600'
                                                    : ''
                                        )}
                                        variant={plan.popular ? 'default' : 'outline'}
                                        onClick={() => handleSubscribe(plan.id, plan.name)}
                                        disabled={loading === plan.id}
                                    >
                                        {loading === plan.id ? (
                                            <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                        ) : null}
                                        {loading === plan.id ? 'Processing...' : plan.cta}
                                    </Button>
                                </CardFooter>
                            </Card>
                        ))}
                    </div>
                )}

                {/* FAQ Section */}
                <div className={cn(
                    "mt-16 max-w-3xl mx-auto p-8 rounded-xl",
                    isDark ? "bg-slate-900/50" : ""
                )}>
                    <h2 className={cn("text-2xl font-bold text-center mb-8", isDark ? "text-white" : "")}>
                        Frequently Asked Questions
                    </h2>
                    <div className="space-y-6">
                        <div>
                            <h3 className={cn("font-semibold mb-2", isDark ? "text-white" : "")}>
                                Can I switch plans later?
                            </h3>
                            <p className={isDark ? "text-gray-400" : "text-gray-600"}>
                                Yes! You can upgrade or downgrade your plan at any time. Changes
                                will be reflected in your next billing cycle.
                            </p>
                        </div>
                        <div>
                            <h3 className={cn("font-semibold mb-2", isDark ? "text-white" : "")}>
                                What happens after the trial ends?
                            </h3>
                            <p className={isDark ? "text-gray-400" : "text-gray-600"}>
                                After your free trial, you'll need to subscribe to continue
                                using Accula. Your data will be preserved for 7 days.
                            </p>
                        </div>
                        <div>
                            <h3 className={cn("font-semibold mb-2", isDark ? "text-white" : "")}>
                                Do you offer refunds?
                            </h3>
                            <p className={isDark ? "text-gray-400" : "text-gray-600"}>
                                Yes, we offer a 7-day money-back guarantee on all paid plans.
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
