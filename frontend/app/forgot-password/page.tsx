'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Mail, ArrowLeft, Sparkles, CheckCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

export default function ForgotPasswordPage() {
    const [email, setEmail] = useState('');
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const { toast } = useToast();

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!email) {
            toast({ title: 'Error', description: 'Please enter your email', variant: 'destructive' });
            return;
        }
        setLoading(true);
        try {
            // Use axios directly without auth token for public endpoint
            await axios.post(`${API_BASE_URL}/v1/auth/forgot-password`, { email });
            setSent(true);
            toast({ title: 'Email Sent', description: 'Check your inbox for reset instructions', variant: 'success' });
        } catch (error: any) {
            toast({ title: 'Error', description: error?.response?.data?.message || 'Failed to send reset email', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="h-screen flex overflow-hidden">
            {/* Left Panel - Branding */}
            <div className="hidden lg:flex lg:w-[45%] relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-[#0078d4] via-[#005a9e] to-[#003d6d] animate-gradient-shift" />
                <div className="absolute inset-0 overflow-hidden">
                    <motion.div animate={{ x: [0, 30, 0], y: [0, -20, 0], scale: [1, 1.1, 1] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }} className="absolute top-20 left-10 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
                    <motion.div animate={{ x: [0, -40, 0], y: [0, 30, 0], scale: [1, 1.2, 1] }} transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1 }} className="absolute bottom-20 right-10 w-80 h-80 bg-white/10 rounded-full blur-3xl" />
                </div>
                <div className="relative z-10 p-8 flex flex-col justify-center w-full">
                    <div className="max-w-sm mx-auto space-y-6">
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center">
                                <Sparkles className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-xl font-bold text-white">Accula</span>
                        </motion.div>
                        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-3xl font-bold text-white leading-tight">
                            Forgot Your<br />Password?
                        </motion.h1>
                        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-white/80 text-sm">
                            No worries! Enter your email and we'll send you a secure link to reset your password.
                        </motion.p>
                    </div>
                </div>
            </div>

            {/* Right Panel - Form */}
            <div className="flex-1 flex items-center justify-center p-6 bg-[#f4f5f7]">
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
                    {/* Mobile Logo */}
                    <div className="lg:hidden flex items-center justify-center gap-2 mb-6">
                        <div className="w-10 h-10 bg-[#0078d4] rounded-lg flex items-center justify-center">
                            <Sparkles className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-xl font-bold text-gray-900">Accula</span>
                    </div>

                    <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6">
                        <AnimatePresence mode="wait">
                            {!sent ? (
                                <motion.div key="form" initial={{ opacity: 1 }} exit={{ opacity: 0 }}>
                                    <div className="text-center mb-6">
                                        <h2 className="text-xl font-bold text-gray-900">Reset Password</h2>
                                        <p className="text-gray-500 text-sm mt-1">Enter your email to receive a reset link</p>
                                    </div>

                                    <form onSubmit={handleSubmit} className="space-y-4">
                                        <div className="space-y-1">
                                            <Label htmlFor="email" className="text-sm font-medium text-gray-700">Email Address</Label>
                                            <div className="relative">
                                                <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                                <Input
                                                    id="email"
                                                    type="email"
                                                    placeholder="you@example.com"
                                                    value={email}
                                                    onChange={(e) => setEmail(e.target.value)}
                                                    required
                                                    className="pl-9 h-10 text-sm border-gray-200 focus:border-[#0078d4] focus:ring-[#0078d4]"
                                                />
                                            </div>
                                        </div>

                                        <Button type="submit" className="w-full h-10 bg-[#0078d4] hover:bg-[#106ebe] text-white text-sm font-medium" disabled={loading}>
                                            {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Sending...</> : 'Send Reset Link'}
                                        </Button>
                                    </form>
                                </motion.div>
                            ) : (
                                <motion.div key="success" initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center py-4">
                                    <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                        <CheckCircle className="w-8 h-8 text-green-600" />
                                    </div>
                                    <h3 className="text-lg font-bold text-gray-900 mb-2">Check Your Email</h3>
                                    <p className="text-gray-500 text-sm mb-4">
                                        We've sent a password reset link to<br />
                                        <span className="font-medium text-gray-700">{email}</span>
                                    </p>
                                    <p className="text-xs text-gray-400">
                                        Didn't receive the email? Check your spam folder or{' '}
                                        <button onClick={() => setSent(false)} className="text-[#0078d4] hover:underline">try again</button>
                                    </p>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        <div className="mt-6 pt-4 border-t border-gray-100 text-center">
                            <Link href="/login" className="text-sm text-gray-500 hover:text-gray-700 inline-flex items-center gap-1">
                                <ArrowLeft className="w-4 h-4" />
                                Back to Sign In
                            </Link>
                        </div>
                    </div>
                </motion.div>
            </div>

            <style jsx global>{`
                @keyframes gradient-shift {
                    0%, 100% { background-position: 0% 50%; }
                    50% { background-position: 100% 50%; }
                }
                .animate-gradient-shift {
                    background-size: 200% 200%;
                    animation: gradient-shift 15s ease infinite;
                }
            `}</style>
        </div>
    );
}
