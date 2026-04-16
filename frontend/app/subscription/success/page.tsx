'use client';

import { CheckCircle, Sparkles, CreditCard, ArrowRight, Receipt } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { motion } from 'framer-motion';
import Link from 'next/link';

export default function SubscriptionSuccessPage() {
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
                            className="w-20 h-20 bg-white/20 backdrop-blur-sm rounded-full flex items-center justify-center mx-auto mb-4"
                        >
                            <CheckCircle className="w-10 h-10 text-white" />
                        </motion.div>
                        <h1 className="text-2xl font-bold text-white mb-2">
                            Subscription Activated! 🎉
                        </h1>
                        <p className="text-white/80">
                            Welcome to Accula Premium
                        </p>
                    </div>

                    {/* Content */}
                    <div className="p-8 space-y-6">
                        {/* What's Next */}
                        <div className="bg-gray-50 rounded-xl p-5">
                            <h3 className="font-semibold text-gray-900 mb-3 flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-[#0078d4]" />
                                What's next?
                            </h3>
                            <ul className="space-y-3">
                                {[
                                    'You now have full access to all premium features',
                                    'A confirmation email has been sent to you',
                                    'Your invoice is available in billing history',
                                ].map((item, i) => (
                                    <li key={i} className="flex items-start gap-3 text-sm text-gray-600">
                                        <div className="w-5 h-5 rounded-full bg-emerald-100 flex items-center justify-center flex-shrink-0 mt-0.5">
                                            <CheckCircle className="w-3 h-3 text-emerald-600" />
                                        </div>
                                        {item}
                                    </li>
                                ))}
                            </ul>
                        </div>

                        {/* Action Buttons */}
                        <div className="grid grid-cols-2 gap-3">
                            <Link href="/subscription/billing">
                                <Button
                                    variant="outline"
                                    className="w-full h-11 border-gray-200 text-gray-700 hover:bg-gray-50"
                                >
                                    <Receipt className="w-4 h-4 mr-2" />
                                    View Invoice
                                </Button>
                            </Link>
                            <Link href="/dashboard">
                                <Button className="w-full h-11 bg-[#0078d4] hover:bg-[#106ebe] text-white">
                                    Go to Dashboard
                                    <ArrowRight className="w-4 h-4 ml-2" />
                                </Button>
                            </Link>
                        </div>

                        {/* Support */}
                        <p className="text-center text-sm text-gray-500">
                            Need help? Contact us at support@accula.ai
                        </p>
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
