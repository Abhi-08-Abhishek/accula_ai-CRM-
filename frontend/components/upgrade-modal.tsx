'use client';

import { useState } from 'react';
import { Check, CreditCard, Loader2 } from 'lucide-react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { billingApi } from '@/lib/api-client';

interface UpgradeModalProps {
    isOpen: boolean;
    onClose: () => void;
    currentPlan?: string;
}

const plans = {
    annual: {
        name: 'Professional Annual',
        price: 2000,
        period: 'year',
        savings: '₹400',
        features: [
            'Unlimited invoices',
            'Unlimited customers',
            'Up to 10 users',
            'Priority support',
            '10GB storage',
            'Advanced reports',
            'API access',
        ],
    },
    monthly: {
        name: 'Professional Monthly',
        price: 200,
        period: 'month',
        features: [
            'Unlimited invoices',
            'Unlimited customers',
            'Up to 5 users',
            'Email support',
            '5GB storage',
            'Standard reports',
        ],
    },
};

export default function UpgradeModal({
    isOpen,
    onClose,
    currentPlan = 'trial',
}: UpgradeModalProps) {
    const [selectedPlan, setSelectedPlan] = useState<'annual' | 'monthly'>('annual');
    const [loading, setLoading] = useState(false);

    const handleUpgrade = async () => {
        setLoading(true);

        try {
            // Create payment order
            const plan = plans[selectedPlan];
            const orderResponse = await billingApi.createOrder({
                planId: selectedPlan,
                amount: plan.price,
            });

            const orderData = orderResponse.data?.data || orderResponse.data;

            if (orderData) {
                // Initialize Razorpay
                const options = {
                    key: orderData.razorpayKey,
                    amount: orderData.amount,
                    currency: orderData.currency,
                    name: 'Accula',
                    description: `${plan.name} Subscription`,
                    order_id: orderData.orderId,
                    handler: async function (response: any) {
                        // Verify payment with planType to update subscription
                        const verifyResponse = await billingApi.verifyPayment({
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature,
                            planType: selectedPlan, // Pass plan type to update subscription
                        });

                        const verifyData = verifyResponse.data;
                        if (verifyData?.success || verifyData?.data) {
                            window.location.href = '/subscription/success';
                        }
                    },
                    prefill: {
                        name: '',
                        email: '',
                    },
                    theme: {
                        color: '#4F46E5',
                    },
                };

                const razorpay = new (window as any).Razorpay(options);
                razorpay.open();
            }
        } catch (error) {
            console.error('Upgrade error:', error);
        } finally {
            setLoading(false);
        }
    };

    const plan = plans[selectedPlan];

    return (
        <Dialog open={isOpen} onOpenChange={onClose}>
            <DialogContent className="max-w-2xl">
                <DialogHeader>
                    <DialogTitle className="text-2xl">Upgrade Your Plan</DialogTitle>
                    <DialogDescription>
                        Choose a plan and continue enjoying all features
                    </DialogDescription>
                </DialogHeader>

                <div className="space-y-6">
                    {/* Plan Selection */}
                    <div className="grid grid-cols-2 gap-4">
                        <button
                            onClick={() => setSelectedPlan('annual')}
                            className={`p-4 border-2 rounded-lg text-left transition-all ${selectedPlan === 'annual'
                                ? 'border-primary bg-primary/5'
                                : 'border-gray-200 hover:border-gray-300'
                                }`}
                        >
                            <div className="flex items-start justify-between mb-2">
                                <div>
                                    <h3 className="font-semibold">Annual</h3>
                                    <Badge variant="secondary" className="mt-1">
                                        Save ₹400
                                    </Badge>
                                </div>
                                {selectedPlan === 'annual' && (
                                    <Check className="w-5 h-5 text-primary" />
                                )}
                            </div>
                            <p className="text-2xl font-bold">₹2,000</p>
                            <p className="text-sm text-muted-foreground">per year</p>
                        </button>

                        <button
                            onClick={() => setSelectedPlan('monthly')}
                            className={`p-4 border-2 rounded-lg text-left transition-all ${selectedPlan === 'monthly'
                                ? 'border-primary bg-primary/5'
                                : 'border-gray-200 hover:border-gray-300'
                                }`}
                        >
                            <div className="flex items-start justify-between mb-2">
                                <h3 className="font-semibold">Monthly</h3>
                                {selectedPlan === 'monthly' && (
                                    <Check className="w-5 h-5 text-primary" />
                                )}
                            </div>
                            <p className="text-2xl font-bold">₹200</p>
                            <p className="text-sm text-muted-foreground">per month</p>
                        </button>
                    </div>

                    <Separator />

                    {/* Features */}
                    <div>
                        <h3 className="font-semibold mb-3">What's included:</h3>
                        <ul className="space-y-2">
                            {plan.features.map((feature, index) => (
                                <li key={index} className="flex items-start">
                                    <Check className="w-5 h-5 text-green-600 mr-2 flex-shrink-0 mt-0.5" />
                                    <span className="text-sm">{feature}</span>
                                </li>
                            ))}
                        </ul>
                    </div>

                    {/* Summary */}
                    <div className="bg-gray-50 p-4 rounded-lg">
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-sm text-muted-foreground">Plan</span>
                            <span className="font-medium">{plan.name}</span>
                        </div>
                        <div className="flex justify-between items-center mb-2">
                            <span className="text-sm text-muted-foreground">Billing</span>
                            <span className="font-medium">
                                ₹{plan.price.toLocaleString()}/{plan.period}
                            </span>
                        </div>
                        <Separator className="my-2" />
                        <div className="flex justify-between items-center">
                            <span className="font-semibold">Total</span>
                            <span className="text-2xl font-bold">
                                ₹{plan.price.toLocaleString()}
                            </span>
                        </div>
                    </div>
                </div>

                <DialogFooter>
                    <Button variant="outline" onClick={onClose} disabled={loading}>
                        Cancel
                    </Button>
                    <Button onClick={handleUpgrade} disabled={loading}>
                        {loading ? (
                            <>
                                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                                Processing...
                            </>
                        ) : (
                            <>
                                <CreditCard className="w-4 h-4 mr-2" />
                                Proceed to Payment
                            </>
                        )}
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
