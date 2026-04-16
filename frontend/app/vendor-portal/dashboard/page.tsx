'use client';

import { useEffect, useState } from 'react';
import {
    FileText, Receipt, Clock, ChevronRight, TrendingUp, Package, Loader2,
    Upload, CreditCard, Eye, ArrowUpRight, BarChart3, PieChart, CheckCircle2,
    XCircle, AlertCircle,
    Download
} from 'lucide-react';
import {
    BarChart,
    Bar,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    Cell
} from 'recharts';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { VendorNotificationBell } from '@/components/vendor-portal/VendorNotificationBell';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { VendorAwaitingBillsWidget } from '@/components/vendor-portal/VendorAwaitingBillsWidget';
import { VendorRecentActivityWidget } from '@/components/vendor-portal/VendorRecentActivityWidget';

import Link from 'next/link';
import { cn } from '@/lib/utils';
// PHASE 2: Re-enable logistics
// import { PortalShipmentWidget } from '@/components/portal/PortalShipmentWidget';

interface DashboardData {
    vendorName: string;
    totalPOAmount: number;
    poCount: number;
    pendingPOAmount: number;
    pendingPOCount: number;
    totalTransactionAmount: number;
    transactionCount: number;
    recentPurchaseOrders: Array<{
        id: string;
        poNumber: string;
        date: string;
        totalAmount: number;
        status: string;
    }>;
    monthlyStats: Array<{
        month: string;
        value: number;
    }>;
    poStatusData?: Array<{
        name: string;
        value: number;
        color: string;
    }>;
    awaitingBillsCount?: number;
}

