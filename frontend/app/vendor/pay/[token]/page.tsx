'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    Loader2, CreditCard, Building2, CheckCircle, FileText, AlertCircle, Wallet, XCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import axios from 'axios';
import { useRazorpay } from '@/hooks/useRazorpay';

interface PaymentDetails {
    payment: {
        id: string;
        amount: number;
        status: string;
        method: string;
        vendorName: string;
        vendorEmail: string;
        notes?: string;
        purchaseOrder?: {
            poNumber: string;
        };
        company?: {
            name: string;
        };
    };
    orderId: string;
    razorpayKeyId: string;
}

export default function VendorPayPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();

    const [loading, setLoading] = useState(true);
    const [paymentDetails, setPaymentDetails] = useState<PaymentDetails | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [paymentLoading, setPaymentLoading] = useState(false);
    const [paymentSuccess, setPaymentSuccess] = useState(false);

    // Use production-ready Razorpay hook
    const { isLoaded: razorpayLoaded, error: razorpayError } = useRazorpay();

    const token = params?.token as string;

    // Show error if Razorpay fails to load
    useEffect(() => {
        if (razorpayError) {
            toast({
                title: 'Payment Gateway Error',
                description: razorpayError,
                variant: 'destructive'
            });
        }
    }, [razorpayError, toast]);

    useEffect(() => {
        if (token) fetchPaymentDetails();
    }, [token]);

    const fetchPaymentDetails = async () => {
        try {
            const apiUrl = process.env.NEXT_PUBLIC_API_URL;
            // Public endpoint - no auth required
            const res = await axios.get(`${apiUrl}/v1/vendor-payments/pay/${token}`);
            if (res.data.success) {
                setPaymentDetails(res.data.data);
            } else {
                setError(res.data.message || 'Payment not found');
            }
        } catch (err: any) {
            console.error('Fetch error:', err);
            if (err.response?.status === 404) {
                setError('Payment link not found or has expired');
            } else {
                setError(err.response?.data?.message || 'Failed to load payment details');
            }
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);

    const handlePayNow = async () => {
        if (!paymentDetails || !razorpayLoaded) return;

        setPaymentLoading(true);
        try {
            const { payment, orderId, razorpayKeyId } = paymentDetails;

            // Open Razorpay checkout
            const options = {
                key: razorpayKeyId,
                amount: Math.round(payment.amount * 100), // in paise
                currency: 'INR',
                name: payment.company?.name || 'Payment',
                description: `Payment for ${payment.purchaseOrder?.poNumber || 'Vendor Payment'}`,
                order_id: orderId,
                prefill: {
                    name: payment.vendorName || '',
                    email: payment.vendorEmail || ''
                },
                theme: { color: '#10b981' },
                handler: async (response: any) => {
                    try {
                        // Verify payment - public endpoint
                        const apiUrl = process.env.NEXT_PUBLIC_API_URL;
                        await axios.post(`${apiUrl}/v1/vendor-payments/success`, {
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature
                        });

                        setPaymentSuccess(true);
                        toast({
                            title: '✅ Payment Successful!',
                            description: 'Your payment has been processed successfully.',
                        });
                    } catch (err: any) {
                        toast({
                            title: 'Verification Failed',
                            description: err.response?.data?.message || 'Payment verification failed. Please contact support.',
                            variant: 'destructive'
                        });
                    }
                },
                modal: {
                    ondismiss: () => {
                        setPaymentLoading(false);
                    }
                }
            };

            const rzp = new (window as any).Razorpay(options);
            rzp.open();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to initiate payment',
                variant: 'destructive'
            });
        } finally {
            setPaymentLoading(false);
        }
    };

    // Loading state
    if (loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-gradient-to-br from-gray-50 to-gray-100'}`}>
                <div className="text-center">
                    <Loader2 className="w-12 h-12 animate-spin text-green-600 mx-auto mb-4" />
                    <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Loading payment details...</p>
                </div>
            </div>
        );
    }

    // Error state
    if (error) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-gradient-to-br from-gray-50 to-gray-100'}`}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={cn("max-w-md w-full mx-4 p-8 rounded-2xl shadow-xl text-center", isDark ? 'bg-[#232629]' : 'bg-white')}
                >
                    <div className={cn("w-16 h-16 mx-auto mb-4 rounded-full flex items-center justify-center", isDark ? "bg-red-500/20" : "bg-red-100")}>
                        <XCircle className={cn("w-8 h-8", isDark ? "text-red-400" : "text-red-600")} />
                    </div>
                    <h1 className={cn("text-xl font-bold mb-2", isDark ? "text-white" : "text-gray-900")}>
                        Payment Link Invalid
                    </h1>
                    <p className={cn("text-sm mb-6", isDark ? "text-gray-400" : "text-gray-600")}>
                        {error}
                    </p>
                    <Button variant="outline" onClick={() => window.close()}>
                        Close This Page
                    </Button>
                </motion.div>
            </div>
        );
    }

    // Success state
    if (paymentSuccess) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-gradient-to-br from-green-50 to-emerald-50'}`}>
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className={cn("max-w-md w-full mx-4 p-8 rounded-2xl shadow-xl text-center", isDark ? 'bg-[#232629]' : 'bg-white')}
                >
                    <div className={cn("w-20 h-20 mx-auto mb-6 rounded-full flex items-center justify-center", isDark ? "bg-green-500/20" : "bg-green-100")}>
                        <CheckCircle className={cn("w-10 h-10", isDark ? "text-green-400" : "text-green-600")} />
                    </div>
                    <h1 className={cn("text-2xl font-bold mb-2", isDark ? "text-green-400" : "text-green-700")}>
                        Payment Successful!
                    </h1>
                    <p className={cn("text-sm mb-2", isDark ? "text-gray-400" : "text-gray-600")}>
                        Your payment of <strong>{formatCurrency(paymentDetails?.payment.amount || 0)}</strong> has been processed.
                    </p>
                    <p className={cn("text-xs mb-6", isDark ? "text-gray-500" : "text-gray-500")}>
                        A confirmation email has been sent to {paymentDetails?.payment.vendorEmail}
                    </p>
                    <Button variant="outline" onClick={() => window.close()}>
                        Close This Page
                    </Button>
                </motion.div>
            </div>
        );
    }

    const payment = paymentDetails?.payment;

    return (
        <>
            <div className={`min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-gradient-to-br from-gray-50 to-gray-100'}`}>
                {/* Header */}
                <div className={cn("py-4 px-6 border-b", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                    <div className="max-w-2xl mx-auto flex items-center justify-between">
                        <div className="flex items-center gap-3">
                            <div className={cn("p-2 rounded-lg", isDark ? "bg-green-500/20" : "bg-green-100")}>
                                <Wallet className={isDark ? "text-green-400" : "text-green-600"} />
                            </div>
                            <div>
                                <h1 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                    Vendor Payment
                                </h1>
                                <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-500")}>
                                    Secure payment powered by Razorpay
                                </p>
                            </div>
                        </div>
                        <div className={cn("px-3 py-1 rounded-full text-xs font-medium", isDark ? "bg-amber-500/20 text-amber-400" : "bg-amber-100 text-amber-700")}>
                            Payment Pending
                        </div>
                    </div>
                </div>

                {/* Main Content */}
                <main className="max-w-2xl mx-auto p-6 space-y-6">
                    {/* Payment Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className={cn("p-6 rounded-2xl border shadow-lg", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}
                    >
                        {/* Amount */}
                        <div className="text-center mb-6">
                            <p className={cn("text-sm mb-1", isDark ? "text-gray-400" : "text-gray-500")}>Amount to Pay</p>
                            <p className={cn("text-4xl font-bold", isDark ? "text-green-400" : "text-green-600")}>
                                {formatCurrency(payment?.amount || 0)}
                            </p>
                        </div>

                        {/* Details */}
                        <div className={cn("p-4 rounded-xl space-y-3 mb-6", isDark ? 'bg-[#1a1d21]' : 'bg-gray-50')}>
                            <div className="flex justify-between items-center">
                                <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Company</span>
                                <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>
                                    {payment?.company?.name || '-'}
                                </span>
                            </div>
                            <div className="flex justify-between items-center">
                                <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Vendor</span>
                                <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>
                                    {payment?.vendorName || '-'}
                                </span>
                            </div>
                            {payment?.purchaseOrder && (
                                <div className="flex justify-between items-center">
                                    <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>PO Number</span>
                                    <span className={cn("font-mono font-medium", isDark ? "text-blue-400" : "text-blue-600")}>
                                        {payment.purchaseOrder.poNumber}
                                    </span>
                                </div>
                            )}
                            {payment?.notes && (
                                <div className="pt-2 border-t border-dashed" style={{ borderColor: isDark ? '#3d4148' : '#e5e7eb' }}>
                                    <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>Notes</p>
                                    <p className={cn("text-sm", isDark ? "text-gray-300" : "text-gray-700")}>{payment.notes}</p>
                                </div>
                            )}
                        </div>

                        {/* Pay Button */}
                        <Button
                            onClick={handlePayNow}
                            disabled={paymentLoading || !razorpayLoaded}
                            className="w-full h-14 text-lg bg-gradient-to-r from-green-600 to-emerald-600 hover:from-green-700 hover:to-emerald-700 shadow-lg"
                        >
                            {paymentLoading ? (
                                <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Processing...</>
                            ) : !razorpayLoaded ? (
                                <><Loader2 className="w-5 h-5 mr-2 animate-spin" />Loading...</>
                            ) : (
                                <><CreditCard className="w-5 h-5 mr-2" />Pay {formatCurrency(payment?.amount || 0)}</>
                            )}
                        </Button>

                        {/* Security Note */}
                        <div className={cn("mt-4 p-3 rounded-lg text-center", isDark ? 'bg-blue-500/10' : 'bg-blue-50')}>
                            <p className={cn("text-xs", isDark ? "text-blue-300" : "text-blue-700")}>
                                🔒 Secure payment via Razorpay. Your payment information is encrypted.
                            </p>
                        </div>
                    </motion.div>

                    {/* Payment Methods */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className={cn("p-4 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}
                    >
                        <p className={cn("text-sm text-center mb-3", isDark ? "text-gray-400" : "text-gray-500")}>
                            Accepted Payment Methods
                        </p>
                        <div className="flex justify-center gap-4 flex-wrap">
                            {['UPI', 'Cards', 'Net Banking', 'Wallets'].map((method) => (
                                <div key={method} className={cn("px-3 py-1.5 rounded-lg text-xs", isDark ? 'bg-[#1a1d21] text-gray-400' : 'bg-gray-100 text-gray-600')}>
                                    {method}
                                </div>
                            ))}
                        </div>
                    </motion.div>
                </main>
            </div>
        </>
    );
}
