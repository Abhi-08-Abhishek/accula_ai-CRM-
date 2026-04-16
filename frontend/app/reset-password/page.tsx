'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, Lock, Eye, EyeOff, ArrowLeft, Sparkles, CheckCircle, XCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import axios from 'axios';

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL;

function ResetPasswordContent() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const token = searchParams.get('token');

    const [password, setPassword] = useState('');
    const [confirmPassword, setConfirmPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [verifying, setVerifying] = useState(true);
    const [tokenValid, setTokenValid] = useState(false);
    const [userEmail, setUserEmail] = useState('');
    const [success, setSuccess] = useState(false);

    useEffect(() => {
        if (token) {
            verifyToken();
        } else {
            setVerifying(false);
        }
    }, [token]);

    const verifyToken = async () => {
        try {
            const response = await axios.get(`${API_BASE_URL}/v1/auth/reset-password/${token}`);
            if (response.data.success) {
                setTokenValid(true);
                setUserEmail(response.data.user?.email || '');
            }
        } catch (error) {
            setTokenValid(false);
        } finally {
            setVerifying(false);
        }
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (password !== confirmPassword) {
            toast({ title: 'Error', description: 'Passwords do not match', variant: 'destructive' });
            return;
        }
        if (password.length < 6) {
            toast({ title: 'Error', description: 'Password must be at least 6 characters', variant: 'destructive' });
            return;
        }

        setLoading(true);
        try {
            await axios.post(`${API_BASE_URL}/v1/auth/reset-password`, { token, password });
            setSuccess(true);
            toast({ title: 'Success', description: 'Your password has been reset', variant: 'success' });
        } catch (error: any) {
            toast({ title: 'Error', description: error?.response?.data?.message || 'Failed to reset password', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    if (verifying) {
        return (
            <div className="h-screen flex items-center justify-center bg-[#f4f5f7]">
                <Loader2 className="w-8 h-8 animate-spin text-[#0078d4]" />
            </div>
        );
    }

    return (
        <div className="h-screen flex overflow-hidden">
            {/* Left Panel */}
            <div className="hidden lg:flex lg:w-[45%] relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-[#0078d4] via-[#005a9e] to-[#003d6d] animate-gradient-shift" />
                <div className="absolute inset-0 overflow-hidden">
                    <motion.div animate={{ x: [0, 30, 0], y: [0, -20, 0], scale: [1, 1.1, 1] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }} className="absolute top-20 left-10 w-64 h-64 bg-white/10 rounded-full blur-3xl" />
                    <motion.div animate={{ x: [0, -40, 0], y: [0, 30, 0], scale: [1, 1.2, 1] }} transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1 }} className="absolute bottom-20 right-10 w-80 h-80 bg-white/10 rounded-full blur-3xl" />
                </div>
                <div className="relative z-10 p-8 flex flex-col justify-center w-full">
                    <div className="max-w-sm mx-auto space-y-6">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center">
                                <Sparkles className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-xl font-bold text-white">Accula</span>
                        </div>
                        <h1 className="text-3xl font-bold text-white leading-tight">
                            Create New<br />Password
                        </h1>
                        <p className="text-white/80 text-sm">
                            Choose a strong password to protect your account.
                        </p>
                    </div>
                </div>
            </div>

            {/* Right Panel */}
            <div className="flex-1 flex items-center justify-center p-6 bg-[#f4f5f7]">
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
                    <div className="lg:hidden flex items-center justify-center gap-2 mb-6">
                        <div className="w-10 h-10 bg-[#0078d4] rounded-lg flex items-center justify-center">
                            <Sparkles className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-xl font-bold text-gray-900">Accula</span>
                    </div>

                    <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6">
                        {!token ? (
                            <div className="text-center py-4">
                                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <XCircle className="w-8 h-8 text-red-600" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 mb-2">Invalid Link</h3>
                                <p className="text-gray-500 text-sm mb-4">This password reset link is invalid or missing.</p>
                                <Link href="/forgot-password">
                                    <Button className="bg-[#0078d4] hover:bg-[#106ebe]">Request New Link</Button>
                                </Link>
                            </div>
                        ) : !tokenValid ? (
                            <div className="text-center py-4">
                                <div className="w-16 h-16 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <XCircle className="w-8 h-8 text-red-600" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 mb-2">Link Expired</h3>
                                <p className="text-gray-500 text-sm mb-4">This reset link has expired or already been used.</p>
                                <Link href="/forgot-password">
                                    <Button className="bg-[#0078d4] hover:bg-[#106ebe]">Request New Link</Button>
                                </Link>
                            </div>
                        ) : success ? (
                            <div className="text-center py-4">
                                <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                                    <CheckCircle className="w-8 h-8 text-green-600" />
                                </div>
                                <h3 className="text-lg font-bold text-gray-900 mb-2">Password Reset!</h3>
                                <p className="text-gray-500 text-sm mb-4">Your password has been successfully changed.</p>
                                <Link href="/login">
                                    <Button className="bg-[#0078d4] hover:bg-[#106ebe]">Sign In Now</Button>
                                </Link>
                            </div>
                        ) : (
                            <>
                                <div className="text-center mb-6">
                                    <h2 className="text-xl font-bold text-gray-900">New Password</h2>
                                    {userEmail && <p className="text-gray-500 text-sm mt-1">for {userEmail}</p>}
                                </div>

                                <form onSubmit={handleSubmit} className="space-y-4">
                                    <div className="space-y-1">
                                        <Label htmlFor="password" className="text-sm font-medium text-gray-700">New Password</Label>
                                        <div className="relative">
                                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                            <Input
                                                id="password"
                                                type={showPassword ? "text" : "password"}
                                                placeholder="••••••••"
                                                value={password}
                                                onChange={(e) => setPassword(e.target.value)}
                                                required
                                                minLength={6}
                                                className="pl-9 pr-10 h-10 text-sm border-gray-200 focus:border-[#0078d4]"
                                            />
                                            <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                            </button>
                                        </div>
                                    </div>

                                    <div className="space-y-1">
                                        <Label htmlFor="confirmPassword" className="text-sm font-medium text-gray-700">Confirm Password</Label>
                                        <div className="relative">
                                            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                            <Input
                                                id="confirmPassword"
                                                type={showPassword ? "text" : "password"}
                                                placeholder="••••••••"
                                                value={confirmPassword}
                                                onChange={(e) => setConfirmPassword(e.target.value)}
                                                required
                                                className="pl-9 h-10 text-sm border-gray-200 focus:border-[#0078d4]"
                                            />
                                        </div>
                                    </div>

                                    <Button type="submit" className="w-full h-10 bg-[#0078d4] hover:bg-[#106ebe] text-white text-sm font-medium" disabled={loading}>
                                        {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Resetting...</> : 'Reset Password'}
                                    </Button>
                                </form>
                            </>
                        )}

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

export default function ResetPasswordPage() {
    return (
        <Suspense fallback={<div className="h-screen flex items-center justify-center bg-[#f4f5f7]"><Loader2 className="w-8 h-8 animate-spin text-[#0078d4]" /></div>}>
            <ResetPasswordContent />
        </Suspense>
    );
}
