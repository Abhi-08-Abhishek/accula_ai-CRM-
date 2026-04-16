'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Building2, Lock, Mail, ArrowRight, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { motion } from 'framer-motion';

export default function VendorPortalLoginPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { login, isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(false);
    const [formData, setFormData] = useState({
        email: '',
        password: '',
        companyId: ''
    });

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            localStorage.removeItem('token');
            localStorage.removeItem('user');
            localStorage.removeItem('employeeToken');
            localStorage.removeItem('employee');
        }
    }, [authLoading, isAuthenticated]);

    useEffect(() => {
        if (!authLoading && isAuthenticated) {
            router.push('/vendor-portal/dashboard');
        }
    }, [authLoading, isAuthenticated, router]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.email || !formData.password || !formData.companyId) {
            toast({ title: 'Error', description: 'All fields are required', variant: 'destructive' });
            return;
        }
        setLoading(true);
        try {
            await login(formData.email, formData.password, formData.companyId);
            toast({ title: 'Welcome!', description: 'Login successful', variant: 'success' });
            router.push('/vendor-portal/dashboard');
        } catch (err: any) {
            toast({ title: 'Login Failed', description: err.message || 'Invalid credentials', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    if (authLoading) {
        return (
            <div className="h-screen flex items-center justify-center bg-[#f4f5f7] overflow-hidden">
                <Loader2 className="w-8 h-8 animate-spin text-[#059669]" />
            </div>
        );
    }

    return (
        <div className="h-screen flex overflow-hidden">
            {/* Left Panel - Branding (hidden on mobile) */}
            <div className="hidden lg:flex lg:w-[45%] bg-gradient-to-br from-[#059669] to-[#047857] p-8 flex-col justify-center relative">
                <div className="absolute inset-0 opacity-10">
                    <div className="absolute top-10 left-10 w-48 h-48 bg-white rounded-full blur-3xl" />
                    <div className="absolute bottom-10 right-10 w-64 h-64 bg-white rounded-full blur-3xl" />
                </div>
                <div className="relative z-10 max-w-sm mx-auto space-y-6">
                    <div className="flex items-center gap-3">
                        <div className="w-10 h-10 bg-white/20 backdrop-blur-sm rounded-lg flex items-center justify-center">
                            <Building2 className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-xl font-bold text-white">Vendor Portal</span>
                    </div>
                    <h1 className="text-3xl font-bold text-white leading-tight">
                        Access Your<br />Purchase Orders
                    </h1>
                    <p className="text-white/80 text-sm">
                        View purchase orders, track transactions, and download statements.
                    </p>
                    <div className="flex gap-3 pt-2">
                        <div className="bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2">
                            <div className="text-xl font-bold text-white">24/7</div>
                            <div className="text-white/70 text-xs">Access</div>
                        </div>
                        <div className="bg-white/10 backdrop-blur-sm rounded-lg px-3 py-2">
                            <div className="text-xl font-bold text-white">Secure</div>
                            <div className="text-white/70 text-xs">Portal</div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Right Panel - Login Form */}
            <div className="flex-1 flex items-center justify-center p-6 bg-[#f4f5f7]">
                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="w-full max-w-sm">
                    {/* Mobile Logo */}
                    <div className="lg:hidden flex items-center justify-center gap-2 mb-6">
                        <div className="w-10 h-10 bg-[#059669] rounded-lg flex items-center justify-center">
                            <Building2 className="w-5 h-5 text-white" />
                        </div>
                        <span className="text-xl font-bold text-gray-900">Vendor Portal</span>
                    </div>

                    <div className="bg-white rounded-xl shadow-lg border border-gray-100 p-6">
                        <div className="text-center mb-6">
                            <h2 className="text-xl font-bold text-gray-900">Sign In</h2>
                            <p className="text-gray-500 text-sm mt-1">Access your vendor portal</p>
                        </div>

                        <form onSubmit={handleSubmit} className="space-y-4">
                            <div className="space-y-1">
                                <Label htmlFor="companyId" className="text-sm font-medium text-gray-700">Company ID</Label>
                                <div className="relative">
                                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <Input
                                        id="companyId"
                                        value={formData.companyId}
                                        onChange={(e) => setFormData({ ...formData, companyId: e.target.value })}
                                        placeholder="Enter company ID"
                                        required
                                        className="pl-9 h-10 text-sm border-gray-200 focus:border-[#059669] focus:ring-[#059669]"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="email" className="text-sm font-medium text-gray-700">Email</Label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <Input
                                        id="email"
                                        type="email"
                                        value={formData.email}
                                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                        placeholder="you@example.com"
                                        required
                                        className="pl-9 h-10 text-sm border-gray-200 focus:border-[#059669] focus:ring-[#059669]"
                                    />
                                </div>
                            </div>

                            <div className="space-y-1">
                                <Label htmlFor="password" className="text-sm font-medium text-gray-700">Password</Label>
                                <div className="relative">
                                    <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                    <Input
                                        id="password"
                                        type="password"
                                        value={formData.password}
                                        onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                                        placeholder="••••••••"
                                        required
                                        className="pl-9 h-10 text-sm border-gray-200 focus:border-[#059669] focus:ring-[#059669]"
                                    />
                                </div>
                            </div>

                            <Button type="submit" className="w-full h-10 bg-[#059669] hover:bg-[#047857] text-white text-sm font-medium" disabled={loading}>
                                {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Signing in...</> : <>Sign In<ArrowRight className="ml-2 h-4 w-4" /></>}
                            </Button>
                        </form>

                        <div className="mt-4 pt-4 border-t border-gray-100 text-center space-y-1.5">
                            <p className="text-xs text-gray-500">
                                Customer? <Link href="/portal/login" className="text-[#059669] hover:underline font-medium">Customer Portal</Link>
                            </p>
                            <p className="text-xs text-gray-500">
                                Business owner? <Link href="/login" className="text-[#059669] hover:underline font-medium">Business Login</Link>
                            </p>
                        </div>
                    </div>
                </motion.div>
            </div>
        </div>
    );
}
