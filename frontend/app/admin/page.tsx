'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { AdminProvider, useAdmin } from '@/contexts/admin-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Checkbox } from '@/components/ui/checkbox';
import { Loader2, Mail, Lock, ArrowRight, Shield, Building2, CreditCard, Eye, EyeOff, CheckCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';

function AdminLoginForm() {
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [rememberMe, setRememberMe] = useState(false);
    const [error, setError] = useState('');
    const [isSubmitting, setIsSubmitting] = useState(false);
    const { login, isAuthenticated, isLoading } = useAdmin();
    const router = useRouter();

    useEffect(() => {
        if (isAuthenticated && !isLoading) {
            router.push('/admin/dashboard');
        }
    }, [isAuthenticated, isLoading, router]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setError('');
        setIsSubmitting(true);
        try {
            await login(email, password);
            router.push('/admin/dashboard');
        } catch (err: any) {
            setError(err.response?.data?.message || err.message || 'Login failed');
        } finally {
            setIsSubmitting(false);
        }
    };

    if (isLoading) {
        return (
            <div className="h-screen flex items-center justify-center bg-[#f4f5f7] overflow-hidden">
                <Loader2 className="h-8 w-8 animate-spin text-slate-700" />
            </div>
        );
    }

    return (
        <div className="h-screen flex overflow-hidden">
            {/* Left Panel - Animated Branding */}
            <div className="hidden lg:flex lg:w-[45%] relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-br from-slate-900 via-slate-800 to-slate-900 animate-gradient-shift" />
                <div className="absolute inset-0 overflow-hidden">
                    <motion.div animate={{ x: [0, 30, 0], y: [0, -20, 0], scale: [1, 1.1, 1] }} transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }} className="absolute top-20 left-10 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl" />
                    <motion.div animate={{ x: [0, -40, 0], y: [0, 30, 0], scale: [1, 1.2, 1] }} transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 1 }} className="absolute bottom-20 right-10 w-80 h-80 bg-purple-500/10 rounded-full blur-3xl" />
                </div>
                <div className="relative z-10 p-8 flex flex-col justify-center w-full">
                    <div className="max-w-sm mx-auto space-y-6">
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="flex items-center gap-3">
                            <div className="w-10 h-10 bg-white/10 backdrop-blur-sm rounded-lg flex items-center justify-center">
                                <Shield className="w-5 h-5 text-white" />
                            </div>
                            <span className="text-xl font-bold text-white">Accula Admin</span>
                        </motion.div>
                        <motion.h1 initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="text-3xl font-bold text-white leading-tight">
                            Manage Your<br />Platform
                        </motion.h1>
                        <motion.p initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className="text-white/70 text-sm">
                            Access the admin dashboard to manage companies and subscriptions.
                        </motion.p>
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="flex gap-3 pt-2">
                            <div className="bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2 border border-white/10">
                                <div className="flex items-center gap-1.5 text-white text-sm">
                                    <Building2 className="w-4 h-4 text-blue-400" />
                                    <span className="font-medium">Companies</span>
                                </div>
                            </div>
                            <div className="bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2 border border-white/10">
                                <div className="flex items-center gap-1.5 text-white text-sm">
                                    <CreditCard className="w-4 h-4 text-emerald-400" />
                                    <span className="font-medium">Subscriptions</span>
                                </div>
                            </div>
                        </motion.div>
                    </div>
                </div>
            </div>

            {/* Right Panel - Login Form */}
            <div className="flex-1 flex items-center justify-center p-6 bg-[#f4f5f7]">
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
                    <div className="lg:hidden flex items-center justify-center gap-2 mb-6">
                        <div className="w-10 h-10 bg-slate-800 rounded-lg flex items-center justify-center">
                            <Shield className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-xl font-bold text-gray-900">Accula Admin</span>
                    </div>

                    <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6">
                        <div className="text-center mb-6">
                            <h2 className="text-xl font-bold text-gray-900">Admin Portal</h2>
                            <p className="text-gray-500 text-sm mt-1">Sign in to access the dashboard</p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            {error && (
                                <div className="p-2.5 bg-red-50 border border-red-200 rounded-lg text-red-600 text-sm">
                                    {error}
                                </div>
                            )}

                            <div className="space-y-1">
                                <Label htmlFor="email" className="text-sm font-medium text-gray-700">Email</Label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <Input id="email" type="email" placeholder="admin@accula.com" value={email} onChange={(e) => setEmail(e.target.value)} required className="pl-9 h-10 text-sm border-gray-200 focus:border-slate-700 focus:ring-slate-700" />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="password" className="text-sm font-medium text-gray-700">Password</Label>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <Input id="password" type={showPassword ? "text" : "password"} placeholder="••••••••" value={password} onChange={(e) => setPassword(e.target.value)} required className="pl-9 pr-10 h-10 text-sm border-gray-200 focus:border-slate-700 focus:ring-slate-700" />
                                    <button type="button" onClick={() => setShowPassword(!showPassword)} className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600">
                                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                    </button>
                                </div>
                            </div>

                            <div className="flex items-center space-x-2">
                                <Checkbox id="remember" checked={rememberMe} onCheckedChange={(checked) => setRememberMe(checked as boolean)} />
                                <label htmlFor="remember" className="text-sm text-gray-600 cursor-pointer">Remember me</label>
                            </div>

                            <Button type="submit" variant="dark" className="w-full h-10 text-sm" disabled={isSubmitting}>
                                {isSubmitting ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</> : <>Sign In<ArrowRight className="ml-2 h-4 w-4" /></>}
                            </Button>
                        </form>

                        <div className="mt-4 pt-4 border-t border-gray-100 text-center">
                            <p className="text-xs text-gray-500">
                                Regular user? <Link href="/login" className="text-slate-700 hover:underline font-medium">User Login</Link>
                            </p>
                        </div>

                        {/* Trust Badges */}
                        <div className="mt-4 pt-3 border-t border-gray-100">
                            <div className="flex items-center justify-center gap-4 text-gray-400">
                                <div className="flex items-center gap-1">
                                    <Shield className="w-3 h-3" />
                                    <span className="text-[10px]">Secure Access</span>
                                </div>
                                <div className="flex items-center gap-1">
                                    <CheckCircle className="w-3 h-3" />
                                    <span className="text-[10px]">2FA Enabled</span>
                                </div>
                            </div>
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

export default function AdminLoginPage() {
    return (
        <AdminProvider>
            <AdminLoginForm />
        </AdminProvider>
    );
}
