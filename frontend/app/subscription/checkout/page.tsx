'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Check, Loader2, Shield, CreditCard, ArrowLeft, Sparkles, Lock } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchPlans, selectPlans } from '@/store/slices/subscriptionSlice';
import { billingApi } from '@/lib/api-client';

declare global {
    interface Window {
        Razorpay: any;
    }
}

interface PlanData {
    id: string;
    name: string;
    price: number;
    period: string;
    features: string[];
}

function CheckoutContent() {
    const [loading, setLoading] = useState(false);
    const [processing, setProcessing] = useState(false);
    const [plans, setPlans] = useState<Record<string, PlanData>>({});
    const [plansLoading, setPlansLoading] = useState(true);

    const { user, activeCompany } = useAuth();
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const dispatch = useAppDispatch();
    const reduxPlans = useAppSelector(selectPlans);

    const planId = searchParams.get('plan') || 'standard';
    const plan = plans[planId];

    // Fetch plans from Redux
    useEffect(() => {
        dispatch(fetchPlans());
    }, [dispatch]);

    // Transform Redux plans when they change
    useEffect(() => {
        if (reduxPlans && reduxPlans.length > 0) {
            const transformedPlans: Record<string, PlanData> = {};
            reduxPlans.forEach((plan: any) => {
                // Use plan.id as primary key, fallback to name-based key
                const key = plan.id || plan.name.toLowerCase().replace(/\s+/g, '');
                transformedPlans[key] = {
                    id: plan.id,
                    name: plan.displayName || plan.name,
                    price: plan.price, // No fallback - must come from DB
                    period: plan.billingCycle?.toLowerCase() === 'yearly' ? 'year' : 'month',
                    features: buildFeatureList(plan),
                };
            });
            setPlans(transformedPlans);
            setPlansLoading(false);
        } else {
            setPlansLoading(false);
        }
    }, [reduxPlans]);

    const buildFeatureList = (plan: any): string[] => {
        const features: string[] = [];
        if (plan.maxInvoices === null) {
            features.push('Unlimited invoices');
        } else if (plan.maxInvoices) {
            features.push(`Up to ${plan.maxInvoices} invoices`);
        }
        if (plan.maxTeams === null) {
            features.push('Unlimited teams');
        } else if (plan.maxTeams) {
            features.push(`${plan.maxTeams} team(s) allowed`);
        }
        if (plan.features?.chatbot) features.push('AI Chatbot');
        if (plan.features?.reports) features.push('Financial Reports');
        if (plan.features?.priority_support) features.push('Priority Support');
        return features.length > 0 ? features : ['All standard features'];
    };

    // Note: Razorpay script is loaded globally in layout.tsx via Next.js Script component


    // useEffect(() => {
    //     const script = document.createElement('script');
    //     script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    //     script.async = true;
    //     document.body.appendChild(script);

    //     return () => {
    //         if (document.body.contains(script)) {
    //             document.body.removeChild(script);
    //         }
    //     };
    // }, []);


    useEffect(() => {
        if (!user) {
            router.push(`/signup?plan=${planId}`);
        }
    }, [user, router, planId]);

    useEffect(() => {
        if (user && !activeCompany) {
            toast({
                title: 'Company Required',
                description: 'Please complete signup to create your company first.',
                variant: 'warning',
            });
            router.push(`/signup?plan=${planId}`);
        }
    }, [user, activeCompany, router, planId, toast]);

    // Redirect away if plan is free (price is 0)
    useEffect(() => {
        if (plan && plan.price === 0) {
            toast({
                title: 'Free Plan',
                description: 'This plan is free! Activating your trial...',
                variant: 'success',
            });
            // Redirect to billing or activate trial directly
            router.push('/subscription/billing');
        }
    }, [plan, router, toast]);

    const handlePayment = async () => {
        if (!user || !activeCompany) {
            toast({
                title: 'Setup Required',
                description: 'Please complete signup first.',
                variant: 'destructive',
            });
            router.push(`/signup?plan=${planId}`);
            return;
        }

        setLoading(true);

        try {
            const orderResponse = await billingApi.createOrder({
                planId,
                amount: plan.price * 100,
                companyId: activeCompany?.id || activeCompany?._id,
            });

            const orderData = orderResponse.data?.data || orderResponse.data;

            if (!orderData) {
                throw new Error('Failed to create order');
            }

            const options = {
                key: orderData.razorpayKey,
                amount: orderData.amount,
                currency: orderData.currency || 'INR',
                name: 'Accula',
                description: `${plan.name} Subscription`,
                order_id: orderData.orderId,
                handler: async function (response: any) {
                    setProcessing(true);

                    try {
                        const verifyResponse = await billingApi.verifyPayment({
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                            companyId: activeCompany?.id || activeCompany?._id,
                            planId: plan.id,  // Send the actual plan ID from database
                        });

                        const verifyData = verifyResponse.data;

                        if (verifyData.success || verifyData.data) {
                            toast({
                                title: '🎉 Payment Successful!',
                                description: 'Your subscription has been activated.',
                                variant: 'success',
                            });
                            router.push('/subscription/success');
                        } else {
                            throw new Error(verifyData.error || 'Payment verification failed');
                        }
                    } catch (error: any) {
                        toast({
                            title: 'Verification Failed',
                            description: error.message,
                            variant: 'destructive',
                        });
                    } finally {
                        setProcessing(false);
                    }
                },
                prefill: {
                    name: user?.name || '',
                    email: user?.email || '',
                },
                theme: {
                    color: '#0078d4',
                },
                modal: {
                    ondismiss: function () {
                        setLoading(false);
                    }
                }
            };

            const razorpay = new window.Razorpay(options);
            razorpay.open();

        } catch (error: any) {
            console.error('Payment error:', error);
            toast({
                title: 'Payment Error',
                description: error.message || 'Something went wrong',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    // Show loading while plans are being fetched
    if (plansLoading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7]">
                <Loader2 className="w-8 h-8 animate-spin text-[#0078d4]" />
            </div>
        );
    }

    // Show error if plan not found from API
    if (!plan) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7]">
                <div className="bg-white rounded-xl p-8 shadow-lg text-center max-w-md">
                    <div className="w-16 h-16 rounded-full bg-red-100 flex items-center justify-center mx-auto mb-4">
                        <Sparkles className="w-8 h-8 text-red-500" />
                    </div>
                    <h3 className="text-xl font-semibold text-gray-900 mb-2">Plan Not Found</h3>
                    <p className="text-gray-600 mb-4">
                        The selected plan "{planId}" could not be found. Please choose a valid plan from our pricing page.
                    </p>
                    <Button onClick={() => router.push('/subscription/plans')} className="bg-[#0078d4] hover:bg-[#106ebe]">
                        View Available Plans
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className="min-h-screen bg-[#f4f5f7]">
            {/* Header */}
            <header className="bg-white border-b border-gray-200 sticky top-0 z-10">
                <div className="max-w-5xl mx-auto px-6 py-4 flex items-center justify-between">
                    <Link href="/" className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-[#0078d4] rounded-xl flex items-center justify-center">
                            <Sparkles className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-xl font-bold text-gray-900">Accula</span>
                    </Link>
                    <div className="flex items-center gap-2 text-sm text-gray-500">
                        <Lock className="w-4 h-4" />
                        Secure Checkout
                    </div>
                </div>
            </header>

            <main className="max-w-5xl mx-auto px-6 py-12">
                <Link href="/" className="inline-flex items-center text-gray-500 hover:text-gray-700 mb-8 transition-colors">
                    <ArrowLeft className="w-4 h-4 mr-2" />
                    Back to Plans
                </Link>

                <div className="grid lg:grid-cols-5 gap-8">
                    {/* Order Summary - Left */}
                    <motion.div
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="lg:col-span-2"
                    >
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                            <div className="bg-gradient-to-r from-[#0078d4] to-[#005a9e] p-6 text-white">
                                <h2 className="text-lg font-semibold mb-1">Order Summary</h2>
                                <p className="text-white/70 text-sm">Your subscription details</p>
                            </div>

                            <div className="p-6">
                                {/* Plan Card */}
                                <div className="bg-gradient-to-br from-[#0078d4]/10 to-[#005a9e]/10 rounded-xl p-4 border border-[#0078d4]/20 mb-6">
                                    <h3 className="text-lg font-bold text-gray-900">{plan.name}</h3>
                                    <div className="mt-2">
                                        <span className="text-3xl font-bold text-[#0078d4]">₹{plan.price.toLocaleString()}</span>
                                        <span className="text-gray-500">/{plan.period}</span>
                                    </div>
                                </div>

                                {/* Features */}
                                <div className="space-y-3 mb-6">
                                    <h4 className="font-medium text-gray-900">What's included:</h4>
                                    <ul className="space-y-2">
                                        {plan.features.map((feature, index) => (
                                            <li key={index} className="flex items-start gap-2 text-sm text-gray-600">
                                                <Check className="w-4 h-4 text-emerald-500 mt-0.5 flex-shrink-0" />
                                                {feature}
                                            </li>
                                        ))}
                                    </ul>
                                </div>

                                {/* Totals */}
                                <div className="border-t border-gray-200 pt-4 space-y-2">
                                    <div className="flex justify-between text-gray-600">
                                        <span>Subtotal</span>
                                        <span>₹{plan.price.toLocaleString()}</span>
                                    </div>
                                    <div className="flex justify-between text-gray-500 text-sm">
                                        <span>GST (18%)</span>
                                        <span>Included</span>
                                    </div>
                                    <div className="flex justify-between text-lg font-bold text-gray-900 pt-2">
                                        <span>Total</span>
                                        <span className="text-[#0078d4]">₹{plan.price.toLocaleString()}</span>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </motion.div>

                    {/* Payment Section - Right */}
                    <motion.div
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        className="lg:col-span-3"
                    >
                        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8">
                            <div className="flex items-center gap-3 mb-6">
                                <div className="w-12 h-12 rounded-xl bg-[#0078d4]/10 flex items-center justify-center">
                                    <CreditCard className="w-6 h-6 text-[#0078d4]" />
                                </div>
                                <div>
                                    <h2 className="text-xl font-bold text-gray-900">Payment</h2>
                                    <p className="text-gray-500 text-sm">Secure payment powered by Razorpay</p>
                                </div>
                            </div>

                            {/* User info */}
                            {user && (
                                <div className="bg-gray-50 rounded-xl p-4 mb-4">
                                    <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Paying as</p>
                                    <p className="font-medium text-gray-900">{user.name}</p>
                                    <p className="text-sm text-gray-500">{user.email}</p>
                                </div>
                            )}

                            {/* Company info */}
                            {activeCompany && (
                                <div className="bg-emerald-50 rounded-xl p-4 border border-emerald-200 mb-6">
                                    <div className="flex items-center gap-2">
                                        <Check className="w-4 h-4 text-emerald-600" />
                                        <p className="text-sm text-emerald-700 font-medium">Company Verified</p>
                                    </div>
                                    <p className="font-medium text-emerald-900 mt-1">{activeCompany.name || activeCompany.displayName}</p>
                                </div>
                            )}

                            {/* Security badges */}
                            <div className="flex items-center gap-4 text-sm text-gray-500 mb-6">
                                <div className="flex items-center gap-1.5">
                                    <Shield className="w-4 h-4" />
                                    256-bit SSL
                                </div>
                                <Badge variant="secondary" className="bg-gray-100 text-gray-600">PCI Compliant</Badge>
                            </div>

                            {/* Pay button */}
                            <Button
                                className="w-full h-12 text-lg bg-[#0078d4] hover:bg-[#106ebe] text-white font-medium"
                                onClick={handlePayment}
                                disabled={loading || processing || !activeCompany}
                            >
                                {loading || processing ? (
                                    <>
                                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                                        {processing ? 'Verifying...' : 'Processing...'}
                                    </>
                                ) : (
                                    <>
                                        Pay ₹{plan.price.toLocaleString()}/month
                                    </>
                                )}
                            </Button>

                            <p className="text-xs text-gray-500 text-center mt-4">
                                By proceeding, you agree to our Terms of Service and Privacy Policy.
                                You can cancel anytime from your billing settings.
                            </p>
                        </div>
                    </motion.div>
                </div>
            </main>
        </div>
    );
}

export default function CheckoutPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7]">
                <Loader2 className="w-8 h-8 animate-spin text-[#0078d4]" />
            </div>
        }>
            <CheckoutContent />
        </Suspense>
    );
}