// Simple mini chart component for PO status breakdown
function StatusPieChart({ data, isDark }: { data: { status: string; count: number; color: string }[], isDark: boolean }) {
    const total = data.reduce((sum, d) => sum + d.count, 0) || 1;

    return (
        <div className="flex items-center gap-4">
            <div className="relative w-20 h-20">
                <svg viewBox="0 0 36 36" className="w-full h-full">
                    {data.map((d, i) => {
                        const percentage = (d.count / total) * 100;
                        const offset = data.slice(0, i).reduce((sum, dd) => sum + (dd.count / total) * 100, 0);
                        return (
                            <circle
                                key={d.status}
                                cx="18"
                                cy="18"
                                r="15.9"
                                fill="none"
                                stroke={d.color}
                                strokeWidth="3"
                                strokeDasharray={`${percentage} ${100 - percentage}`}
                                strokeDashoffset={-offset}
                                className="transition-all duration-500"
                            />
                        );
                    })}
                </svg>
            </div>
            <div className="flex-1 space-y-1">
                {data.map((d) => (
                    <div key={d.status} className="flex items-center gap-2 text-xs">
                        <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }} />
                        <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>{d.status}</span>
                        <span className={`ml-auto font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{d.count}</span>
                    </div>
                ))}
            </div>
        </div>
    );
}

// Area Chart for PO Activity Trend (matching customer portal style)
function TrendBars({ isDark, monthlyData }: { isDark: boolean; monthlyData?: { month: string; value: number }[] }) {
    if (!monthlyData || monthlyData.length === 0 || !monthlyData.some(d => d.value > 0)) {
        return (
            <div className="h-48 flex items-center justify-center text-center opacity-50">
                <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>No PO activity yet</p>
            </div>
        );
    }

    const formatCurrency = (value: number) => {
        if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
        if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
        return `₹${value}`;
    };

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className={cn(
                    "px-3 py-2 rounded-lg shadow-lg border text-sm",
                    isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'bg-white border-gray-200 text-gray-900'
                )}>
                    <p className="font-medium">{label}</p>
                    <p className="text-emerald-500">
                        {formatCurrency(payload[0].value)}
                    </p>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="h-48 w-full mt-2">
            <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={monthlyData}>
                    <defs>
                        <linearGradient id="poTrendGradient" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                            <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                        </linearGradient>
                    </defs>
                    <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={isDark ? '#2d3136' : '#e5e7eb'}
                        vertical={false}
                    />
                    <XAxis
                        dataKey="month"
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: isDark ? '#6b7280' : '#9ca3af', fontSize: 12 }}
                    />
                    <YAxis
                        axisLine={false}
                        tickLine={false}
                        tick={{ fill: isDark ? '#6b7280' : '#9ca3af', fontSize: 12 }}
                        tickFormatter={(value) => formatCurrency(value)}
                        width={50}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Area
                        type="monotone"
                        dataKey="value"
                        stroke="#10b981"
                        strokeWidth={2}
                        fill="url(#poTrendGradient)"
                        activeDot={{ r: 4, fill: '#10b981' }}
                    />
                </AreaChart>
            </ResponsiveContainer>
        </div>
    );
}

export default function VendorPortalDashboardPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading, vendor, company } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [dashboard, setDashboard] = useState<DashboardData | null>(null);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchDashboard();
        }
    }, [isAuthenticated]);

    const fetchDashboard = async () => {
        try {
            const response = await vendorPortalDataApi.getDashboard();
            setDashboard(response.data.dashboard);
        } catch (err: any) {
            toast({
                title: 'Error',
                description: 'Failed to load dashboard',
                variant: 'destructive'
            });
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount);
    };

    const getGreeting = () => {
        const hour = new Date().getHours();
        if (hour < 12) return 'Good morning';
        if (hour < 17) return 'Good afternoon';
        return 'Good evening';
    };

    // PO status breakdown for chart
    const poStatusData = (dashboard?.poStatusData && dashboard.poStatusData.length > 0)
        ? dashboard.poStatusData.map((d: any) => ({ status: d.name, count: d.value, color: d.color }))
        : [
            { status: 'Pending', count: dashboard?.pendingPOCount || 0, color: '#f59e0b' },
            { status: 'Completed', count: Math.max(0, (dashboard?.poCount || 0) - (dashboard?.pendingPOCount || 0)), color: '#10b981' },
        ];

    if (authLoading || !isAuthenticated) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
        );
    }

    const stats = [
        {
            label: 'Total PO Amount',
            value: dashboard?.totalPOAmount || 0,
            subtext: `${dashboard?.poCount || 0} orders`,
            icon: FileText,
            iconBg: isDark ? 'bg-blue-500/20' : 'bg-blue-100',
            iconColor: 'text-blue-500',
            valueColor: isDark ? 'text-white' : 'text-gray-900'
        },
        {
            label: "Awaiting Action",
            value: dashboard?.awaitingBillsCount || 0,
            subtext: "Bills needing your approval",
            icon: AlertCircle,
            iconBg: isDark ? 'bg-amber-500/20' : 'bg-amber-100',
            iconColor: 'text-amber-500',
            valueColor: isDark ? 'text-amber-400' : 'text-amber-600',
            isCurrency: false
        },
        {
            label: 'Pending POs',
            value: dashboard?.pendingPOAmount || 0,
            subtext: `${dashboard?.pendingPOCount || 0} awaiting action`,
            icon: Clock,
            iconBg: isDark ? 'bg-amber-500/20' : 'bg-amber-100',
            iconColor: 'text-amber-500',
            valueColor: isDark ? 'text-amber-400' : 'text-amber-600'
        },
        {
            label: 'Total Transactions',
            value: dashboard?.totalTransactionAmount || 0,
            subtext: `${dashboard?.transactionCount || 0} transactions`,
            icon: TrendingUp,
            iconBg: isDark ? 'bg-emerald-500/20' : 'bg-emerald-100',
            iconColor: 'text-emerald-500',
            valueColor: isDark ? 'text-emerald-400' : 'text-emerald-600'
        },
    ];

    const quickActions = [
        { label: 'View Purchase Orders', icon: FileText, href: '/vendor-portal/purchase-orders' },
        { label: 'Upload Invoice', icon: Upload, href: '/vendor-portal/documents' },
        { label: 'View Statement', icon: Receipt, href: '/vendor-portal/statement' },
        { label: 'View Payments', icon: CreditCard, href: '/vendor-portal/payments' },
    ];

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <VendorPortalSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            {getGreeting()}, {vendor?.name?.split(' ')[0] || 'Vendor'}
                        </h1>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            {company?.name} • {vendor?.vendorCode}
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <VendorNotificationBell />
                        <ThemeToggle />
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                        </div>
                    ) : (
                        <div className="max-w-6xl mx-auto space-y-6">
                            {/* Stats Row */}
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                {stats.map((stat, i) => (
                                    <div
                                        key={i}
                                        className={cn(
                                            "p-5 rounded-xl border transition-all hover:shadow-md",
                                            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                        )}
                                    >
                                        <div className="flex items-center justify-between mb-3">
                                            <div className={cn("p-2.5 rounded-xl", stat.iconBg)}>
                                                <stat.icon className={cn("w-5 h-5", stat.iconColor)} />
                                            </div>
                                        </div>
                                        <p className={`text-2xl font-bold ${stat.valueColor}`}>
                                            {stat.isCurrency === false ? stat.value : formatCurrency(stat.value as number)}
                                        </p>
                                        <p className={`text-xs font-medium mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            {stat.label}
                                        </p>
                                        <p className={`text-xs mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                            {stat.subtext}
                                        </p>
                                    </div>
                                ))}
                            </div>

                            {/* Actions Required (Awaiting Bills) */}
                            <VendorAwaitingBillsWidget isDark={isDark} />

                            {/* Recent Activity (Approved/Disputed History) */}
                            <VendorRecentActivityWidget isDark={isDark} />

                            {/* Analytics Row */}
                            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                                {/* PO Trend Chart */}
                                <div className={cn(
                                    "p-5 rounded-xl border",
                                    isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                )}>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-2">
                                            <BarChart3 className={`w-4 h-4 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                                            <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                PO Activity Trend
                                            </h3>
                                        </div>
                                        <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            Last 6 months
                                        </span>
                                    </div>
                                    <TrendBars isDark={isDark} monthlyData={dashboard?.monthlyStats} />
                                </div>

                                {/* PO Status Breakdown */}
                                <div className={cn(
                                    "p-5 rounded-xl border",
                                    isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                )}>
                                    <div className="flex items-center justify-between mb-4">
                                        <div className="flex items-center gap-2">
                                            <PieChart className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                            <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                PO Status Breakdown
                                            </h3>
                                        </div>
                                    </div>
                                    <StatusPieChart data={poStatusData} isDark={isDark} />
                                </div>
                            </div>

                            {/* Quick Actions */}
                            <div className={cn(
                                "p-5 rounded-xl border",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    Quick Actions
                                </h3>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                    {quickActions.map((action) => (
                                        <Link key={action.label} href={action.href}>
                                            <div className={cn(
                                                "p-4 rounded-xl border text-center transition-all cursor-pointer",
                                                isDark
                                                    ? 'border-[#2d3136] hover:bg-[#2d3136] hover:border-emerald-500/30'
                                                    : 'border-gray-200 hover:bg-gray-50 hover:border-emerald-500/30'
                                            )}>
                                                <div className={cn(
                                                    "w-10 h-10 mx-auto mb-2 rounded-xl flex items-center justify-center",
                                                    isDark ? 'bg-emerald-500/20' : 'bg-emerald-100'
                                                )}>
                                                    <action.icon className={`w-5 h-5 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                                                </div>
                                                <p className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                    {action.label}
                                                </p>
                                            </div>
                                        </Link>
                                    ))}
                                </div>
                            </div>

                            {/* PHASE 2: Re-enable logistics
                            <PortalShipmentWidget
                                isDark={isDark}
                                portalType="vendor"
                                fetchShipmentsSummary={vendorPortalDataApi.getShipmentsSummary}
                                navigateTo="/vendor-portal/shipments"
                            />
                            */}

                            {/* Recent Purchase Orders */}
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <div className={`p-4 border-b flex items-center justify-between ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                    <div>
                                        <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Recent Purchase Orders</h2>
                                        <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Your latest purchase order activity</p>
                                    </div>
                                    <Link href="/vendor-portal/purchase-orders">
                                        <Button variant="ghost" size="sm" className={`gap-1 ${isDark ? 'text-emerald-400 hover:text-emerald-300' : 'text-emerald-600 hover:text-emerald-700'}`}>
                                            View All <ChevronRight className="w-4 h-4" />
                                        </Button>
                                    </Link>
                                </div>

                                {dashboard?.recentPurchaseOrders?.length ? (
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                                    <th className="px-6 py-3 font-medium">PO Number</th>
                                                    <th className="px-6 py-3 font-medium">Date</th>
                                                    <th className="px-6 py-3 font-medium text-right">Amount</th>
                                                    <th className="px-6 py-3 font-medium">Status</th>
                                                    <th className="px-6 py-3 font-medium"></th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {dashboard.recentPurchaseOrders.map((po) => (
                                                    <tr
                                                        key={po.id}
                                                        onClick={() => router.push(`/vendor-portal/purchase-orders/${po.id}`)}
                                                        className={cn(
                                                            "border-b transition-colors cursor-pointer",
                                                            isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-50 hover:bg-gray-50'
                                                        )}
                                                    >
                                                        <td className={`px-6 py-4 text-sm font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                                            {po.poNumber}
                                                        </td>
                                                        <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                            {new Date(po.date).toLocaleDateString('en-IN', {
                                                                day: 'numeric', month: 'short', year: 'numeric'
                                                            })}
                                                        </td>
                                                        <td className={`px-6 py-4 text-sm text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                            {formatCurrency(po.totalAmount)}
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <span className={cn(
                                                                "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
                                                                po.status === 'Received' || po.status === 'Completed'
                                                                    ? (isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700')
                                                                    : po.status === 'Sent'
                                                                        ? (isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700')
                                                                        : (isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700')
                                                            )}>
                                                                {po.status}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <Eye className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="p-12 text-center">
                                        <div className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                                            <FileText className={`w-8 h-8 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        </div>
                                        <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No purchase orders yet</p>
                                        <p className={`text-sm mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>Your purchase orders will appear here</p>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}

