// components/daily-digest-button.tsx
'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchTodayDigest, sendBulkReminders } from '@/store/slices/digestSlice';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    Sparkles,
    FileText,
    AlertCircle,
    Package,
    Users,
    Building2,
    ShoppingCart,
    FileCheck,
    PiggyBank,
    RefreshCw,
    X,
    Zap,
    ClipboardList,
    Ticket,
    FileSignature,
    Wallet,
    CheckSquare,
    Landmark
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const formatCurrency = (amount: number) => {
    if (!amount || isNaN(amount)) return '₹0';
    if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(1)}Cr`;
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
    if (amount >= 1000) return `₹${(amount / 1000).toFixed(0)}K`;
    return `₹${amount.toLocaleString('en-IN')}`;
};

const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
};

export function DailyDigestButton() {
    const { user, activeCompany, employee } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const dispatch = useAppDispatch();
    const { todayDigest, loading, error } = useAppSelector((state) => state.digest);

    const [isOpen, setIsOpen] = useState(false);
    const [isHovered, setIsHovered] = useState(false);

    // Hide for employees
    const isEmployee = !!employee && !user;

    useEffect(() => {
        if (activeCompany?.id && user?.id) {
            dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId: user.id }));
        }
    }, [activeCompany, user, dispatch]);

    const handleRefresh = (e: React.MouseEvent) => {
        e.stopPropagation();
        if (activeCompany?.id && user?.id) {
            dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId: user.id }));
        }
    };

    // Don't render for employees
    if (isEmployee) return null;

    // Extract data
    const metrics = (todayDigest?.summary as any)?.metrics || {};
    const aiInsights = (todayDigest?.summary as any)?.aiInsights;
    const userName = user?.name?.split(' ')[0] || 'there';
    const greeting = getGreeting();

    // Stats to display - 9 items for 3x3 grid
    const stats = [
        { icon: FileText, label: 'Invoices', value: todayDigest?.pendingInvoices || 0, alert: (todayDigest?.overdueInvoices || 0) > 0, color: 'text-blue-500', href: '/invoices' },
        { icon: Landmark, label: 'Reconcile', value: metrics.unreconciledCount || 0, alert: (metrics.unreconciledCount || 0) > 5, color: 'text-indigo-500', href: '/banking?tab=reconcile' },
        { icon: ClipboardList, label: 'POs', value: metrics.pendingPurchaseOrders || 0, color: 'text-purple-500', href: '/purchase-orders' },
        { icon: ShoppingCart, label: 'Sales Orders', value: metrics.pendingSalesOrders || 0, color: 'text-indigo-500', href: '/sales-orders' },
        { icon: FileCheck, label: 'Estimates', value: metrics.pendingEstimates || 0, color: 'text-cyan-500', href: '/estimates' },
        { icon: CheckSquare, label: 'Approvals', value: metrics.pendingApprovals || 0, alert: (metrics.pendingApprovals || 0) > 0, color: 'text-rose-500', href: '/expenses' },
        { icon: Ticket, label: 'Tickets', value: metrics.openTickets || 0, alert: (metrics.urgentTickets || 0) > 0, color: 'text-rose-500', href: '/tickets' },
        { icon: FileSignature, label: 'Contracts', value: metrics.activeContracts || 0, alert: (metrics.expiringContracts || 0) > 0, color: 'text-teal-500', href: '/contracts' },
        { icon: Package, label: 'Low Stock', value: metrics.lowStockCount || 0, alert: (metrics.lowStockCount || 0) > 0, color: 'text-amber-500', href: '/products' },
    ];

    return (
        <div className="relative" onMouseEnter={() => setIsHovered(true)} onMouseLeave={() => setIsHovered(false)}>
            {/* Header Icon Button */}
            <Button
                onClick={() => setIsOpen(!isOpen)}
                variant="ghost"
                size="icon"
                className={cn(
                    "h-9 w-9 rounded-lg transition-all relative",
                    isOpen ? (isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-50 text-blue-600') : (isDark ? 'text-gray-400 hover:text-white hover:bg-white/5' : 'text-gray-500 hover:text-gray-900 hover:bg-gray-100')
                )}
            >
                <Sparkles className={cn("h-5 w-5 transition-transform duration-300", isOpen && "scale-110")} />
                {((todayDigest?.overdueInvoices || 0) > 0 || (metrics.businessAlerts || []).length > 0) && (
                    <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-red-500 ring-2 ring-background animate-pulse" />
                )}
            </Button>

            {/* Tooltip on hover */}
            <AnimatePresence>
                {isHovered && !isOpen && (
                    <motion.div
                        initial={{ opacity: 0, y: 5 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: 5 }}
                        transition={{ duration: 0.2 }}
                        className="absolute top-full mt-2 left-1/2 -translate-x-1/2 z-[60] pointer-events-none"
                    >
                        <div className="bg-[#0d1321]/95 backdrop-blur-xl border border-white/10 rounded-lg px-2.5 py-1.5 shadow-2xl whitespace-nowrap">
                            <div className="flex items-center gap-1.5">
                                <span className="text-[11px] font-medium text-white">Daily Digest</span>
                                <span className="text-[9px] px-1 py-0.5 rounded bg-blue-500/20 text-blue-400 border border-blue-500/30">AI</span>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Popover Panel */}
            <AnimatePresence>
                {isOpen && (
                    <>
                        {/* Overlay to close */}
                        <div className="fixed inset-0 z-[55]" onClick={() => setIsOpen(false)} />

                        <motion.div
                            initial={{ opacity: 0, y: 10, scale: 0.95 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: 10, scale: 0.95 }}
                            transition={{ duration: 0.15, ease: 'easeOut' }}
                            className="absolute top-full right-0 mt-3 z-[60] w-[380px] max-h-[85vh] overflow-hidden"
                        >
                            <div className={cn(
                                "rounded-2xl border shadow-2xl overflow-hidden flex flex-col",
                                isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                {/* Header - Fixed */}
                                <div className={cn(
                                    "px-4 py-3 border-b flex items-center justify-between",
                                    isDark ? 'border-[#2d3136] bg-gradient-to-r from-blue-900/20 to-indigo-900/20' : 'border-gray-100 bg-gradient-to-r from-blue-50 to-indigo-50'
                                )}>
                                    <div className="flex items-center gap-3">
                                        <div className={cn(
                                            "w-9 h-9 rounded-xl flex items-center justify-center",
                                            "bg-gradient-to-br from-blue-500 to-indigo-600"
                                        )}>
                                            <Sparkles className="w-5 h-5 text-white" />
                                        </div>
                                        <div>
                                            <div className="flex items-center gap-1.5">
                                                <h2 className={cn("text-sm font-semibold", isDark ? 'text-white' : 'text-gray-900')}>
                                                    {aiInsights?.greeting || `${greeting}, ${userName}!`}
                                                </h2>
                                                {aiInsights?.greeting && (
                                                    <span className="text-[9px] px-1 py-0.5 rounded bg-blue-500/20 text-blue-400 font-medium border border-blue-500/30">AI</span>
                                                )}
                                            </div>
                                            <p className={cn("text-xs", isDark ? 'text-gray-400' : 'text-gray-500')}>
                                                {new Date().toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-1">
                                        <Button
                                            onClick={handleRefresh}
                                            disabled={loading}
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7"
                                        >
                                            <RefreshCw className={cn("h-3.5 w-3.5", loading && 'animate-spin', isDark ? 'text-gray-400' : 'text-gray-500')} />
                                        </Button>
                                        <Button
                                            onClick={() => setIsOpen(false)}
                                            variant="ghost"
                                            size="icon"
                                            className="h-7 w-7"
                                        >
                                            <X className={cn("h-3.5 w-3.5", isDark ? 'text-gray-400' : 'text-gray-500')} />
                                        </Button>
                                    </div>
                                </div>

                                {/* Scrollable content area */}
                                <div className="overflow-y-auto max-h-[500px] md:max-h-[min(70vh,600px)] scrollbar-thin scrollbar-thumb-gray-400 scrollbar-track-transparent">
                                    {/* AI Summary & Key Metrics Section */}
                                    <div className={cn("px-4 py-4 border-b space-y-4", isDark ? 'border-[#2d3136]' : 'border-gray-100')}>
                                        {aiInsights?.summary && (
                                            <p className={cn("text-xs leading-relaxed", isDark ? 'text-gray-300' : 'text-gray-600')}>
                                                {aiInsights.summary}
                                            </p>
                                        )}

                                        <div className="grid grid-cols-2 gap-3">
                                            <div className={cn("p-2.5 rounded-xl flex items-center gap-3 transition-colors", isDark ? 'bg-emerald-500/10 border border-emerald-500/20' : 'bg-emerald-50 border border-emerald-100')}>
                                                <div className="w-8 h-8 rounded-lg bg-emerald-500/20 flex items-center justify-center">
                                                    <Wallet className="w-4 h-4 text-emerald-500" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className={cn("text-[10px] uppercase font-bold tracking-tight opacity-70", isDark ? 'text-emerald-400' : 'text-emerald-700')}>Cash Position</span>
                                                    <span className={cn("text-sm font-bold", isDark ? 'text-emerald-300' : 'text-emerald-800')}>{formatCurrency(metrics.bankBalance || 0)}</span>
                                                </div>
                                            </div>
                                            <div className={cn("p-2.5 rounded-xl flex items-center gap-3 transition-colors", isDark ? 'bg-amber-500/10 border border-amber-500/20' : 'bg-amber-50 border border-amber-100')}>
                                                <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center">
                                                    <CheckSquare className="w-4 h-4 text-amber-500" />
                                                </div>
                                                <div className="flex flex-col">
                                                    <span className={cn("text-[10px] uppercase font-bold tracking-tight opacity-70", isDark ? 'text-amber-400' : 'text-amber-700')}>Pending Review</span>
                                                    <span className={cn("text-sm font-bold", isDark ? 'text-amber-300' : 'text-amber-800')}>{metrics.pendingApprovals || 0} Task{metrics.pendingApprovals !== 1 ? 's' : ''}</span>
                                                </div>
                                            </div>
                                        </div>

                                        {aiInsights?.priorityAction && (
                                            <div className={cn("flex items-center gap-2.5 p-3 rounded-xl", isDark ? 'bg-blue-500/10 border border-blue-500/20' : 'bg-blue-50 border border-blue-100')}>
                                                <div className="w-6 h-6 rounded-full bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                                                    <Zap className="w-3.5 h-3.5 text-blue-500" />
                                                </div>
                                                <span className={cn("text-xs font-medium", isDark ? 'text-blue-300' : 'text-blue-700')}>
                                                    {aiInsights.priorityAction}
                                                </span>
                                            </div>
                                        )}

                                        {/* Business Alerts Section */}
                                        {(metrics.businessAlerts || []).length > 0 && (
                                            <div className="space-y-2 pt-1">
                                                <div className="flex items-center gap-2 px-1">
                                                    <AlertCircle className="w-3.5 h-3.5 text-rose-500" />
                                                    <span className={cn("text-[10px] font-bold uppercase tracking-wider", isDark ? 'text-rose-400' : 'text-rose-600')}>Business Alerts</span>
                                                </div>
                                                <div className="space-y-1.5">
                                                    {(metrics.businessAlerts as any[]).map((alert, idx) => (
                                                        <div
                                                            key={idx}
                                                            className={cn(
                                                                "p-2.5 rounded-xl border flex items-start gap-3 transition-colors",
                                                                alert.severity === 'CRITICAL'
                                                                    ? (isDark ? 'bg-rose-500/10 border-rose-500/30' : 'bg-rose-50 border-rose-100')
                                                                    : (isDark ? 'bg-amber-500/10 border-amber-500/30' : 'bg-amber-50 border-amber-100')
                                                            )}
                                                        >
                                                            <div className={cn(
                                                                "w-2 h-2 rounded-full mt-1.5 shrink-0 animate-pulse",
                                                                alert.severity === 'CRITICAL' ? 'bg-rose-500' : 'bg-amber-500'
                                                            )} />
                                                            <p className={cn("text-xs font-medium leading-tight", isDark ? 'text-gray-200' : 'text-gray-700')}>
                                                                {alert.message}
                                                            </p>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </div>

                                    {/* Stats Grid */}
                                    <div className={cn("px-4 py-4", isDark ? 'bg-[#1a1d21]' : 'bg-gray-50/50')}>
                                        <div className="grid grid-cols-3 gap-2.5">
                                            {stats.map((stat, i) => (
                                                <div
                                                    key={i}
                                                    onClick={() => { router.push(stat.href); setIsOpen(false); }}
                                                    className={cn(
                                                        "p-3 rounded-xl cursor-pointer transition-all text-center group",
                                                        isDark ? 'hover:bg-[#2d3136] bg-[#232629] border border-transparent hover:border-white/5 shadow-sm' : 'hover:bg-white bg-white shadow-sm border border-gray-100 hover:border-gray-200',
                                                        stat.alert && (isDark ? 'ring-1 ring-amber-500/40' : 'ring-1 ring-amber-200')
                                                    )}
                                                >
                                                    <stat.icon className={cn("w-4 h-4 mx-auto mb-1.5 transition-transform group-hover:scale-110", stat.color)} />
                                                    <p className={cn("text-base font-bold", stat.alert ? 'text-amber-500' : (isDark ? 'text-white' : 'text-gray-900'))}>
                                                        {stat.value}
                                                    </p>
                                                    <p className={cn("text-[10px] uppercase tracking-wider font-bold opacity-60", isDark ? 'text-gray-400' : 'text-gray-500')}>{stat.label}</p>
                                                </div>
                                            ))}
                                        </div>

                                        {(metrics.budgetsOverThreshold || 0) > 0 && (
                                            <div
                                                onClick={() => { router.push('/budgets'); setIsOpen(false); }}
                                                className={cn(
                                                    "mt-3 p-3 rounded-xl flex items-center gap-3 cursor-pointer border transition-colors",
                                                    isDark ? 'bg-amber-500/10 border-amber-500/20 hover:bg-amber-500/20' : 'bg-amber-50 border-amber-200 hover:bg-amber-100'
                                                )}
                                            >
                                                <PiggyBank className="w-4.5 h-4.5 text-amber-500" />
                                                <span className={cn("text-xs font-semibold", isDark ? 'text-amber-300' : 'text-amber-700')}>
                                                    {metrics.budgetsOverThreshold} budget{metrics.budgetsOverThreshold > 1 ? 's' : ''} nearing threshold
                                                </span>
                                            </div>
                                        )}
                                    </div>

                                    {/* Overdue Alert */}
                                    {(todayDigest?.overdueInvoices || 0) > 0 && (
                                        <div className={cn("px-4 py-3 border-t", isDark ? 'border-[#2d3136] bg-red-500/5' : 'border-gray-100 bg-red-50')}>
                                            <div
                                                onClick={() => { router.push('/invoices?status=Overdue'); setIsOpen(false); }}
                                                className="flex items-center justify-between cursor-pointer group"
                                            >
                                                <div className="flex items-center gap-2.5">
                                                    <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                                    <span className={cn("text-xs font-bold", isDark ? 'text-red-400' : 'text-red-700')}>
                                                        {todayDigest?.overdueInvoices} Overdue • {formatCurrency(metrics.overdueAmount || 0)}
                                                    </span>
                                                </div>
                                                <span className={cn("text-[10px] font-bold uppercase tracking-wider opacity-60 group-hover:opacity-100 transition-opacity", isDark ? 'text-red-400' : 'text-red-600')}>View Detail →</span>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        </motion.div>
                    </>
                )}
            </AnimatePresence>
        </div>
    );
}
