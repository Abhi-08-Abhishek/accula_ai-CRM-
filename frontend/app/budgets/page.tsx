'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { budgetApi } from '@/lib/api-client';
import Link from 'next/link';
import {
    Plus, Search, RefreshCcw, Loader2, MoreVertical,
    Wallet, TrendingUp, AlertTriangle, CheckCircle,
    FileText, Play, BarChart3, AlertCircle
} from 'lucide-react';
import { motion } from 'framer-motion';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const statusConfig: Record<string, { color: string; bg: string; icon: any }> = {
    Draft: { color: 'text-gray-600', bg: 'bg-gray-100', icon: FileText },
    Active: { color: 'text-green-600', bg: 'bg-green-100', icon: CheckCircle },
    Completed: { color: 'text-blue-600', bg: 'bg-blue-100', icon: CheckCircle },
    Cancelled: { color: 'text-red-600', bg: 'bg-red-100', icon: AlertCircle },
};

const statusTabs = [
    { value: 'all', label: 'All Budgets' },
    { value: 'Draft', label: 'Draft' },
    { value: 'Active', label: 'Active' },
    { value: 'Completed', label: 'Completed' },
];

export default function BudgetsPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();

    const [budgets, setBudgets] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [alerts, setAlerts] = useState<any[]>([]);

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany) {
            fetchBudgets();
            fetchAlerts();
        }
    }, [statusFilter, user, activeCompany]);

    const fetchBudgets = async () => {
        try {
            setLoading(true);
            const params: any = {};
            if (statusFilter !== 'all') params.status = statusFilter;
            const res = await budgetApi.getAll(params);
            setBudgets(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch budgets:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchAlerts = async () => {
        try {
            const res = await budgetApi.getAlerts();
            setAlerts(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch alerts:', err);
        }
    };

    const handleActivate = async (id: string) => {
        try {
            await budgetApi.activate(id);
            fetchBudgets();
        } catch (err) {
            console.error('Failed to activate budget:', err);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this budget?')) return;
        try {
            await budgetApi.delete(id);
            fetchBudgets();
        } catch (err) {
            console.error('Failed to delete budget:', err);
        }
    };

    const filteredBudgets = budgets.filter(budget =>
        budget.name?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const formatAmount = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(amount || 0);
    };

    if (authLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Budgets</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={() => { fetchBudgets(); fetchAlerts(); }} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
                            <RefreshCcw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />Refresh
                        </Button>
                        <Link href="/budgets/new">
                            <Button size="sm" className="h-8"><Plus className="w-4 h-4 mr-1.5" />New Budget</Button>
                        </Link>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {/* Alerts Banner */}
                    {alerts.length > 0 && (
                        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                            className={cn("p-4 rounded-xl border mb-6", isDark ? "bg-amber-900/20 border-amber-700" : "bg-amber-50 border-amber-200")}>
                            <div className="flex items-start gap-3">
                                <AlertTriangle className="text-amber-500 mt-0.5" size={20} />
                                <div>
                                    <p className={cn("font-medium", isDark ? "text-amber-300" : "text-amber-800")}>
                                        {alerts.length} Budget Alert{alerts.length > 1 ? 's' : ''}
                                    </p>
                                    <p className={cn("text-sm mt-1", isDark ? "text-amber-400" : "text-amber-700")}>
                                        Some expense categories have exceeded their budget thresholds
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {/* Stats */}
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                            className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="flex items-center gap-3">
                                <div className={cn("p-3 rounded-lg", isDark ? "bg-blue-900/30" : "bg-blue-100")}>
                                    <Wallet className="text-blue-500" size={20} />
                                </div>
                                <div>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>Active Budgets</p>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                        {budgets.filter(b => b.status === 'Active').length}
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
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>Total Budgeted</p>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                        {formatAmount(budgets.reduce((sum, b) => sum + (b.totalBudgeted || 0), 0))}
                                    </p>
                                </div>
                            </div>
                        </motion.div>

                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                            className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="flex items-center gap-3">
                                <div className={cn("p-3 rounded-lg", isDark ? "bg-amber-900/30" : "bg-amber-100")}>
                                    <AlertTriangle className="text-amber-500" size={20} />
                                </div>
                                <div>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-600")}>Over Budget</p>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                        {alerts.filter(a => a.status === 'Critical').length}
                                    </p>
                                </div>
                            </div>
                        </motion.div>
                    </div>

                    {/* Filters */}
                    <div className={cn("p-4 rounded-xl border mb-6", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                        <div className="flex flex-wrap items-center gap-4">
                            <div className={cn("flex gap-1 p-1 rounded-lg", isDark ? "bg-[#1a1d21]" : "bg-gray-100")}>
                                {statusTabs.map(tab => (
                                    <button key={tab.value} onClick={() => setStatusFilter(tab.value)}
                                        className={cn("px-3 py-1.5 text-sm rounded-md transition-all",
                                            statusFilter === tab.value
                                                ? isDark ? "bg-[#2d3136] shadow text-blue-400" : "bg-white shadow text-blue-600"
                                                : isDark ? "text-gray-400" : "text-gray-600"
                                        )}>
                                        {tab.label}
                                    </button>
                                ))}
                            </div>
                            <div className="relative flex-1 min-w-[200px]">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input type="text" placeholder="Search budgets..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)}
                                    className={cn("w-full pl-9 pr-4 py-2 rounded-lg border text-sm",
                                        isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300 text-gray-900"
                                    )} />
                            </div>
                        </div>
                    </div>

                    {/* Table */}
                    <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                        {loading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                            </div>
                        ) : filteredBudgets.length === 0 ? (
                            <div className="text-center py-20">
                                <Wallet size={48} className="mx-auto text-gray-400 mb-4" />
                                <p className={cn("text-lg font-medium", isDark ? "text-gray-300" : "text-gray-700")}>No budgets found</p>
                                <Link href="/budgets/new"><Button className="mt-4"><Plus className="w-4 h-4 mr-1.5" />Create Budget</Button></Link>
                            </div>
                        ) : (
                            <table className="w-full">
                                <thead className={cn("text-xs uppercase", isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-50 text-gray-600")}>
                                    <tr>
                                        <th className="px-4 py-3 text-left">Budget Name</th>
                                        <th className="px-4 py-3 text-left">Fiscal Year</th>
                                        <th className="px-4 py-3 text-left">Status</th>
                                        <th className="px-4 py-3 text-right">Budgeted</th>
                                        <th className="px-4 py-3 text-right">Actual</th>
                                        <th className="px-4 py-3 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-200")}>
                                    {filteredBudgets.map((budget) => {
                                        const config = statusConfig[budget.status] || statusConfig.Draft;
                                        const Icon = config.icon;
                                        const variance = (budget.totalBudgeted || 0) - (budget.totalActual || 0);
                                        return (
                                            <tr key={budget.id} className={cn("transition-colors", isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50")}>
                                                <td className="px-4 py-3">
                                                    <Link href={`/budgets/${budget.id}`} className="text-blue-500 hover:underline font-medium">{budget.name}</Link>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className={isDark ? "text-gray-300" : "text-gray-600"}>FY {budget.fiscalYear}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={cn("inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium", config.bg, config.color)}>
                                                        <Icon size={12} />{budget.status}
                                                    </span>
                                                </td>
                                                <td className={cn("px-4 py-3 text-right font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                    {formatAmount(budget.totalBudgeted)}
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <p className={cn("font-medium", variance >= 0 ? "text-green-500" : "text-red-500")}>
                                                        {formatAmount(budget.totalActual || 0)}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <button className={cn("p-1.5 rounded-lg", isDark ? "hover:bg-[#3d4148]" : "hover:bg-gray-100")}>
                                                                <MoreVertical size={16} />
                                                            </button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem asChild>
                                                                <Link href={`/budgets/${budget.id}`}><FileText size={14} className="mr-2" />View Details</Link>
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem asChild>
                                                                <Link href={`/budgets/${budget.id}/vs-actual`}><BarChart3 size={14} className="mr-2" />Budget vs Actual</Link>
                                                            </DropdownMenuItem>
                                                            {budget.status === 'Draft' && (
                                                                <>
                                                                    <DropdownMenuItem onClick={() => handleActivate(budget.id)}><Play size={14} className="mr-2" />Activate</DropdownMenuItem>
                                                                    <DropdownMenuItem onClick={() => handleDelete(budget.id)} className="text-red-500"><AlertCircle size={14} className="mr-2" />Delete</DropdownMenuItem>
                                                                </>
                                                            )}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
