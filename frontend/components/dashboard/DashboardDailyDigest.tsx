// components/dashboard/DailyDigestWidget.tsx
'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchTodayDigest } from '@/store/slices/digestSlice';
import { Button } from '@/components/ui/button';
import {
    Sparkles,
    ArrowRight,
    AlertTriangle,
    FileText,
    TrendingUp,
    Clock,
    ChevronRight
} from 'lucide-react';
import { cn } from '@/lib/utils';

const formatCurrency = (amount: number) => {
    if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(1)}Cr`;
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(1)}L`;
    if (amount >= 1000) return `₹${(amount / 1000).toFixed(0)}K`;
    return `₹${amount.toLocaleString('en-IN')}`;
};

export function DashboardDailyDigest() {
    const { user, activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const dispatch = useAppDispatch();
    const { todayDigest, loading } = useAppSelector((state) => state.digest);

    useEffect(() => {
        if (activeCompany?.id && user?.id) {
            dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId: user.id, force: true }));
        }
    }, [activeCompany, user, dispatch]);

    // Get AI insights
    const aiInsights = todayDigest?.summary?.aiInsights;
    const metrics = todayDigest?.summary?.metrics;

    // Get hour for greeting
    const hour = new Date().getHours();
    const greeting = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
    const firstName = user?.name?.split(' ')[0] || 'there';

    // Count urgent items
    const urgentCount = (todayDigest?.overdueInvoices || 0) + (metrics?.lowStockCount || 0);

    // Loading state
    if (loading && !todayDigest) {
        return (
            <div className={cn(
                "rounded-xl p-4 border animate-pulse",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-lg bg-gray-700/30"></div>
                        <div className="h-4 w-40 bg-gray-700/30 rounded"></div>
                    </div>
                    <div className="h-8 w-24 bg-gray-700/20 rounded"></div>
                </div>
            </div>
        );
    }

    // No digest - simple prompt
    if (!todayDigest) {
        return (
            <div
                onClick={() => router.push('/daily-digest')}
                className={cn(
                    "rounded-xl p-4 border cursor-pointer transition-all hover:shadow-md",
                    isDark
                        ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]'
                        : 'bg-white border-gray-200 hover:border-gray-300'
                )}
            >
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                        <div className={cn(
                            "w-8 h-8 rounded-lg flex items-center justify-center",
                            isDark ? 'bg-blue-500/20' : 'bg-blue-100'
                        )}>
                            <Sparkles className="w-4 h-4 text-blue-500" />
                        </div>
                        <div>
                            <span className={cn("font-medium", isDark ? 'text-white' : 'text-gray-900')}>
                                {greeting}, {firstName}!
                            </span>
                            <span className={cn("ml-2 text-sm", isDark ? 'text-gray-400' : 'text-gray-500')}>
                                View your AI-powered daily digest
                            </span>
                        </div>
                    </div>
                    <ChevronRight className={cn("w-5 h-5", isDark ? 'text-gray-500' : 'text-gray-400')} />
                </div>
            </div>
        );
    }

    return (
        <div
            onClick={() => router.push('/daily-digest')}
            className={cn(
                "rounded-xl p-4 border cursor-pointer transition-all hover:shadow-md group",
                isDark
                    ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]'
                    : 'bg-white border-gray-200 hover:border-gray-300'
            )}
        >
            <div className="flex items-center justify-between">
                {/* Left: Greeting + Status */}
                <div className="flex items-center gap-4">
                    <div className={cn(
                        "w-10 h-10 rounded-xl flex items-center justify-center",
                        isDark ? 'bg-gradient-to-br from-blue-500/20 to-purple-500/20' : 'bg-gradient-to-br from-blue-100 to-purple-100'
                    )}>
                        <Sparkles className="w-5 h-5 text-blue-500" />
                    </div>
                    <div>
                        <div className="flex items-center gap-2">
                            <span className={cn("font-semibold", isDark ? 'text-white' : 'text-gray-900')}>
                                {aiInsights?.greeting || `${greeting}, ${firstName}!`}
                            </span>
                            {aiInsights?.aiGenerated && (
                                <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-400 font-medium">
                                    AI
                                </span>
                            )}
                        </div>
                        <p className={cn("text-sm", isDark ? 'text-gray-400' : 'text-gray-500')}>
                            {aiInsights?.summary?.slice(0, 60) || "Click to view your daily business summary"}
                            {(aiInsights?.summary?.length ?? 0) > 60 ? '...' : ''}
                        </p>
                    </div>
                </div>

                {/* Right: Quick Stats - Clickable */}
                <div className="flex items-center gap-2">
                    {/* Pending - Click to view pending invoices */}
                    <div
                        className={cn(
                            "text-center px-3 py-1.5 rounded-lg cursor-pointer transition-colors",
                            isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-100'
                        )}
                        onClick={(e) => { e.stopPropagation(); router.push('/invoices?status=Unpaid'); }}
                        title="View pending invoices"
                    >
                        <p className={cn("text-lg font-bold", isDark ? 'text-white' : 'text-gray-900')}>
                            {todayDigest.pendingInvoices || 0}
                        </p>
                        <p className={cn("text-xs", isDark ? 'text-gray-500' : 'text-gray-400')}>Pending</p>
                    </div>

                    {/* Overdue - Click to view overdue invoices */}
                    {(todayDigest.overdueInvoices || 0) > 0 && (
                        <div
                            className={cn(
                                "text-center px-3 py-1.5 rounded-lg cursor-pointer transition-colors border-l border-r border-dashed",
                                isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'
                            )}
                            style={{ borderColor: isDark ? '#3d4148' : '#e5e7eb' }}
                            onClick={(e) => { e.stopPropagation(); router.push('/invoices?status=Unpaid'); }}
                            title="View overdue invoices"
                        >
                            <p className="text-lg font-bold text-red-500">
                                {todayDigest.overdueInvoices}
                            </p>
                            <p className={cn("text-xs", isDark ? 'text-gray-500' : 'text-gray-400')}>Overdue</p>
                        </div>
                    )}

                    {/* Low Stock - Click to view inventory */}
                    {(metrics?.lowStockCount || 0) > 0 && (
                        <div
                            className={cn(
                                "text-center px-3 py-1.5 rounded-lg cursor-pointer transition-colors",
                                isDark ? 'hover:bg-amber-500/10' : 'hover:bg-amber-50'
                            )}
                            onClick={(e) => { e.stopPropagation(); router.push('/products'); }}
                            title="View low stock items"
                        >
                            <p className="text-lg font-bold text-amber-500">
                                {metrics?.lowStockCount}
                            </p>
                            <p className={cn("text-xs", isDark ? 'text-gray-500' : 'text-gray-400')}>Low Stock</p>
                        </div>
                    )}

                    {/* Receivables - Click to view invoices */}
                    <div
                        className={cn(
                            "text-center px-3 py-1.5 rounded-lg cursor-pointer transition-colors",
                            isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-100'
                        )}
                        onClick={(e) => { e.stopPropagation(); router.push('/invoices'); }}
                        title="View all invoices"
                    >
                        <p className={cn("text-lg font-bold", isDark ? 'text-white' : 'text-gray-900')}>
                            {formatCurrency(metrics?.totalReceivables || todayDigest.pendingPayments || 0)}
                        </p>
                        <p className={cn("text-xs", isDark ? 'text-gray-500' : 'text-gray-400')}>Receivables</p>
                    </div>

                    {/* Arrow */}
                    <ChevronRight className={cn(
                        "w-5 h-5 transition-transform group-hover:translate-x-1 ml-1",
                        isDark ? 'text-gray-500' : 'text-gray-400'
                    )} />
                </div>
            </div>
        </div>
    );
}
