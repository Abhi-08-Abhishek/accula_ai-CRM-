// app/daily-digest/page.tsx
'use client';

import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { usePermissions } from '@/hooks/usePermissions';
import { useRouter } from 'next/navigation';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchTodayDigest, fetchDigestHistory, sendBulkReminders } from '@/store/slices/digestSlice';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    TrendingUp,
    TrendingDown,
    AlertCircle,
    FileText,
    DollarSign,
    Clock,
    CheckCircle2,
    Calendar,
    RefreshCw,
    Sparkles,
    ChevronDown,
    ChevronUp,
    Send,
    ArrowRight,
    ChevronRight,
    Zap,
    Package,
    Users,
    Building2,
    Receipt,
    Mail
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

// Get time-based greeting
const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
};

// Format time ago
const formatTimeAgo = (date: string) => {
    const now = new Date();
    const past = new Date(date);
    const diffMs = now.getTime() - past.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);

    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    return past.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
};

export default function DailyDigestPage() {
    const { user, employee, activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { can } = usePermissions();
    const router = useRouter();
    const { toast } = useToast();
    const dispatch = useAppDispatch();
    const { todayDigest, history, loading, error } = useAppSelector((state) => state.digest);

    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [expandedSections, setExpandedSections] = useState({
        workItems: true,
        recommendations: true,
        history: false
    });

    // Permission check for employees
    useEffect(() => {
        if (employee && !can('digest', 'view')) {
            toast({ title: 'Access Denied', description: 'You do not have permission to view daily digest.', variant: 'destructive' });
            router.push('/employee/dashboard');
        }
    }, [employee, can, router, toast]);

    useEffect(() => {
        if (activeCompany?.id && (user?.id || employee)) {
            const userId = user?.id || employee?.id || '';
            dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId }));
            dispatch(fetchDigestHistory({ companyId: activeCompany.id, userId, days: 7 }));
        }
    }, [activeCompany, user, employee, dispatch]);

    // Calculate trends
    const trends = useMemo(() => {
        if (!todayDigest || !history || history.length < 2) return null;
        const yesterday = history[1];
        if (!yesterday) return null;

        return {
            pendingChange: todayDigest.pendingInvoices - yesterday.pendingInvoices,
            overdueChange: todayDigest.overdueInvoices - yesterday.overdueInvoices,
            revenueChange: ((todayDigest.todayRevenue - yesterday.todayRevenue) / (yesterday.todayRevenue || 1)) * 100,
        };
    }, [todayDigest, history]);

    // Extract metrics from summary
    const metrics = (todayDigest?.summary as any)?.metrics || {};
    const summary = todayDigest?.summary as any;

    const toggleSection = (section: keyof typeof expandedSections) => {
        setExpandedSections(prev => ({ ...prev, [section]: !prev[section] }));
    };

    const getPriorityConfig = (priority: string) => {
        const configs: Record<string, { bg: string; text: string; border: string }> = {
            'Urgent': { bg: 'bg-red-100 dark:bg-red-500/20', text: 'text-red-700 dark:text-red-400', border: 'border-red-200 dark:border-red-500/30' },
            'High': { bg: 'bg-orange-100 dark:bg-orange-500/20', text: 'text-orange-700 dark:text-orange-400', border: 'border-orange-200 dark:border-orange-500/30' },
            'Medium': { bg: 'bg-yellow-100 dark:bg-yellow-500/20', text: 'text-yellow-700 dark:text-yellow-400', border: 'border-yellow-200 dark:border-yellow-500/30' },
            'Low': { bg: 'bg-green-100 dark:bg-green-500/20', text: 'text-green-700 dark:text-green-400', border: 'border-green-200 dark:border-green-500/30' },
            'Normal': { bg: 'bg-blue-100 dark:bg-blue-500/20', text: 'text-blue-700 dark:text-blue-400', border: 'border-blue-200 dark:border-blue-500/30' },
        };
        return configs[priority] || configs['Medium'];
    };

    const handleRecommendationAction = async (action: string) => {
        if (!activeCompany?.id) return;
        setActionLoading(action);
        try {
            if (action === 'send_reminders') {
                const result = await dispatch(sendBulkReminders(activeCompany.id)).unwrap();
                toast({ title: "Success", description: `✅ Sent ${result.sent || result.success || 0} reminders!` });
                dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId: user?.id || '' }));
            } else if (action === 'follow_up') {
                toast({ title: "Info", description: "Navigating to pending invoices..." });
                router.push('/invoices?status=Unpaid');
            } else if (action === 'view_bills') {
                router.push('/bills');
            } else if (action === 'view_inventory') {
                router.push('/products');
            }
        } catch (err: any) {
            toast({ title: "Error", description: err || 'Failed to execute action', variant: 'destructive' });
        } finally {
            setActionLoading(null);
        }
    };

    const handleRefresh = () => {
        if (activeCompany?.id && user?.id) {
            dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId: user.id }));
        }
    };

    const userName = user?.name || employee?.name || 'there';
    const greeting = getGreeting();

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={cn(
                    "h-14 px-6 flex items-center justify-between border-b",
                    isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                )}>
                    <div className="flex items-center gap-4">
                        <div className={cn(
                            "w-10 h-10 rounded-xl flex items-center justify-center",
                            isDark ? 'bg-gradient-to-br from-blue-600/20 to-purple-600/20' : 'bg-gradient-to-br from-blue-100 to-purple-100'
                        )}>
                            <Sparkles className="w-5 h-5 text-blue-600" />
                        </div>
                        <div>
                            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                {greeting}, {userName.split(' ')[0]}
                            </h1>
                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            onClick={handleRefresh}
                            disabled={loading}
                            variant="ghost"
                            size="icon"
                            className={isDark ? 'hover:bg-[#2d3136]' : ''}
                        >
                            <RefreshCw className={cn("h-4 w-4", loading && 'animate-spin', isDark ? 'text-gray-400' : 'text-gray-500')} />
                        </Button>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-6">
                        {/* Loading State */}
                        {loading && !todayDigest && (
                            <div className="text-center py-16">
                                <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                                <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading your digest...</p>
                            </div>
                        )}

                        {/* Error State */}
                        {error && (
                            <div className={cn(
                                "rounded-lg p-4 flex items-center gap-3",
                                isDark ? 'bg-red-900/20 border border-red-800' : 'bg-red-50 border border-red-200'
                            )}>
                                <AlertCircle className="w-5 h-5 text-red-500" />
                                <p className={isDark ? 'text-red-400' : 'text-red-800'}>{error}</p>
                            </div>
                        )}

                        {/* Main Content */}
                        {todayDigest && (
                            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-6">

                                {/* Primary Stats Grid */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    {/* Pending Invoices */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.1 }}
                                        className={cn(
                                            "rounded-xl p-5 border cursor-pointer transition-all hover:shadow-md",
                                            isDark ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]' : 'bg-white border-gray-200 hover:border-gray-300'
                                        )}
                                        onClick={() => router.push('/invoices?status=Unpaid')}
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <div className={cn(
                                                "w-10 h-10 rounded-xl flex items-center justify-center",
                                                isDark ? 'bg-blue-600/20' : 'bg-blue-100'
                                            )}>
                                                <FileText className="w-5 h-5 text-blue-600" />
                                            </div>
                                            {trends && trends.pendingChange !== 0 && (
                                                <div className={cn(
                                                    "flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium",
                                                    trends.pendingChange > 0
                                                        ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400'
                                                        : 'bg-green-100 text-green-700 dark:bg-green-500/20 dark:text-green-400'
                                                )}>
                                                    {trends.pendingChange > 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                                                    {Math.abs(trends.pendingChange)}
                                                </div>
                                            )}
                                        </div>
                                        <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Pending Invoices</p>
                                        <p className={`text-2xl font-bold mt-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>{todayDigest.pendingInvoices}</p>
                                    </motion.div>

                                    {/* Overdue */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.15 }}
                                        className={cn(
                                            "rounded-xl p-5 border cursor-pointer transition-all hover:shadow-md",
                                            isDark ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]' : 'bg-white border-gray-200 hover:border-gray-300'
                                        )}
                                        onClick={() => router.push('/invoices?status=Overdue')}
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <div className={cn(
                                                "w-10 h-10 rounded-xl flex items-center justify-center",
                                                isDark ? 'bg-red-600/20' : 'bg-red-100'
                                            )}>
                                                <AlertCircle className="w-5 h-5 text-red-600" />
                                            </div>
                                        </div>
                                        <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Overdue</p>
                                        <p className="text-2xl font-bold mt-1 text-red-500">{todayDigest.overdueInvoices}</p>
                                    </motion.div>

                                    {/* Total Receivables */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.2 }}
                                        className={cn(
                                            "rounded-xl p-5 border cursor-pointer transition-all hover:shadow-md",
                                            isDark ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]' : 'bg-white border-gray-200 hover:border-gray-300'
                                        )}
                                        onClick={() => router.push('/invoices')}
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <div className={cn(
                                                "w-10 h-10 rounded-xl flex items-center justify-center",
                                                isDark ? 'bg-emerald-600/20' : 'bg-green-100'
                                            )}>
                                                <DollarSign className="w-5 h-5 text-emerald-600" />
                                            </div>
                                        </div>
                                        <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Receivables</p>
                                        <p className="text-2xl font-bold mt-1 text-emerald-500">
                                            ₹{((metrics.totalReceivables || todayDigest.pendingPayments || 0) / 1000).toFixed(1)}k
                                        </p>
                                    </motion.div>

                                    {/* Total Payables */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.25 }}
                                        className={cn(
                                            "rounded-xl p-5 border cursor-pointer transition-all hover:shadow-md",
                                            isDark ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]' : 'bg-white border-gray-200 hover:border-gray-300'
                                        )}
                                        onClick={() => router.push('/bills')}
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <div className={cn(
                                                "w-10 h-10 rounded-xl flex items-center justify-center",
                                                isDark ? 'bg-orange-600/20' : 'bg-orange-100'
                                            )}>
                                                <Receipt className="w-5 h-5 text-orange-600" />
                                            </div>
                                        </div>
                                        <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Payables</p>
                                        <p className="text-2xl font-bold mt-1 text-orange-500">
                                            ₹{((metrics.totalPayables || 0) / 1000).toFixed(1)}k
                                        </p>
                                    </motion.div>
                                </div>

                                {/* Secondary Stats Row */}
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    {/* Today's Revenue */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.3 }}
                                        className={cn(
                                            "rounded-xl p-4 border",
                                            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "w-8 h-8 rounded-lg flex items-center justify-center",
                                                isDark ? 'bg-green-600/20' : 'bg-green-100'
                                            )}>
                                                <TrendingUp className="w-4 h-4 text-green-600" />
                                            </div>
                                            <div>
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Today's Revenue</p>
                                                <p className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                    ₹{((todayDigest.todayRevenue || 0) / 1000).toFixed(1)}k
                                                </p>
                                            </div>
                                        </div>
                                    </motion.div>

                                    {/* Low Stock */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.35 }}
                                        className={cn(
                                            "rounded-xl p-4 border cursor-pointer transition-all hover:shadow-md",
                                            isDark ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]' : 'bg-white border-gray-200 hover:border-gray-300'
                                        )}
                                        onClick={() => router.push('/products')}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "w-8 h-8 rounded-lg flex items-center justify-center",
                                                (metrics.lowStockCount || 0) > 0
                                                    ? isDark ? 'bg-amber-600/20' : 'bg-amber-100'
                                                    : isDark ? 'bg-green-600/20' : 'bg-green-100'
                                            )}>
                                                <Package className={cn("w-4 h-4", (metrics.lowStockCount || 0) > 0 ? 'text-amber-600' : 'text-green-600')} />
                                            </div>
                                            <div>
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Low Stock</p>
                                                <p className={cn("font-semibold", (metrics.lowStockCount || 0) > 0 ? 'text-amber-500' : isDark ? 'text-white' : 'text-gray-900')}>
                                                    {metrics.lowStockCount || 0} items
                                                </p>
                                            </div>
                                        </div>
                                    </motion.div>

                                    {/* Customers */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.4 }}
                                        className={cn(
                                            "rounded-xl p-4 border cursor-pointer transition-all hover:shadow-md",
                                            isDark ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]' : 'bg-white border-gray-200 hover:border-gray-300'
                                        )}
                                        onClick={() => router.push('/customers')}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "w-8 h-8 rounded-lg flex items-center justify-center",
                                                isDark ? 'bg-blue-600/20' : 'bg-blue-100'
                                            )}>
                                                <Users className="w-4 h-4 text-blue-600" />
                                            </div>
                                            <div>
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    Customers {(metrics.newCustomersToday || 0) > 0 && <span className="text-green-500">(+{metrics.newCustomersToday})</span>}
                                                </p>
                                                <p className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{metrics.totalCustomers || 0}</p>
                                            </div>
                                        </div>
                                    </motion.div>

                                    {/* Vendors */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.45 }}
                                        className={cn(
                                            "rounded-xl p-4 border cursor-pointer transition-all hover:shadow-md",
                                            isDark ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]' : 'bg-white border-gray-200 hover:border-gray-300'
                                        )}
                                        onClick={() => router.push('/vendors')}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "w-8 h-8 rounded-lg flex items-center justify-center",
                                                isDark ? 'bg-purple-600/20' : 'bg-purple-100'
                                            )}>
                                                <Building2 className="w-4 h-4 text-purple-600" />
                                            </div>
                                            <div>
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Vendors</p>
                                                <p className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{metrics.totalVendors || 0}</p>
                                            </div>
                                        </div>
                                    </motion.div>
                                </div>

                                {/* Zoho-Style Quick Actions Bar */}
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.3 }}
                                    className={cn(
                                        "rounded-xl p-4 border",
                                        isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                    )}
                                >
                                    <div className="flex items-center justify-between mb-3">
                                        <h3 className={cn("text-sm font-semibold", isDark ? 'text-gray-300' : 'text-gray-700')}>
                                            Quick Actions
                                        </h3>
                                        {todayDigest.overdueInvoices > 0 && (
                                            <span className="px-2 py-1 text-xs font-medium rounded-full bg-red-500/20 text-red-400">
                                                {todayDigest.overdueInvoices} overdue
                                            </span>
                                        )}
                                    </div>
                                    <div className="grid grid-cols-4 gap-3">
                                        <Button
                                            onClick={() => router.push('/invoices/new')}
                                            variant="outline"
                                            className={cn(
                                                "h-auto py-3 flex flex-col items-center gap-1.5",
                                                isDark ? 'border-[#3d4148] hover:bg-[#2d3136] text-gray-300' : ''
                                            )}
                                        >
                                            <FileText className="w-5 h-5 text-blue-500" />
                                            <span className="text-xs">Create Invoice</span>
                                        </Button>
                                        <Button
                                            onClick={() => router.push('/payments/new')}
                                            variant="outline"
                                            className={cn(
                                                "h-auto py-3 flex flex-col items-center gap-1.5",
                                                isDark ? 'border-[#3d4148] hover:bg-[#2d3136] text-gray-300' : ''
                                            )}
                                        >
                                            <DollarSign className="w-5 h-5 text-emerald-500" />
                                            <span className="text-xs">Record Payment</span>
                                        </Button>
                                        <Button
                                            onClick={() => router.push('/invoices?status=overdue')}
                                            variant="outline"
                                            className={cn(
                                                "h-auto py-3 flex flex-col items-center gap-1.5 relative",
                                                isDark ? 'border-[#3d4148] hover:bg-[#2d3136] text-gray-300' : ''
                                            )}
                                        >
                                            <AlertCircle className="w-5 h-5 text-amber-500" />
                                            <span className="text-xs">View Overdue</span>
                                            {todayDigest.overdueInvoices > 0 && (
                                                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center">
                                                    {todayDigest.overdueInvoices}
                                                </span>
                                            )}
                                        </Button>
                                        <Button
                                            onClick={() => handleRecommendationAction('send_reminders')}
                                            disabled={actionLoading === 'send_reminders' || todayDigest.overdueInvoices === 0}
                                            className={cn(
                                                "h-auto py-3 flex flex-col items-center gap-1.5",
                                                todayDigest.overdueInvoices > 0
                                                    ? 'bg-blue-600 hover:bg-blue-700 text-white'
                                                    : isDark ? 'border-[#3d4148] bg-transparent text-gray-500' : 'bg-gray-100 text-gray-400'
                                            )}
                                            variant={todayDigest.overdueInvoices > 0 ? "default" : "outline"}
                                        >
                                            {actionLoading === 'send_reminders' ? (
                                                <RefreshCw className="w-5 h-5 animate-spin" />
                                            ) : (
                                                <Send className="w-5 h-5" />
                                            )}
                                            <span className="text-xs">Send Reminders</span>
                                        </Button>
                                    </div>
                                </motion.div>

                                {/* AI Insights Panel - Clean Dashboard Style */}
                                {todayDigest.summary && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.35 }}
                                        className={cn(
                                            "rounded-xl p-5 border",
                                            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                        )}
                                    >
                                        {/* Header */}
                                        <div className="flex items-center justify-between mb-4">
                                            <div className="flex items-center gap-3">
                                                <div className={cn(
                                                    "w-9 h-9 rounded-lg flex items-center justify-center",
                                                    isDark ? 'bg-blue-600/20' : 'bg-blue-100'
                                                )}>
                                                    <Sparkles className="w-5 h-5 text-blue-500" />
                                                </div>
                                                <div>
                                                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        AI Insights
                                                    </h3>
                                                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                        Powered by Gemini AI
                                                    </p>
                                                </div>
                                            </div>
                                            {/* Status Badge */}
                                            {summary.aiInsights?.mood && (
                                                <span className={cn(
                                                    "px-3 py-1 rounded-full text-xs font-medium",
                                                    summary.aiInsights.mood === 'excellent' && (isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700'),
                                                    summary.aiInsights.mood === 'good' && (isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700'),
                                                    summary.aiInsights.mood === 'attention_needed' && (isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700'),
                                                    summary.aiInsights.mood === 'urgent' && (isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700')
                                                )}>
                                                    {summary.aiInsights.mood === 'excellent' && '🎉 Excellent'}
                                                    {summary.aiInsights.mood === 'good' && '✅ Good'}
                                                    {summary.aiInsights.mood === 'attention_needed' && '⚠️ Needs Attention'}
                                                    {summary.aiInsights.mood === 'urgent' && '🔴 Urgent'}
                                                </span>
                                            )}
                                        </div>

                                        {/* Greeting & Summary */}
                                        {summary.aiInsights?.greeting && (
                                            <h4 className={`text-lg font-semibold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                {summary.aiInsights.greeting}
                                            </h4>
                                        )}
                                        <p className={`text-sm leading-relaxed mb-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                            {summary.aiInsights?.summary || summary.message}
                                        </p>

                                        {/* Insights */}
                                        {summary.aiInsights?.predictions && summary.aiInsights.predictions.length > 0 && (
                                            <div className={cn(
                                                "p-3 rounded-lg mb-4",
                                                isDark ? 'bg-amber-500/10' : 'bg-amber-50'
                                            )}>
                                                <p className={`text-xs font-medium mb-1 ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>
                                                    💡 Insight
                                                </p>
                                                {summary.aiInsights.predictions.map((prediction: string, i: number) => (
                                                    <p key={i} className={`text-sm ${isDark ? 'text-amber-200/80' : 'text-amber-800'}`}>
                                                        {prediction}
                                                    </p>
                                                ))}
                                            </div>
                                        )}

                                        {/* Priority Action */}
                                        {summary.aiInsights?.priorityAction && (
                                            <div className={cn(
                                                "flex items-center justify-between p-3 rounded-lg",
                                                isDark ? 'bg-blue-500/10' : 'bg-blue-50'
                                            )}>
                                                <div className="flex items-center gap-3">
                                                    <Zap className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                                    <span className={`text-sm font-medium ${isDark ? 'text-blue-300' : 'text-blue-700'}`}>
                                                        {summary.aiInsights.priorityAction}
                                                    </span>
                                                </div>
                                                <Button
                                                    size="sm"
                                                    onClick={() => {
                                                        if (summary.aiInsights.priorityAction?.includes('reminder')) {
                                                            handleRecommendationAction('send_reminders');
                                                        } else if (summary.aiInsights.priorityAction?.includes('inventory') || summary.aiInsights.priorityAction?.includes('stock')) {
                                                            router.push('/products');
                                                        } else {
                                                            router.push('/invoices');
                                                        }
                                                    }}
                                                    className="bg-blue-600 hover:bg-blue-700 text-white text-xs"
                                                >
                                                    Take Action
                                                </Button>
                                            </div>
                                        )}
                                    </motion.div>
                                )}

                                {/* Work Items - Dashboard Style */}
                                {todayDigest.workItems && todayDigest.workItems.length > 0 && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.4 }}
                                        className={cn(
                                            "rounded-xl border",
                                            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                        )}
                                    >
                                        <div className="flex items-center justify-between p-5 border-b border-inherit">
                                            <div className="flex items-center gap-3">
                                                <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Work Items</h3>
                                                <span className={cn(
                                                    "px-2 py-0.5 rounded-full text-xs font-medium",
                                                    isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700'
                                                )}>
                                                    {todayDigest.workItems.length}
                                                </span>
                                            </div>
                                            <button
                                                onClick={() => toggleSection('workItems')}
                                                className={cn(
                                                    "p-1 rounded transition-colors",
                                                    isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-100'
                                                )}
                                            >
                                                {expandedSections.workItems ? (
                                                    <ChevronUp className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                ) : (
                                                    <ChevronDown className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                )}
                                            </button>
                                        </div>
                                        <AnimatePresence>
                                            {expandedSections.workItems && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: 'auto', opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="overflow-hidden"
                                                >
                                                    <div className="p-3 space-y-2">
                                                        {todayDigest.workItems.map((item: any, index: number) => {
                                                            const isUrgent = item.priority === 'Urgent';
                                                            const isHigh = item.priority === 'High';
                                                            return (
                                                                <div
                                                                    key={item.id}
                                                                    className={cn(
                                                                        "flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors",
                                                                        isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-50'
                                                                    )}
                                                                    onClick={() => router.push(`/invoices/${item.invoiceId || ''}`)}
                                                                >
                                                                    <div className="flex items-center gap-3 flex-1 min-w-0">
                                                                        <span className={cn(
                                                                            "px-2 py-1 rounded text-xs font-medium",
                                                                            isUrgent && (isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700'),
                                                                            isHigh && !isUrgent && (isDark ? 'bg-orange-500/20 text-orange-400' : 'bg-orange-100 text-orange-700'),
                                                                            !isUrgent && !isHigh && (isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700')
                                                                        )}>
                                                                            {item.priority}
                                                                        </span>
                                                                        <div className="flex-1 min-w-0">
                                                                            <p className={`text-sm font-medium truncate ${isDark ? 'text-white' : 'text-gray-900'}`}>{item.title}</p>
                                                                            <p className={`text-xs truncate ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{item.description}</p>
                                                                        </div>
                                                                    </div>
                                                                    <div className="text-right ml-3">
                                                                        <p className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                                            ₹{item.amount?.toLocaleString('en-IN') || 0}
                                                                        </p>
                                                                        {item.dueDate && (
                                                                            <p className={`text-xs ${isUrgent ? 'text-red-400' : isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                                Due: {new Date(item.dueDate).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                                                            </p>
                                                                        )}
                                                                    </div>
                                                                    <ChevronRight className={`w-4 h-4 ml-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </motion.div>
                                )}

                                {/* AI Recommendations - Dashboard Style */}
                                {todayDigest.recommendations && todayDigest.recommendations.length > 0 && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.45 }}
                                        className={cn(
                                            "rounded-xl border",
                                            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                        )}
                                    >
                                        <div className="flex items-center justify-between p-5 border-b border-inherit">
                                            <div className="flex items-center gap-3">
                                                <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>AI Recommendations</h3>
                                                <span className={cn(
                                                    "px-2 py-0.5 rounded-full text-xs font-medium",
                                                    isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700'
                                                )}>
                                                    {todayDigest.recommendations.length}
                                                </span>
                                            </div>
                                            <button
                                                onClick={() => toggleSection('recommendations')}
                                                className={cn(
                                                    "p-1 rounded transition-colors",
                                                    isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-100'
                                                )}
                                            >
                                                {expandedSections.recommendations ? (
                                                    <ChevronUp className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                ) : (
                                                    <ChevronDown className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                )}
                                            </button>
                                        </div>
                                        <AnimatePresence>
                                            {expandedSections.recommendations && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: 'auto', opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="overflow-hidden"
                                                >
                                                    <div className="p-3 space-y-2">
                                                        {todayDigest.recommendations.map((rec: any, index: number) => {
                                                            const isUrgent = rec.type === 'urgent';
                                                            const isWarning = rec.type === 'warning';
                                                            return (
                                                                <div
                                                                    key={index}
                                                                    className={cn(
                                                                        "flex items-start justify-between gap-3 p-3 rounded-lg",
                                                                        isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-50'
                                                                    )}
                                                                >
                                                                    <div className="flex-1 min-w-0">
                                                                        <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{rec.message}</p>
                                                                        {rec.type && (
                                                                            <span className={cn(
                                                                                "inline-block mt-2 px-2 py-0.5 rounded text-xs font-medium",
                                                                                isUrgent && (isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700'),
                                                                                isWarning && (isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700'),
                                                                                !isUrgent && !isWarning && (isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700')
                                                                            )}>
                                                                                {rec.type}
                                                                            </span>
                                                                        )}
                                                                    </div>
                                                                    {rec.action && (
                                                                        <Button
                                                                            onClick={() => handleRecommendationAction(rec.action)}
                                                                            disabled={actionLoading === rec.action}
                                                                            size="sm"
                                                                            variant={isUrgent ? "destructive" : "default"}
                                                                            className="text-xs whitespace-nowrap"
                                                                        >
                                                                            {actionLoading === rec.action ? (
                                                                                <RefreshCw className="w-3 h-3 animate-spin" />
                                                                            ) : (
                                                                                rec.action === 'send_reminders' ? 'Send Reminders' : 'Follow Up'
                                                                            )}
                                                                        </Button>
                                                                    )}
                                                                </div>
                                                            );
                                                        })}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </motion.div>
                                )}

                                {/* History - Collapsible */}
                                {history && history.length > 0 && (
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.5 }}
                                        className={cn(
                                            "rounded-xl border overflow-hidden",
                                            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                        )}
                                    >
                                        <button
                                            onClick={() => toggleSection('history')}
                                            className={cn(
                                                "w-full flex items-center justify-between p-4 transition-colors",
                                                isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-50'
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <Calendar className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Recent Digests</h3>
                                                <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Last 7 days</span>
                                            </div>
                                            {expandedSections.history ? (
                                                <ChevronUp className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                            ) : (
                                                <ChevronDown className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                            )}
                                        </button>
                                        <AnimatePresence>
                                            {expandedSections.history && (
                                                <motion.div
                                                    initial={{ height: 0, opacity: 0 }}
                                                    animate={{ height: 'auto', opacity: 1 }}
                                                    exit={{ height: 0, opacity: 0 }}
                                                    className="overflow-hidden"
                                                >
                                                    <div className={cn("p-4 pt-0 space-y-2", isDark ? 'border-t border-[#2d3136]' : 'border-t border-gray-100')}>
                                                        {history.map((digest: any) => (
                                                            <div
                                                                key={digest.id}
                                                                className={cn(
                                                                    "flex items-center justify-between p-3 rounded-lg transition-colors",
                                                                    isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-50'
                                                                )}
                                                            >
                                                                <div className="flex items-center gap-3">
                                                                    <div className={cn(
                                                                        "w-8 h-8 rounded-lg flex items-center justify-center text-xs font-medium",
                                                                        isDark ? 'bg-[#2d3136] text-gray-400' : 'bg-gray-100 text-gray-600'
                                                                    )}>
                                                                        {new Date(digest.date).getDate()}
                                                                    </div>
                                                                    <div>
                                                                        <p className={`font-medium text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                                            {new Date(digest.date).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })}
                                                                        </p>
                                                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                                                                            {digest.pendingInvoices} pending • {digest.overdueInvoices} overdue • ₹{(digest.todayRevenue / 1000).toFixed(1)}k
                                                                        </p>
                                                                    </div>
                                                                </div>
                                                                {digest.viewed && (
                                                                    <CheckCircle2 className="w-4 h-4 text-green-500" />
                                                                )}
                                                            </div>
                                                        ))}
                                                    </div>
                                                </motion.div>
                                            )}
                                        </AnimatePresence>
                                    </motion.div>
                                )}
                            </motion.div>
                        )}

                        {/* Empty State */}
                        {!loading && !todayDigest && !error && (
                            <div className="text-center py-16">
                                <div className={cn(
                                    "w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center",
                                    isDark ? 'bg-[#2d3136]' : 'bg-gray-100'
                                )}>
                                    <Sparkles className={`w-8 h-8 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                </div>
                                <h3 className={`text-lg font-semibold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>No Digest Available</h3>
                                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                    Your daily digest will be automatically generated. Check back later.
                                </p>
                            </div>
                        )}
                    </div>
                </main>
            </div>
            <ChatWidget />
        </div>
    );
}



