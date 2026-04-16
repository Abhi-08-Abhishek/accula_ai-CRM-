'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter, useParams } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { budgetApi } from '@/lib/api-client';
import api from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    ArrowLeft, Loader2, Wallet, Play, BarChart3, Edit, Trash2,
    CheckCircle, FileText, AlertCircle, TrendingUp, TrendingDown, RefreshCcw
} from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { cn } from '@/lib/utils';

const statusConfig: Record<string, { color: string; bg: string; icon: any }> = {
    Draft: { color: 'text-gray-600', bg: 'bg-gray-100', icon: FileText },
    Active: { color: 'text-green-600', bg: 'bg-green-100', icon: CheckCircle },
    Completed: { color: 'text-blue-600', bg: 'bg-blue-100', icon: CheckCircle },
    Cancelled: { color: 'text-red-600', bg: 'bg-red-100', icon: AlertCircle },
};

export default function BudgetDetailPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const budgetId = params?.id as string;

    const [budget, setBudget] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [activating, setActivating] = useState(false);
    const [syncing, setSyncing] = useState(false);

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany && budgetId) {
            fetchBudget();
        }
    }, [user, activeCompany, budgetId]);

    const fetchBudget = async () => {
        try {
            setLoading(true);
            const res = await budgetApi.getById(budgetId);
            setBudget(res.data.data || res.data);
        } catch (err) {
            console.error('Failed to fetch budget:', err);
            toast({ title: 'Error', description: 'Failed to load budget', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleActivate = async () => {
        try {
            setActivating(true);
            await budgetApi.activate(budgetId);
            toast({ title: 'Success', description: 'Budget activated successfully' });
            fetchBudget();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to activate budget',
                variant: 'destructive'
            });
        } finally {
            setActivating(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm('Are you sure you want to delete this budget?')) return;
        try {
            await budgetApi.delete(budgetId);
            toast({ title: 'Success', description: 'Budget deleted successfully' });
            router.push('/budgets');
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to delete budget',
                variant: 'destructive'
            });
        }
    };

    const handleSync = async () => {
        try {
            setSyncing(true);
            // Use direct API call since budgetApi.syncActuals not yet defined
            await api.post(`/v1/budgets/${budgetId}/sync`);
            toast({ title: 'Success', description: 'Budget actuals synced with accounts' });
            fetchBudget();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to sync actuals',
                variant: 'destructive'
            });
        } finally {
            setSyncing(false);
        }
    };

    const formatAmount = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(amount || 0);
    };

    const formatDate = (dateStr: string) => {
        if (!dateStr) return '-';
        return new Date(dateStr).toLocaleDateString('en-IN', {
            day: 'numeric',
            month: 'short',
            year: 'numeric'
        });
    };

    if (authLoading || loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user || !budget) return null;

    const config = statusConfig[budget.status] || statusConfig.Draft;
    const StatusIcon = config.icon;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Link href="/budgets">
                            <Button variant="ghost" size="sm" className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                                <ArrowLeft className="w-4 h-4 mr-1.5" />Back
                            </Button>
                        </Link>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{budget.name}</h1>
                        <Badge className={cn("gap-1", config.bg, config.color)}>
                            <StatusIcon size={12} />{budget.status}
                        </Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        {budget.status === 'Draft' && (
                            <>
                                <Button size="sm" onClick={handleActivate} disabled={activating} className="bg-green-600 hover:bg-green-700">
                                    {activating ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Play className="w-4 h-4 mr-1.5" />}
                                    Activate
                                </Button>
                                <Button size="sm" variant="destructive" onClick={handleDelete}>
                                    <Trash2 className="w-4 h-4 mr-1.5" />Delete
                                </Button>
                            </>
                        )}
                        <Link href={`/budgets/${budgetId}/vs-actual`}>
                            <Button size="sm" variant="outline" className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]' : ''}>
                                <BarChart3 className="w-4 h-4 mr-1.5" />Budget vs Actual
                            </Button>
                        </Link>
                        {budget.status === 'Active' && (
                            <Button size="sm" variant="outline" onClick={handleSync} disabled={syncing} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]' : ''}>
                                <RefreshCcw className={`w-4 h-4 mr-1.5 ${syncing ? 'animate-spin' : ''}`} />{syncing ? 'Syncing...' : 'Sync Actuals'}
                            </Button>
                        )}
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-6">
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                                className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                                <div className="flex items-center gap-3">
                                    <div className={cn("p-3 rounded-lg", isDark ? "bg-blue-900/30" : "bg-blue-100")}>
                                        <Wallet className="text-blue-500" size={20} />
                                    </div>
                                    <div>
                                        <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>Total Budgeted</p>
                                        <p className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                            {formatAmount(budget.totalBudgeted)}
                                        </p>
                                    </div>
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                                className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                                <div className="flex items-center gap-3">
                                    <div className={cn("p-3 rounded-lg", isDark ? "bg-green-900/30" : "bg-green-100")}>
                                        <TrendingUp className="text-green-500" size={20} />
                                    </div>
                                    <div>
                                        <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>Actual Spent</p>
                                        <p className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                            {formatAmount(budget.totalActual || 0)}
                                        </p>
                                    </div>
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                                className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                                <div className="flex items-center gap-3">
                                    <div className={cn("p-3 rounded-lg", isDark ? "bg-violet-900/30" : "bg-violet-100")}>
                                        <TrendingDown className="text-violet-500" size={20} />
                                    </div>
                                    <div>
                                        <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>Remaining</p>
                                        <p className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                            {formatAmount((budget.totalBudgeted || 0) - (budget.totalActual || 0))}
                                        </p>
                                    </div>
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                                className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                                <div className="flex items-center gap-3">
                                    <div className={cn("p-3 rounded-lg", isDark ? "bg-amber-900/30" : "bg-amber-100")}>
                                        <FileText className="text-amber-500" size={20} />
                                    </div>
                                    <div>
                                        <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>Categories</p>
                                        <p className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                            {budget.items?.length || 0}
                                        </p>
                                    </div>
                                </div>
                            </motion.div>
                        </div>

                        {/* Budget Details */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                            className={cn("p-6 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <h2 className={cn("text-lg font-semibold mb-4", isDark ? "text-white" : "text-gray-900")}>Budget Details</h2>
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                <div>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Fiscal Year</p>
                                    <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>FY {budget.fiscalYear}</p>
                                </div>
                                <div>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Type</p>
                                    <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{budget.type}</p>
                                </div>
                                <div>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Start Date</p>
                                    <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{formatDate(budget.startDate)}</p>
                                </div>
                                <div>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>End Date</p>
                                    <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{formatDate(budget.endDate)}</p>
                                </div>
                            </div>
                            {budget.description && (
                                <div className="mt-4 pt-4 border-t" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Description</p>
                                    <p className={cn("mt-1", isDark ? "text-gray-300" : "text-gray-700")}>{budget.description}</p>
                                </div>
                            )}
                        </motion.div>

                        {/* Budget Items Table */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                            className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="p-5 border-b" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                <h2 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>Budget Categories</h2>
                            </div>
                            <table className="w-full">
                                <thead className={cn("text-xs uppercase", isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-50 text-gray-600")}>
                                    <tr>
                                        <th className="px-4 py-3 text-left">Category</th>
                                        <th className="px-4 py-3 text-left">Type</th>
                                        <th className="px-4 py-3 text-right">Budgeted</th>
                                        <th className="px-4 py-3 text-right">Actual</th>
                                        <th className="px-4 py-3 text-right">Variance</th>
                                        <th className="px-4 py-3 text-left">Notes</th>
                                    </tr>
                                </thead>
                                <tbody className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-200")}>
                                    {budget.items?.map((item: any) => {
                                        const variance = (item.budgetedAmount || 0) - (item.actualAmount || 0);
                                        return (
                                            <tr key={item.id} className={cn("transition-colors", isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50")}>
                                                <td className={cn("px-4 py-3 font-medium", isDark ? "text-white" : "text-gray-900")}>{item.categoryName}</td>
                                                <td className="px-4 py-3">
                                                    <Badge variant="outline" className={isDark ? 'border-[#2d3136]' : ''}>{item.categoryType}</Badge>
                                                </td>
                                                <td className={cn("px-4 py-3 text-right font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                    {formatAmount(item.budgetedAmount)}
                                                </td>
                                                <td className={cn("px-4 py-3 text-right", isDark ? "text-gray-300" : "text-gray-600")}>
                                                    {formatAmount(item.actualAmount || 0)}
                                                </td>
                                                <td className={cn("px-4 py-3 text-right font-medium", variance >= 0 ? "text-green-500" : "text-red-500")}>
                                                    {formatAmount(variance)}
                                                </td>
                                                <td className={cn("px-4 py-3 text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                                    {item.notes || '-'}
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        </motion.div>
                    </div>
                </main>
            </div>
        </div>
    );
}
