'use client';

import { useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useDispatch, useSelector } from 'react-redux';
import { AppDispatch, RootState } from '@/store/store';
import { fetchPaymentDetails, verifyPayment, setProcessing } from '@/store/slices/paymentSlice';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { AlertCircle, CreditCard, FileText, Building2, Lock, Shield, Calendar, User, Loader2, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { useRazorpay } from '@/hooks/useRazorpay';

export default function PaymentPage() {
    const params = useParams();
    const router = useRouter();
    const dispatch = useDispatch<AppDispatch>();
    const token = params.token as string;

    // Use production-ready Razorpay hook
    const { isLoaded: razorpayLoaded, error: razorpayError } = useRazorpay();

    const { paymentData, loading, error, processing } = useSelector((state: RootState) => state.payment);

    useEffect(() => {
        if (token) {
            dispatch(fetchPaymentDetails(token));
        }
    }, [token, dispatch]);

    const handlePayment = () => {
        if (!paymentData) return;

        dispatch(setProcessing(true));

        const options = {
            key: paymentData.razorpayKey,
            amount: paymentData.payment.amount * 100,
            currency: 'INR',
            name: paymentData.invoice.company.name,
            description: `Payment for Invoice ${paymentData.invoice.invoiceNumber}`,
            image: paymentData.invoice.company.logoUrl || '',
            order_id: paymentData.payment.orderId,
            handler: async function (response: any) {
                try {
                    await dispatch(verifyPayment(response)).unwrap();
                    router.push(`/payment-success?invoice=${paymentData.invoice.invoiceNumber}&amount=${paymentData.invoice.totalAmount}`);
                } catch (error) {
                    console.error('Payment verification error:', error);
                    alert('Payment verification failed. Please contact support.');
                    dispatch(setProcessing(false));
                }
            },
            prefill: {
                name: paymentData.invoice.customer.name,
                email: paymentData.invoice.customer.email,
                contact: paymentData.invoice.customer.phone,
            },
            theme: {
                color: '#0078d4',
            },
            modal: {
                ondismiss: function () {
                    dispatch(setProcessing(false));
                }
            }
        };

        const rzp = new (window as any).Razorpay(options);
        rzp.on('payment.failed', function (response: any) {
            alert(`Payment failed: ${response.error.description}`);
            dispatch(setProcessing(false));
        });
        rzp.open();
    };

    if (loading) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7]">
                <div className="text-center">
                    <Loader2 className="w-10 h-10 animate-spin text-[#0078d4] mx-auto mb-4" />
                    <p className="text-gray-600 font-medium">Loading payment details...</p>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7] p-4">
                <motion.div
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="bg-white rounded-2xl shadow-xl border border-gray-100 max-w-md w-full p-8 text-center"
                >
                    <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                        <AlertCircle className="w-8 h-8 text-red-600" />
                    </div>
                    <h1 className="text-xl font-bold text-gray-900 mb-2">Payment Link Error</h1>
                    <p className="text-gray-600 mb-4">{error}</p>
                    <p className="text-sm text-gray-500">
                        Please contact the company if you believe this is an error.
                    </p>
                </motion.div>
            </div>
        );
    }

    if (!paymentData) return null;

    return (
        <>

            <div className="min-h-screen bg-[#f4f5f7] py-8 px-4">
                <div className="max-w-2xl mx-auto">
                    {/* Header */}
                    <motion.div
                        initial={{ opacity: 0, y: -20 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="text-center mb-8"
                    >
                        {paymentData.invoice.company.logoUrl ? (
                            <img
                                src={paymentData.invoice.company.logoUrl}
                                alt={paymentData.invoice.company.name}
                                className="h-16 mx-auto mb-4"
                            />
                        ) : (
                            <div className="inline-flex items-center justify-center w-16 h-16 bg-gradient-to-br from-[#0078d4] to-[#005a9e] rounded-xl mb-4">
                                <Building2 className="w-8 h-8 text-white" />
                            </div>
                        )}
                        <h1 className="text-2xl font-bold text-gray-900 mb-2">
                            {paymentData.invoice.company.name}
                        </h1>
                        <div className="flex items-center justify-center gap-2 text-gray-500 text-sm">
                            <Lock className="w-4 h-4" />
                            Secure Payment Portal
                        </div>
                    </motion.div>

                    {/* Invoice Details Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.1 }}
                        className="bg-white rounded-2xl shadow-lg border border-gray-100 overflow-hidden mb-6"
                    >
                        <div className="bg-gradient-to-r from-[#0078d4] to-[#005a9e] px-6 py-4">
                            <div className="flex items-center gap-2 text-white">
                                <FileText className="w-5 h-5" />
                                <h2 className="text-lg font-semibold">Invoice Details</h2>
                            </div>
                        </div>

                        <div className="p-6">
                            {/* Invoice Info Grid */}
                            <div className="grid grid-cols-2 gap-4 mb-6">
                                <div>
                                    <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Invoice Number</p>
                                    <p className="font-semibold text-gray-900">{paymentData.invoice.invoiceNumber}</p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Customer</p>
                                    <p className="font-semibold text-gray-900">{paymentData.invoice.customer.name}</p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Invoice Date</p>
                                    <p className="font-semibold text-gray-900">
                                        {new Date(paymentData.invoice.issueDate).toLocaleDateString('en-IN', {
                                            day: 'numeric', month: 'short', year: 'numeric'
                                        })}
                                    </p>
                                </div>
                                <div>
                                    <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Due Date</p>
                                    <p className="font-semibold text-gray-900">
                                        {new Date(paymentData.invoice.dueDate).toLocaleDateString('en-IN', {
                                            day: 'numeric', month: 'short', year: 'numeric'
                                        })}
                                    </p>
                                </div>
                            </div>

                            {/* Invoice Items */}
                            {paymentData.invoice.items && paymentData.invoice.items.length > 0 && (
                                <div className="border-t border-gray-100 pt-4 mb-4">
                                    <h3 className="font-semibold text-gray-900 mb-3">Items</h3>
                                    <div className="space-y-3">
                                        {paymentData.invoice.items.map((item, index) => (
                                            <div key={index} className="flex justify-between items-start text-sm bg-gray-50 rounded-lg p-3">
                                                <div className="flex-1">
                                                    <p className="text-gray-900 font-medium">{item.title}</p>
                                                    <p className="text-gray-500 text-xs mt-0.5">
                                                        {item.quantity} × ₹{item.rate.toFixed(2)} (GST {item.gstRate}%)
                                                    </p>
                                                </div>
                                                <span className="font-semibold text-gray-900 ml-4">
                                                    ₹{(item.quantity * item.rate).toFixed(2)}
                                                </span>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )}

                            {/* Total Amount */}
                            <div className="border-t-2 border-gray-200 pt-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-lg font-bold text-gray-900">Total Amount</span>
                                    <span className="text-3xl font-bold text-[#0078d4]">
                                        ₹{paymentData.invoice.totalAmount.toFixed(2)}
                                    </span>
                                </div>
                                <p className="text-xs text-gray-500 text-right mt-1">Inclusive of all taxes</p>
                            </div>
                        </div>
                    </motion.div>

                    {/* Payment Button Card */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.2 }}
                        className="bg-white rounded-2xl shadow-lg border border-gray-100 p-6 mb-6"
                    >
                        <Button
                            onClick={handlePayment}
                            disabled={processing}
                            className="w-full h-14 bg-[#0078d4] hover:bg-[#106ebe] text-white text-lg font-semibold rounded-xl shadow-lg hover:shadow-xl transition-all disabled:opacity-50"
                        >
                            {processing ? (
                                <div className="flex items-center justify-center">
                                    <Loader2 className="w-5 h-5 animate-spin mr-3" />
                                    Processing Payment...
                                </div>
                            ) : (
                                <div className="flex items-center justify-center">
                                    <CreditCard className="w-5 h-5 mr-3" />
                                    Pay ₹{paymentData.invoice.totalAmount.toFixed(2)}
                                </div>
                            )}
                        </Button>

                        {/* Security Info */}
                        <div className="mt-6 space-y-3">
                            <div className="flex items-center justify-center gap-4">
                                <div className="flex items-center gap-1.5 text-sm text-gray-500">
                                    <Shield className="w-4 h-4 text-emerald-500" />
                                    256-bit SSL
                                </div>
                                <Badge variant="secondary" className="bg-gray-100 text-gray-600 text-xs">
                                    PCI Compliant
                                </Badge>
                            </div>
                            <p className="text-center text-xs text-gray-500">
                                Secure payment powered by Razorpay • UPI, Cards, Net Banking, Wallets
                            </p>
                        </div>
                    </motion.div>

                    {/* Company Contact */}
                    <div className="text-center">
                        <p className="text-sm text-gray-600 mb-1">
                            Need help? Contact {paymentData.invoice.company.name}
                        </p>
                        <p className="text-sm text-gray-500">
                            {paymentData.invoice.company.email} | {paymentData.invoice.company.phone}
                        </p>
                    </div>
                </div>
            </div>
        </>
    );
}
