'use client';

import { Suspense } from 'react';
import { useSearchParams, useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { CheckCircle, Download, Home, Mail, Sparkles, Receipt } from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';

function PaymentSuccessContent() {
    const searchParams = useSearchParams();
    const router = useRouter();
    const invoiceNumber = searchParams.get('invoice');
    const amount = searchParams.get('amount');

    return (
        <div className="min-h-screen bg-[#f4f5f7] flex items-center justify-center p-4">
            <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                className="w-full max-w-lg"
            >
                <div className="bg-white rounded-2xl shadow-xl border border-gray-100 overflow-hidden">
                    {/* Success Header */}
                    <div className="bg-gradient-to-r from-emerald-500 to-teal-500 px-8 py-10 text-center">
                        <motion.div
                            initial={{ scale: 0 }}
                            animate={{ scale: 1 }}
                            transition={{ delay: 0.2, type: "spring", stiffness: 200 }}
                            className="w-24 h-24 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center mx-auto mb-4"
                        >
                            <CheckCircle className="w-12 h-12 text-white" />
                        </motion.div>
                        <h1 className="text-2xl font-bold text-white mb-2">
                            Payment Successful!
                        </h1>
                        <p className="text-white/80">
                            Thank you for your payment
                        </p>
                    </div>

                    {/* Payment Details */}
                    <div className="p-8 space-y-6">
                        <div className="bg-gradient-to-r from-emerald-50 to-teal-50 rounded-xl p-5 border border-emerald-100">
                            <div className="flex justify-between items-center">
                                <div>
                                    <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Invoice Number</p>
                                    <p className="font-bold text-lg text-gray-900">{invoiceNumber || 'N/A'}</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-xs uppercase tracking-wide text-gray-500 mb-1">Amount Paid</p>
                                    <p className="font-bold text-2xl text-emerald-600">
                                        ₹{amount ? parseFloat(amount).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
                                    </p>
                                </div>
                            </div>
                        </div>

                        {/* Success Message */}
                        <div className="text-center py-2">
                            <p className="text-gray-700 mb-1">
                                Your payment has been processed successfully.
                            </p>
                            <p className="text-sm text-gray-500">
                                A confirmation email has been sent to your registered email address.
                            </p>
                        </div>

                        {/* Action Buttons */}
                        <div className="grid grid-cols-2 gap-3">
                            <Button
                                onClick={() => window.print()}
                                variant="outline"
                                className="h-12 border-gray-200 text-gray-700 hover:bg-gray-50"
                            >
                                <Download className="w-4 h-4 mr-2" />
                                Download Receipt
                            </Button>
                            <Link href="/">
                                <Button className="w-full h-12 bg-[#0078d4] hover:bg-[#106ebe] text-white">
                                    <Home className="w-4 h-4 mr-2" />
                                    Back to Home
                                </Button>
                            </Link>
                        </div>

                        {/* What Happens Next */}
                        <div className="border-t border-gray-100 pt-6">
                            <div className="flex items-start gap-3">
                                <div className="w-10 h-10 rounded-lg bg-[#0078d4]/10 flex items-center justify-center flex-shrink-0">
                                    <Mail className="w-5 h-5 text-[#0078d4]" />
                                </div>
                                <div>
                                    <p className="font-medium text-gray-900 mb-2">What happens next?</p>
                                    <ul className="space-y-1.5 text-sm text-gray-600">
                                        <li className="flex items-center gap-2">
                                            <CheckCircle className="w-4 h-4 text-emerald-500" />
                                            You'll receive a payment confirmation email
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <CheckCircle className="w-4 h-4 text-emerald-500" />
                                            Your invoice has been marked as paid
                                        </li>
                                        <li className="flex items-center gap-2">
                                            <CheckCircle className="w-4 h-4 text-emerald-500" />
                                            A receipt will be sent to your email
                                        </li>
                                    </ul>
                                </div>
                            </div>
                        </div>

                        {/* Support */}
                        <div className="bg-gray-50 rounded-xl p-4 text-center">
                            <p className="text-sm text-gray-600">
                                Need help? Contact support or check your email for details.
                            </p>
                        </div>
                    </div>
                </div>

                {/* Footer */}
                <div className="text-center mt-6">
                    <div className="flex items-center justify-center gap-2 text-gray-400">
                        <Sparkles className="w-4 h-4" />
                        <span className="text-sm">Powered by Accula</span>
                    </div>
                </div>
            </motion.div>
        </div>
    );
}

export default function PaymentSuccessPage() {
    return (
        <Suspense fallback={
            <div className="min-h-screen flex items-center justify-center bg-[#f4f5f7]">
                <div className="w-8 h-8 border-2 border-[#0078d4] border-t-transparent rounded-full animate-spin" />
            </div>
        }>
            <PaymentSuccessContent />
        </Suspense>
    );
}
