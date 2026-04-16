// components/dashboard/MasterDailyDigestCard.tsx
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
    DollarSign,
    AlertCircle,
    TrendingUp,
    TrendingDown,
    Package,
    Users,
    Building2,
    Receipt,
    ShoppingCart,
    FileCheck,
    PiggyBank,
    Send,
    RefreshCw,
    ChevronRight,
    ChevronDown,
    ChevronUp,
    Zap,
    Clock,
    CheckCircle2,
    BarChart3,
    CreditCard
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';

const formatCurrency = (amount: number) => {
    if (!amount || isNaN(amount)) return '₹0';
    if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(1)}Cr`;
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
    // Show exact number for anything under 1 Lakh
    return `₹${amount.toLocaleString('en-IN')}`;
};

const getGreeting = () => {
    const hour = new Date().getHours();
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
};

export function MasterDailyDigestCard() {
    const { user, activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const dispatch = useAppDispatch();
    const { toast } = useToast();
    const { todayDigest, loading, error } = useAppSelector((state) => state.digest);

    const [actionLoading, setActionLoading] = useState<string | null>(null);
    const [expanded, setExpanded] = useState(true);

    useEffect(() => {
        if (activeCompany?.id && user?.id) {
            dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId: user.id }));
        }
    }, [activeCompany, user, dispatch]);

    const handleRefresh = () => {
        if (activeCompany?.id && user?.id) {
            dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId: user.id }));
        }
    };

    const handleSendReminders = async () => {
        if (!activeCompany?.id) return;
        setActionLoading('send_reminders');
        try {
            const result = await dispatch(sendBulkReminders(activeCompany.id)).unwrap();
            toast({ title: "Success", description: `✅ Sent ${result.sent || result.success || 0} reminders!` });
            handleRefresh();
        } catch (err: any) {
            toast({ title: "Error", description: err || 'Failed to send reminders', variant: 'destructive' });
        } finally {
            setActionLoading(null);
        }
    };

    // Extract data
    const metrics = (todayDigest?.summary as any)?.metrics || {};
    const aiInsights = (todayDigest?.summary as any)?.aiInsights;
    const userName = user?.name?.split(' ')[0] || 'there';
    const greeting = getGreeting();

    // Loading state
    if (loading && !todayDigest) {
        return (
            <div className={cn(
                "rounded-xl p-6 border animate-pulse",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <div className="flex items-center gap-4">
                    <div className="w-12 h-12 rounded-xl bg-gray-700/30"></div>
                    <div className="flex-1">
                        <div className="h-5 w-48 bg-gray-700/30 rounded mb-2"></div>
                        <div className="h-4 w-64 bg-gray-700/20 rounded"></div>
                    </div>
                </div>
                <div className="grid grid-cols-4 gap-4 mt-6">
                    {[...Array(4)].map((_, i) => (
                        <div key={i} className="h-24 bg-gray-700/20 rounded-xl"></div>
                    ))}
                </div>
            </div>
        );
    }

    // Error state
    if (error) {
        return (
            <div className={cn(
                "rounded-xl p-4 border flex items-center gap-3",
                isDark ? 'bg-red-900/20 border-red-800' : 'bg-red-50 border-red-200'
            )}>
                <AlertCircle className="w-5 h-5 text-red-500" />
                <p className={isDark ? 'text-red-400' : 'text-red-800'}>{error}</p>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            className={cn(
                "rounded-xl border overflow-hidden",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}
        >
            {/* Header */}
            <div className={cn(
                "p-5 border-b flex items-center justify-between",
                isDark ? 'border-[#2d3136]' : 'border-gray-200'
            )}>
                <div className="flex items-center gap-4">
                    <div className={cn(
                        "w-12 h-12 rounded-xl flex items-center justify-center",
                        isDark ? 'bg-gradient-to-br from-blue-500/20 to-purple-500/20' : 'bg-gradient-to-br from-blue-100 to-purple-100'
                    )}>
                        <Sparkles className="w-6 h-6 text-blue-500" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <h2 className={cn("text-lg font-semibold", isDark ? 'text-white' : 'text-gray-900')}>
                                {aiInsights?.greeting || `${greeting}, ${userName}!`}
                            </h2>
                            <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-medium">AI</span>
                        </div>
                        <p className={cn("text-sm", isDark ? 'text-gray-400' : 'text-gray-500')}>
                            {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-2">
                    <Button
                        onClick={handleRefresh}
                        disabled={loading}
                        variant="ghost"
                        size="icon"
                        className={isDark ? 'hover:bg-[#2d3136]' : ''}
                    >
                        <RefreshCw className={cn("h-4 w-4", loading && 'animate-spin', isDark ? 'text-gray-400' : 'text-gray-500')} />
                    </Button>
                    <Button
                        onClick={() => setExpanded(!expanded)}
                        variant="ghost"
                        size="icon"
                        className={isDark ? 'hover:bg-[#2d3136]' : ''}
                    >
                        {expanded ? (
                            <ChevronUp className={cn("h-4 w-4", isDark ? 'text-gray-400' : 'text-gray-500')} />
                        ) : (
                            <ChevronDown className={cn("h-4 w-4", isDark ? 'text-gray-400' : 'text-gray-500')} />
                        )}
                    </Button>
                </div>
            </div>

            <AnimatePresence>
                {expanded && (
                    <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        className="overflow-hidden"
                    >
                        {/* AI Summary */}
                        {aiInsights?.summary && (
                            <div className={cn("px-5 py-3 border-b", isDark ? 'border-[#2d3136] bg-[#1a1d21]/50' : 'border-gray-100 bg-gray-50/50')}>
                                <p className={cn("text-sm", isDark ? 'text-gray-300' : 'text-gray-700')}>
                                    {aiInsights.summary}
                                </p>
                                {aiInsights.priorityAction && (
                                    <div className={cn("flex items-center gap-2 mt-2 p-2 rounded-lg", isDark ? 'bg-blue-500/10' : 'bg-blue-50')}>
                                        <Zap className="w-4 h-4 text-blue-500" />
                                        <span className={cn("text-sm", isDark ? 'text-blue-300' : 'text-blue-700')}>
                                            {aiInsights.priorityAction}
                                        </span>
                                    </div>
                                )}
                            </div>
                        )}
                        {/* Profitability Highlights (MTD) */}
                        <div className="px-5 py-3 grid grid-cols-2 lg:grid-cols-4 gap-3 border-b border-gray-100 dark:border-[#2d3136] bg-gray-50/20 dark:bg-gray-900/10">
                            <MiniStatCard
                                isDark={isDark}
                                icon={<TrendingUp className="w-3.5 h-3.5 text-emerald-500" />}
                                label="MTD Revenue"
                                value={formatCurrency(metrics.monthRevenue || 0)}
                                valueColor="text-emerald-500"
                            />
                            <MiniStatCard
                                isDark={isDark}
                                icon={<TrendingDown className="w-3.5 h-3.5 text-rose-500" />}
                                label="MTD Expenses"
                                value={formatCurrency(metrics.monthExpenses || 0)}
                                valueColor="text-rose-500"
                            />
                            <MiniStatCard
                                isDark={isDark}
                                icon={<BarChart3 className="w-3.5 h-3.5 text-blue-500" />}
                                label="MTD Profit"
                                value={formatCurrency(metrics.monthNetProfit || 0)}
                                valueColor="text-blue-500"
                                subValue={metrics.profitMargin ? `${metrics.profitMargin.toFixed(1)}% Margin` : undefined}
                            />
                            <MiniStatCard
                                isDark={isDark}
                                icon={<CreditCard className="w-3.5 h-3.5 text-purple-500" />}
                                label="Receivables"
                                value={formatCurrency(metrics.totalReceivables || 0)}
                                onClick={() => router.push('/invoices')}
                            />
                        </div>

                        {/* Compact Stats Row */}
                        <div className="px-5 py-3">
                            <div className="flex items-center gap-4 flex-wrap">
                                {/* Sales Orders */}
                                <CompactStat
                                    isDark={isDark}
                                    icon={<ShoppingCart className="w-4 h-4 text-indigo-500" />}
                                    label="Sales Orders"
                                    value={String(metrics.pendingSalesOrders || 0)}
                                    // subValue={formatCurrency(metrics.salesOrderValue || 0)}
                                    onClick={() => router.push('/sales-orders')}
                                />
                                {/* Purchase Orders */}
                                <CompactStat
                                    isDark={isDark}
                                    icon={<Receipt className="w-4 h-4 text-orange-500" />}
                                    label="Purchase Orders"
                                    value={formatCurrency(metrics.purchaseOrderValue || 0)}
                                    subValue={`${metrics.pendingPurchaseOrders || 0} pending`}
                                    onClick={() => router.push('/purchase-orders')}
                                />
                                {/* Estimates */}
                                <CompactStat
                                    isDark={isDark}
                                    icon={<FileCheck className="w-4 h-4 text-cyan-500" />}
                                    label="Estimates"
                                    value={String(metrics.pendingEstimates || 0)}
                                    alert={metrics.expiringEstimates > 0}
                                    onClick={() => router.push('/estimates')}
                                />
                                {/* Low Stock */}
                                {/* Inventory Value & Low Stock */}
                                <CompactStat
                                    isDark={isDark}
                                    icon={<Package className="w-4 h-4 text-amber-500" />}
                                    label="Inventory"
                                    value={formatCurrency(metrics.inventoryValue || 0)}
                                    subValue={metrics.lowStockCount > 0 ? `${metrics.lowStockCount} Low Stock` : undefined}
                                    alert={(metrics.lowStockCount || 0) > 0}
                                    onClick={() => router.push('/products')}
                                />
                                {/* Customers */}
                                <CompactStat
                                    isDark={isDark}
                                    icon={<Users className="w-4 h-4 text-blue-500" />}
                                    label="Customers"
                                    value={String(metrics.totalCustomers || 0)}
                                    subValue={metrics.newCustomersToday ? `+${metrics.newCustomersToday}` : undefined}
                                    onClick={() => router.push('/customers')}
                                />
                                {/* Vendors */}
                                <CompactStat
                                    isDark={isDark}
                                    icon={<Building2 className="w-4 h-4 text-purple-500" />}
                                    label="Vendors"
                                    value={String(metrics.totalVendors || 0)}
                                    onClick={() => router.push('/vendors')}
                                />
                                {/* Total Payables */}
                                <CompactStat
                                    isDark={isDark}
                                    icon={<DollarSign className="w-4 h-4 text-rose-500" />}
                                    label="Payables"
                                    value={formatCurrency(metrics.totalPayables || 0)}
                                    onClick={() => router.push('/bills')}
                                />
                                {/* Budgets Alert */}
                                {(metrics.budgetsOverThreshold || 0) > 0 && (
                                    <CompactStat
                                        isDark={isDark}
                                        icon={<PiggyBank className="w-4 h-4 text-amber-500" />}
                                        label="Budgets"
                                        value={`${metrics.budgetsOverThreshold} at risk`}
                                        alert={true}
                                        onClick={() => router.push('/budgets')}
                                    />
                                )}
                            </div>
                        </div>

                        {/* Urgent Work Items (collapsed by default, show only if urgent > 0) */}
                        {todayDigest?.workItems && todayDigest.workItems.filter((item: any) => item.priority === 'Urgent').length > 0 && (
                            <div className={cn("px-5 py-3 border-t", isDark ? 'border-[#2d3136]' : 'border-gray-100')}>
                                <div className="flex items-center gap-2 flex-wrap">
                                    {todayDigest.workItems
                                        .filter((item: any) => item.priority === 'Urgent')
                                        .slice(0, 2)
                                        .map((item: any) => (
                                            <div
                                                key={item.id}
                                                onClick={() => {
                                                    if (item.resourceType === 'invoice') router.push(`/invoices/${item.resourceId}`);
                                                    else if (item.resourceType === 'bill') router.push('/bills');
                                                    else if (item.resourceType === 'item') router.push('/products');
                                                }}
                                                className={cn(
                                                    "flex items-center gap-2 px-3 py-1.5 rounded-lg cursor-pointer text-sm",
                                                    isDark ? 'bg-red-500/10 hover:bg-red-500/20 text-red-400' : 'bg-red-50 hover:bg-red-100 text-red-700'
                                                )}
                                            >
                                                <AlertCircle className="w-3.5 h-3.5" />
                                                <span className="font-medium">{item.title}</span>
                                                {item.amount && <span>• {formatCurrency(item.amount)}</span>}
                                            </div>
                                        ))}
                                </div>
                            </div>
                        )}
                    </motion.div>
                )}
            </AnimatePresence>
        </motion.div>
    );
}

// Sub-components
interface StatCardProps {
    isDark: boolean;
    icon: React.ReactNode;
    iconBg: string;
    label: string;
    value: string;
    valueColor?: string;
    badge?: { text: string; variant: 'danger' | 'warning' | 'success' };
    onClick?: () => void;
}

function StatCard({ isDark, icon, iconBg, label, value, valueColor, badge, onClick }: StatCardProps) {
    return (
        <div
            onClick={onClick}
            className={cn(
                "rounded-xl p-4 border cursor-pointer transition-all hover:shadow-md",
                isDark ? 'bg-[#1a1d21] border-[#2d3136] hover:border-[#3d4148]' : 'bg-gray-50 border-gray-200 hover:border-gray-300'
            )}
        >
            <div className="flex items-center justify-between mb-2">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", iconBg)}>
                    {icon}
                </div>
                {badge && (
                    <span className={cn(
                        "px-2 py-0.5 rounded-full text-xs font-medium",
                        badge.variant === 'danger' && (isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700'),
                        badge.variant === 'warning' && (isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700'),
                        badge.variant === 'success' && (isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700')
                    )}>
                        {badge.text}
                    </span>
                )}
            </div>
            <p className={cn("text-xs font-medium uppercase tracking-wider", isDark ? 'text-gray-500' : 'text-gray-400')}>{label}</p>
            <p className={cn("text-xl font-bold mt-1", valueColor || (isDark ? 'text-white' : 'text-gray-900'))}>{value}</p>
        </div>
    );
}

// Compact inline stat for the new streamlined layout
interface CompactStatProps {
    isDark: boolean;
    icon: React.ReactNode;
    label: string;
    value: string;
    subValue?: string;
    alert?: boolean;
    onClick?: () => void;
}

function CompactStat({ isDark, icon, label, value, subValue, alert, onClick }: CompactStatProps) {
    return (
        <div
            onClick={onClick}
            className={cn(
                "flex items-center gap-2 px-3 py-2 rounded-lg cursor-pointer transition-colors",
                isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-100',
                alert && (isDark ? 'bg-amber-500/5' : 'bg-amber-50/50')
            )}
        >
            {icon}
            <div className="flex items-center gap-1.5">
                <span className={cn("text-sm font-semibold", alert ? 'text-amber-500' : (isDark ? 'text-white' : 'text-gray-900'))}>
                    {value}
                </span>
                <span className={cn("text-xs", isDark ? 'text-gray-500' : 'text-gray-400')}>
                    {label}
                </span>
                {subValue && (
                    <span className="text-xs text-green-500 font-medium">{subValue}</span>
                )}
            </div>
        </div>
    );
}

interface MiniStatCardProps {
    isDark: boolean;
    icon: React.ReactNode;
    label: string;
    value: string;
    valueColor?: string;
    subValue?: string;
    onClick?: () => void;
}

function MiniStatCard({ isDark, icon, label, value, valueColor, subValue, onClick }: MiniStatCardProps) {
    return (
        <div
            onClick={onClick}
            className={cn(
                "rounded-lg p-3 border cursor-pointer transition-colors",
                isDark ? 'hover:bg-[#2d3136] border-[#2d3136]' : 'hover:bg-gray-50 border-gray-200'
            )}
        >
            <div className="flex items-center gap-2 mb-1">
                {icon}
                <span className={cn("text-xs", isDark ? 'text-gray-500' : 'text-gray-400')}>{label}</span>
            </div>
            <p className={cn("text-lg font-semibold", valueColor || (isDark ? 'text-white' : 'text-gray-900'))}>{value}</p>
            {subValue && <p className={cn("text-xs mt-0.5", isDark ? 'text-gray-500' : 'text-gray-400')}>{subValue}</p>}
        </div>
    );
}

interface ActionButtonProps {
    isDark: boolean;
    icon: React.ReactNode;
    label: string;
    onClick?: () => void;
    badge?: string;
    variant?: 'default' | 'primary';
    disabled?: boolean;
}

function ActionButton({ isDark, icon, label, onClick, badge, variant = 'default', disabled }: ActionButtonProps) {
    return (
        <button
            onClick={onClick}
            disabled={disabled}
            className={cn(
                "relative h-auto py-3 flex flex-col items-center gap-1.5 rounded-lg border transition-colors disabled:opacity-50 disabled:cursor-not-allowed",
                variant === 'primary'
                    ? 'bg-blue-600 hover:bg-blue-700 text-white border-blue-600'
                    : isDark
                        ? 'border-[#3d4148] hover:bg-[#2d3136] text-gray-300'
                        : 'border-gray-200 hover:bg-gray-100 text-gray-700'
            )}
        >
            {icon}
            <span className="text-xs">{label}</span>
            {badge && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-red-500 text-white text-xs flex items-center justify-center">
                    {badge}
                </span>
            )}
        </button>
    );
}
