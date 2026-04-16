'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check, Sparkles, Zap, Rocket, Loader2, ArrowRight, Crown, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchPlans as fetchPlansThunk, selectPlans, selectIsLoading } from '@/store/slices/subscriptionSlice';

// Plan display configuration (icons/colors only, no pricing data)
const planDisplayConfig: Record<string, { color: string; icon: any; popular: boolean }> = {
    'Monthly': { color: 'blue', icon: Sparkles, popular: false },
    'Pro': { color: 'purple', icon: Zap, popular: true },
    'Enterprise': { color: 'purple', icon: Zap, popular: true },
    'Annual': { color: 'emerald', icon: Rocket, popular: false },
};

export default function PlansPage() {
    const router = useRouter();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const dispatch = useAppDispatch();
    const reduxPlans = useAppSelector(selectPlans);
    const loading = useAppSelector(selectIsLoading);
    const [plans, setPlans] = useState<any[]>([]);
    const [loadError, setLoadError] = useState(false);
    const [hasFetched, setHasFetched] = useState(false);

    useEffect(() => {
        dispatch(fetchPlansThunk()).finally(() => {
            setHasFetched(true);
        });
    }, [dispatch]);

    // Transform Redux plans to display format when they change
    useEffect(() => {
        if (reduxPlans && reduxPlans.length > 0) {
            setLoadError(false);
            const apiPlans = reduxPlans
                .filter((plan: any) => plan.planType !== 'FreeTrial')
                .map((plan: any) => {
                    const config = planDisplayConfig[plan.planType] || { color: 'blue', icon: Sparkles, popular: false };
                    return {
                        id: plan.id || plan.name.toLowerCase().replace(/\s+/g, ''),
                        name: plan.name,
                        displayName: plan.displayName || plan.name,
                        description: plan.description,
                        planType: plan.planType,
                        price: plan.price, // No fallback - must come from DB
                        billingCycle: plan.billingCycle?.toLowerCase(),
                        maxInvoices: plan.maxInvoices,
                        maxCompanies: plan.maxCompanies,
                        maxTeams: plan.maxTeams,
                        features: buildFeatures(plan),
                        popular: config.popular,
                        color: config.color,
                        icon: config.icon,
                    };
                })
                .sort((a: any, b: any) => (a.price || 0) - (b.price || 0));

            if (apiPlans.length > 0) {
                setPlans(apiPlans);
            } else {
                setLoadError(true);
            }
        } else if (hasFetched && !loading && (!reduxPlans || reduxPlans.length === 0)) {
            // Only set error after we've attempted to fetch and got no results
            setLoadError(true);
        }
    }, [reduxPlans, loading, hasFetched]);

    const fetchPlans = () => {
        dispatch(fetchPlansThunk());
    };

    const buildFeatures = (plan: any) => {
        const features = [];
        if (plan.maxInvoices === null) features.push('Unlimited invoices');
        else if (plan.maxInvoices) features.push(`${plan.maxInvoices} invoices/month`);

        if (plan.maxCompanies) features.push(`${plan.maxCompanies} ${plan.maxCompanies === 1 ? 'company' : 'companies'}`);

        if (plan.maxTeams === null) features.push('Unlimited teams');
        else if (plan.maxTeams) features.push(`${plan.maxTeams} ${plan.maxTeams === 1 ? 'team' : 'teams'}`);

        features.push('AI Chatbot');
        features.push('Priority Support');

        return features;
    };

    const getColor = (planType: string) => {
        switch (planType) {
            case 'Pro': return 'purple';
            case 'Annual': return 'emerald';
            default: return 'blue';
        }
    };

    const getIcon = (planType: string) => {
        switch (planType) {
            case 'Pro': return Zap;
            case 'Annual': return Rocket;
            default: return Sparkles;
        }
    };

    const handleSelectPlan = (planId: string) => {
        router.push(`/subscription/checkout?plan=${planId}`);
    };

    return (
        <div className={cn("flex h-screen", isDark ? "bg-[#1a1d21]" : "bg-[#f4f5f7]")}>
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header - Matching Dashboard Style */}
                <header className={cn(
                    "h-14 px-6 flex items-center justify-between border-b",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                )}>
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-3">
                            <div className="w-9 h-9 bg-gradient-to-br from-purple-600 to-blue-600 rounded-xl flex items-center justify-center">
                                <Crown className="w-4 h-4 text-white" />
                            </div>
                            <div>
                                <h1 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                    Subscription Plans
                                </h1>
                            </div>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={fetchPlans}
                            disabled={loading}
                            className={cn("h-8", isDark ? "text-gray-300 hover:bg-[#2d3136]" : "")}
                        >
                            <RefreshCw className={cn("w-4 h-4 mr-1.5", loading && "animate-spin")} />
                            Refresh
                        </Button>
                        <div className={cn("h-5 w-px", isDark ? "bg-[#2d3136]" : "bg-gray-200")} />
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                {/* Main Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-6xl mx-auto">
                        {/* Hero Section */}
                        <div className="text-center mb-10">
                            <motion.div
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                className="inline-block"
                            >
                                <Badge className="mb-4 px-4 py-1.5 bg-gradient-to-r from-purple-500/10 to-blue-500/10 text-purple-600 border-purple-500/20 text-sm font-medium">
                                    ✨ Choose Your Plan
                                </Badge>
                            </motion.div>
                            <motion.h2
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                                className={cn("text-3xl font-bold mb-3", isDark ? "text-white" : "text-gray-900")}
                            >
                                Upgrade Your Experience
                            </motion.h2>
                            <motion.p
                                initial={{ opacity: 0, y: 20 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                                className={cn("text-base max-w-xl mx-auto", isDark ? "text-gray-400" : "text-gray-600")}
                            >
                                Choose the perfect plan for your business. All plans include our core features.
                            </motion.p>
                        </div>

                        {/* Loading State */}
                        {loading ? (
                            <div className="flex items-center justify-center py-16">
                                <Loader2 className={cn("w-8 h-8 animate-spin", isDark ? "text-gray-500" : "text-gray-400")} />
                            </div>
                        ) : loadError || plans.length === 0 ? (
                            /* Error State */
                            <div className={cn(
                                "text-center py-16 rounded-xl border",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                            )}>
                                <div className="w-16 h-16 rounded-full bg-red-500/10 flex items-center justify-center mx-auto mb-4">
                                    <Sparkles className="w-8 h-8 text-red-500" />
                                </div>
                                <h3 className={cn("text-xl font-semibold mb-2", isDark ? "text-white" : "text-gray-900")}>
                                    Unable to Load Plans
                                </h3>
                                <p className={cn("text-sm mb-4", isDark ? "text-gray-400" : "text-gray-500")}>
                                    Could not fetch subscription plans from the server. Please try again.
                                </p>
                                <Button
                                    onClick={fetchPlans}
                                    className="bg-[#0078d4] hover:bg-[#106ebe]"
                                >
                                    <RefreshCw className="w-4 h-4 mr-2" />
                                    Retry
                                </Button>
                            </div>
                        ) : (
                            /* Plans Grid */
                            <div className="grid md:grid-cols-3 gap-6">
                                {plans.map((plan, index) => {
                                    const Icon = plan.icon;
                                    const isPopular = plan.popular;

                                    return (
                                        <motion.div
                                            key={plan.id}
                                            initial={{ opacity: 0, y: 20 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            transition={{ delay: 0.1 * index }}
                                            className="relative"
                                        >
                                            {isPopular && (
                                                <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
                                                    <Badge className="bg-gradient-to-r from-purple-600 to-blue-600 text-white border-0 px-3 py-0.5 text-xs shadow-lg">
                                                        🔥 Most Popular
                                                    </Badge>
                                                </div>
                                            )}
                                            <div
                                                className={cn(
                                                    "h-full rounded-xl border p-6 transition-all duration-300 hover:shadow-lg",
                                                    isPopular && "ring-2 ring-purple-500/40",
                                                    isDark
                                                        ? "bg-[#232629] border-[#2d3136] hover:border-[#3d4148]"
                                                        : "bg-white border-gray-200 hover:border-gray-300"
                                                )}
                                            >
                                                {/* Plan Header */}
                                                <div className={cn(
                                                    "w-12 h-12 rounded-xl flex items-center justify-center mb-5",
                                                    plan.color === 'blue' && "bg-blue-500/10",
                                                    plan.color === 'purple' && "bg-purple-500/10",
                                                    plan.color === 'emerald' && "bg-emerald-500/10"
                                                )}>
                                                    <Icon className={cn(
                                                        "w-6 h-6",
                                                        plan.color === 'blue' && "text-blue-500",
                                                        plan.color === 'purple' && "text-purple-500",
                                                        plan.color === 'emerald' && "text-emerald-500"
                                                    )} />
                                                </div>

                                                <h3 className={cn("text-xl font-bold mb-1", isDark ? "text-white" : "text-gray-900")}>
                                                    {plan.displayName}
                                                </h3>
                                                <p className={cn("text-sm mb-5", isDark ? "text-gray-400" : "text-gray-500")}>
                                                    {plan.description}
                                                </p>

                                                {/* Price */}
                                                <div className="mb-6">
                                                    <span className={cn("text-4xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                                        ₹{plan.price.toLocaleString()}
                                                    </span>
                                                    <span className={cn("text-sm ml-1", isDark ? "text-gray-400" : "text-gray-500")}>
                                                        /{plan.billingCycle === 'yearly' ? 'year' : 'month'}
                                                    </span>
                                                </div>

                                                {/* CTA Button */}
                                                <Button
                                                    onClick={() => handleSelectPlan(plan.id)}
                                                    className={cn(
                                                        "w-full h-11 text-sm font-semibold mb-6 transition-all duration-300",
                                                        isPopular
                                                            ? "bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700 text-white shadow-lg hover:shadow-purple-500/25"
                                                            : plan.color === 'emerald'
                                                                ? "bg-emerald-600 hover:bg-emerald-700 text-white"
                                                                : "bg-blue-600 hover:bg-blue-700 text-white"
                                                    )}
                                                >
                                                    Select Plan
                                                    <ArrowRight className="w-4 h-4 ml-2" />
                                                </Button>

                                                {/* Features */}
                                                <div className="space-y-3">
                                                    <p className={cn("text-xs font-semibold uppercase tracking-wide", isDark ? "text-gray-500" : "text-gray-400")}>
                                                        What's included:
                                                    </p>
                                                    <ul className="space-y-2.5">
                                                        {plan.features.map((feature: string, i: number) => (
                                                            <li key={i} className="flex items-start gap-2.5">
                                                                <div className={cn(
                                                                    "w-4 h-4 rounded-full flex items-center justify-center flex-shrink-0 mt-0.5",
                                                                    plan.color === 'blue' && "bg-blue-500/10",
                                                                    plan.color === 'purple' && "bg-purple-500/10",
                                                                    plan.color === 'emerald' && "bg-emerald-500/10"
                                                                )}>
                                                                    <Check className={cn(
                                                                        "w-2.5 h-2.5",
                                                                        plan.color === 'blue' && "text-blue-500",
                                                                        plan.color === 'purple' && "text-purple-500",
                                                                        plan.color === 'emerald' && "text-emerald-500"
                                                                    )} />
                                                                </div>
                                                                <span className={cn("text-sm", isDark ? "text-gray-300" : "text-gray-600")}>
                                                                    {feature}
                                                                </span>
                                                            </li>
                                                        ))}
                                                    </ul>
                                                </div>
                                            </div>
                                        </motion.div>
                                    );
                                })}
                            </div>
                        )}

                        {/* Footer Info */}
                        <motion.div
                            initial={{ opacity: 0, y: 20 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.4 }}
                            className={cn(
                                "mt-10 p-5 rounded-xl text-center",
                                isDark ? "bg-[#232629] border border-[#2d3136]" : "bg-white border border-gray-200"
                            )}
                        >
                            <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>
                                💳 All plans include <strong>30-day money-back guarantee</strong>. Cancel anytime.
                                <br />
                                <span className="text-xs">Secure payment powered by Razorpay.</span>
                            </p>
                        </motion.div>
                    </div>
                </main>
            </div>
        </div>
    );
}
