'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter, useParams } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { budgetApi } from '@/lib/api-client';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import {
    ArrowLeft, Loader2, BarChart3, AlertTriangle, CheckCircle, TrendingUp, TrendingDown, Target
} from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import {
    ComposedChart, Bar, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    Legend, Cell, PieChart, Pie, RadialBarChart, RadialBar, Area
} from 'recharts';

// Custom gradient colors
const COLORS = {
    budgeted: ['#3b82f6', '#6366f1'],
    actual: ['#10b981', '#06b6d4'],
    warning: ['#f59e0b', '#eab308'],
    critical: ['#ef4444', '#f97316'],
    onTrack: ['#22c55e', '#14b8a6']
};

// Custom tooltip component
const CustomTooltip = ({ active, payload, label, isDark }: any) => {
    if (!active || !payload || !payload.length) return null;

    const data = payload[0]?.payload;
    return (
        <div className={cn(
            "p-4 rounded-xl shadow-2xl border backdrop-blur-sm",
            isDark ? "bg-[#232629]/95 border-[#2d3136]" : "bg-white/95 border-gray-200"
        )}>
            <p className={cn("font-semibold mb-2 text-sm", isDark ? "text-white" : "text-gray-900")}>
                {data?.fullName || label}
            </p>
            <div className="space-y-1.5">
                {payload.map((entry: any, index: number) => (
                    <div key={index} className="flex items-center justify-between gap-6">
                        <div className="flex items-center gap-2">
                            <div className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: entry.color }}></div>
                            <span className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>
                                {entry.name}
                            </span>
                        </div>
                        <span className={cn("font-medium text-sm", isDark ? "text-white" : "text-gray-900")}>
                            ₹{(entry.value || 0).toLocaleString('en-IN')}
                        </span>
                    </div>
                ))}
                {data?.variance !== undefined && (
                    <div className={cn(
                        "pt-1.5 mt-1.5 border-t flex items-center justify-between",
                        isDark ? "border-[#2d3136]" : "border-gray-200"
                    )}>
                        <span className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>Variance</span>
                        <span className={cn(
                            "font-semibold text-sm",
                            data.variance >= 0 ? "text-green-500" : "text-red-500"
                        )}>
                            {data.variance >= 0 ? '+' : ''}₹{data.variance.toLocaleString('en-IN')}
                        </span>
                    </div>
                )}
                {data?.percentUsed !== undefined && (
                    <div className={cn("flex items-center justify-between")}>
                        <span className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>Usage</span>
                        <span className={cn("font-medium text-sm", isDark ? "text-white" : "text-gray-900")}>
                            {data.percentUsed.toFixed(1)}%
                        </span>
                    </div>
                )}
            </div>
        </div>
    );
};

// Custom legend component
const CustomLegend = ({ payload, isDark }: any) => {
    return (
        <div className="flex items-center justify-center gap-6 mt-4">
            {payload?.map((entry: any, index: number) => (
                <div key={index} className="flex items-center gap-2">
                    <div
                        className="w-3 h-3 rounded-sm"
                        style={{ background: `linear-gradient(135deg, ${entry.color}, ${entry.color}80)` }}
                    ></div>
                    <span className={cn("text-sm font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
                        {entry.value}
                    </span>
                </div>
            ))}
        </div>
    );
};

export default function BudgetVsActualPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const budgetId = params?.id as string;

    const [report, setReport] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [activeChart, setActiveChart] = useState<'bar' | 'composed'>('composed');

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany && budgetId) {
            fetchReport();
        }
    }, [user, activeCompany, budgetId]);

    const fetchReport = async () => {
        try {
            setLoading(true);
            const res = await budgetApi.getVsActual(budgetId);
            setReport(res.data.data || res.data);
        } catch (err) {
            console.error('Failed to fetch budget vs actual:', err);
            toast({ title: 'Error', description: 'Failed to load report', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const formatAmount = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(amount || 0);
    };

    const formatCompact = (value: number) => {
        if (value >= 10000000) return `₹${(value / 10000000).toFixed(1)}Cr`;
        if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
        if (value >= 1000) return `₹${(value / 1000).toFixed(0)}K`;
        return `₹${value}`;
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Critical': return 'text-red-500 bg-red-100 dark:bg-red-900/30';
            case 'Warning': return 'text-amber-500 bg-amber-100 dark:bg-amber-900/30';
            default: return 'text-green-500 bg-green-100 dark:bg-green-900/30';
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'Critical': return AlertTriangle;
            case 'Warning': return AlertTriangle;
            default: return CheckCircle;
        }
    };

    const getBarColor = (percentUsed: number) => {
        if (percentUsed >= 100) return '#ef4444';
        if (percentUsed >= 80) return '#f59e0b';
        return '#10b981';
    };

    if (authLoading || loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user || !report) return null;

    const { budget, summary, items } = report;

    // Prepare chart data with enhanced properties
    const chartData = items?.map((item: any) => ({
        name: item.categoryName.length > 12 ? item.categoryName.substring(0, 12) + '...' : item.categoryName,
        fullName: item.categoryName,
        budgeted: item.budgetedAmount,
        actual: item.actualAmount,
        variance: item.variance,
        percentUsed: item.percentUsed,
        status: item.status,
    })) || [];

    // Prepare data for radial chart (usage gauge)
    const gaugeData = [{
        name: 'Used',
        value: Math.min(summary?.percentUsed || 0, 100),
        fill: summary?.percentUsed >= 100 ? '#ef4444' : summary?.percentUsed >= 80 ? '#f59e0b' : '#10b981'
    }];

    // Prepare pie chart data for budget distribution
    const pieData = items?.map((item: any, index: number) => ({
        name: item.categoryName,
        value: item.budgetedAmount,
        fill: ['#3b82f6', '#8b5cf6', '#06b6d4', '#10b981', '#f59e0b', '#ef4444', '#ec4899'][index % 7]
    })) || [];

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Link href={`/budgets/${budgetId}`}>
                            <Button variant="ghost" size="sm" className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                                <ArrowLeft className="w-4 h-4 mr-1.5" />Back
                            </Button>
                        </Link>
                        <div>
                            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Budget vs Actual</h1>
                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{budget?.name}</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-7xl mx-auto space-y-6">
                        {/* Summary Cards with enhanced design */}
                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                                className={cn(
                                    "p-5 rounded-2xl border relative overflow-hidden",
                                    isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136]" : "bg-gradient-to-br from-white to-gray-50 border-gray-200"
                                )}>
                                <div className="absolute top-0 right-0 w-20 h-20 bg-blue-500/10 rounded-full -mr-10 -mt-10"></div>
                                <div className="relative">
                                    <div className="flex items-center gap-2 mb-3">
                                        <div className="p-2 rounded-lg bg-blue-500/20">
                                            <Target className="w-4 h-4 text-blue-500" />
                                        </div>
                                        <p className={cn("text-sm font-medium", isDark ? "text-gray-400" : "text-gray-500")}>Total Budgeted</p>
                                    </div>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                        {formatAmount(summary?.totalBudgeted)}
                                    </p>
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                                className={cn(
                                    "p-5 rounded-2xl border relative overflow-hidden",
                                    isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136]" : "bg-gradient-to-br from-white to-gray-50 border-gray-200"
                                )}>
                                <div className="absolute top-0 right-0 w-20 h-20 bg-emerald-500/10 rounded-full -mr-10 -mt-10"></div>
                                <div className="relative">
                                    <div className="flex items-center gap-2 mb-3">
                                        <div className="p-2 rounded-lg bg-emerald-500/20">
                                            <TrendingUp className="w-4 h-4 text-emerald-500" />
                                        </div>
                                        <p className={cn("text-sm font-medium", isDark ? "text-gray-400" : "text-gray-500")}>Total Actual</p>
                                    </div>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                        {formatAmount(summary?.totalActual)}
                                    </p>
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                                className={cn(
                                    "p-5 rounded-2xl border relative overflow-hidden",
                                    isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136]" : "bg-gradient-to-br from-white to-gray-50 border-gray-200"
                                )}>
                                <div className={cn("absolute top-0 right-0 w-20 h-20 rounded-full -mr-10 -mt-10",
                                    summary?.totalVariance >= 0 ? "bg-green-500/10" : "bg-red-500/10"
                                )}></div>
                                <div className="relative">
                                    <div className="flex items-center gap-2 mb-3">
                                        <div className={cn("p-2 rounded-lg", summary?.totalVariance >= 0 ? "bg-green-500/20" : "bg-red-500/20")}>
                                            {summary?.totalVariance >= 0 ?
                                                <TrendingUp className="w-4 h-4 text-green-500" /> :
                                                <TrendingDown className="w-4 h-4 text-red-500" />
                                            }
                                        </div>
                                        <p className={cn("text-sm font-medium", isDark ? "text-gray-400" : "text-gray-500")}>Variance</p>
                                    </div>
                                    <p className={cn("text-2xl font-bold", summary?.totalVariance >= 0 ? "text-green-500" : "text-red-500")}>
                                        {summary?.totalVariance >= 0 ? '+' : ''}{formatAmount(summary?.totalVariance)}
                                    </p>
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                                className={cn(
                                    "p-5 rounded-2xl border relative overflow-hidden",
                                    isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136]" : "bg-gradient-to-br from-white to-gray-50 border-gray-200"
                                )}>
                                <div className="relative">
                                    <div className="flex items-center justify-between mb-3">
                                        <p className={cn("text-sm font-medium", isDark ? "text-gray-400" : "text-gray-500")}>Budget Usage</p>
                                        <Badge className={cn("text-xs", getStatusColor(summary?.status))}>
                                            {summary?.status}
                                        </Badge>
                                    </div>
                                    <p className={cn("text-2xl font-bold mb-2", isDark ? "text-white" : "text-gray-900")}>
                                        {summary?.percentUsed?.toFixed(1)}%
                                    </p>
                                    {/* Progress bar */}
                                    <div className={cn("h-2 rounded-full overflow-hidden", isDark ? "bg-[#1a1d21]" : "bg-gray-200")}>
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${Math.min(summary?.percentUsed || 0, 100)}%` }}
                                            transition={{ duration: 1, ease: "easeOut" }}
                                            className={cn(
                                                "h-full rounded-full",
                                                summary?.percentUsed >= 100 ? "bg-gradient-to-r from-red-500 to-orange-500" :
                                                    summary?.percentUsed >= 80 ? "bg-gradient-to-r from-amber-500 to-yellow-500" :
                                                        "bg-gradient-to-r from-emerald-500 to-teal-500"
                                            )}
                                        />
                                    </div>
                                </div>
                            </motion.div>
                        </div>

                        {/* Main Charts Section - Two Column Layout */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Main Bar/Line Chart */}
                            {chartData.length > 0 && (
                                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}
                                    className={cn("lg:col-span-2 p-6 rounded-2xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                                    <div className="flex items-center justify-between mb-6">
                                        <div>
                                            <h2 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                                Budget vs Actual by Category
                                            </h2>
                                            <p className={cn("text-sm mt-0.5", isDark ? "text-gray-400" : "text-gray-500")}>
                                                Compare allocated budget against actual spending
                                            </p>
                                        </div>
                                        <div className={cn("flex rounded-lg p-1", isDark ? "bg-[#1a1d21]" : "bg-gray-100")}>
                                            <button
                                                onClick={() => setActiveChart('composed')}
                                                className={cn(
                                                    "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                                                    activeChart === 'composed'
                                                        ? (isDark ? "bg-[#232629] text-white shadow-sm" : "bg-white text-gray-900 shadow-sm")
                                                        : (isDark ? "text-gray-400 hover:text-gray-300" : "text-gray-500 hover:text-gray-700")
                                                )}
                                            >
                                                Composed
                                            </button>
                                            <button
                                                onClick={() => setActiveChart('bar')}
                                                className={cn(
                                                    "px-3 py-1.5 rounded-md text-xs font-medium transition-all",
                                                    activeChart === 'bar'
                                                        ? (isDark ? "bg-[#232629] text-white shadow-sm" : "bg-white text-gray-900 shadow-sm")
                                                        : (isDark ? "text-gray-400 hover:text-gray-300" : "text-gray-500 hover:text-gray-700")
                                                )}
                                            >
                                                Bar Only
                                            </button>
                                        </div>
                                    </div>
                                    <ResponsiveContainer width="100%" height={380}>
                                        <ComposedChart data={chartData} barGap={4} margin={{ top: 20, right: 30, left: 20, bottom: 60 }}>
                                            <defs>
                                                <linearGradient id="budgetGradient" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#3b82f6" stopOpacity={1} />
                                                    <stop offset="100%" stopColor="#3b82f6" stopOpacity={0.6} />
                                                </linearGradient>
                                                <linearGradient id="actualGradient" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#10b981" stopOpacity={1} />
                                                    <stop offset="100%" stopColor="#10b981" stopOpacity={0.6} />
                                                </linearGradient>
                                                <linearGradient id="varianceGradient" x1="0" y1="0" x2="0" y2="1">
                                                    <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.3} />
                                                    <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                                                </linearGradient>
                                            </defs>
                                            <CartesianGrid
                                                strokeDasharray="3 3"
                                                stroke={isDark ? '#2d3136' : '#e5e7eb'}
                                                vertical={false}
                                            />
                                            <XAxis
                                                dataKey="name"
                                                tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#6b7280' }}
                                                axisLine={false}
                                                tickLine={false}
                                                interval={0}
                                                angle={-35}
                                                textAnchor="end"
                                                height={60}
                                            />
                                            <YAxis
                                                tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#6b7280' }}
                                                axisLine={false}
                                                tickLine={false}
                                                tickFormatter={formatCompact}
                                            />
                                            <Tooltip content={<CustomTooltip isDark={isDark} />} cursor={{ fill: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }} />
                                            <Legend content={<CustomLegend isDark={isDark} />} />

                                            {activeChart === 'composed' && (
                                                <Area
                                                    type="monotone"
                                                    dataKey="variance"
                                                    name="Variance"
                                                    fill="url(#varianceGradient)"
                                                    stroke="#8b5cf6"
                                                    strokeWidth={2}
                                                    dot={false}
                                                />
                                            )}

                                            <Bar
                                                dataKey="budgeted"
                                                name="Budgeted"
                                                fill="url(#budgetGradient)"
                                                radius={[6, 6, 0, 0]}
                                                maxBarSize={50}
                                            />
                                            <Bar
                                                dataKey="actual"
                                                name="Actual"
                                                radius={[6, 6, 0, 0]}
                                                maxBarSize={50}
                                            >
                                                {chartData.map((entry: any, index: number) => (
                                                    <Cell key={`cell-${index}`} fill={getBarColor(entry.percentUsed)} />
                                                ))}
                                            </Bar>

                                            {activeChart === 'composed' && (
                                                <Line
                                                    type="monotone"
                                                    dataKey="budgeted"
                                                    stroke="#3b82f6"
                                                    strokeWidth={2}
                                                    strokeDasharray="5 5"
                                                    dot={false}
                                                    name="Budget Line"
                                                />
                                            )}
                                        </ComposedChart>
                                    </ResponsiveContainer>
                                </motion.div>
                            )}

                            {/* Budget Distribution Pie Chart */}
                            {pieData.length > 0 && (
                                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}
                                    className={cn("p-6 rounded-2xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                                    <h2 className={cn("text-lg font-semibold mb-2", isDark ? "text-white" : "text-gray-900")}>
                                        Budget Distribution
                                    </h2>
                                    <p className={cn("text-sm mb-4", isDark ? "text-gray-400" : "text-gray-500")}>
                                        Allocation across categories
                                    </p>
                                    <ResponsiveContainer width="100%" height={260}>
                                        <PieChart>
                                            <Pie
                                                data={pieData}
                                                cx="50%"
                                                cy="50%"
                                                innerRadius={60}
                                                outerRadius={100}
                                                paddingAngle={2}
                                                dataKey="value"
                                                stroke="none"
                                            >
                                                {pieData.map((entry: any, index: number) => (
                                                    <Cell key={`cell-${index}`} fill={entry.fill} />
                                                ))}
                                            </Pie>
                                            <Tooltip
                                                formatter={(value: number) => formatAmount(value)}
                                                contentStyle={{
                                                    backgroundColor: isDark ? '#232629' : '#fff',
                                                    border: 'none',
                                                    borderRadius: '12px',
                                                    boxShadow: '0 4px 20px rgba(0,0,0,0.15)'
                                                }}
                                            />
                                        </PieChart>
                                    </ResponsiveContainer>
                                    {/* Legend */}
                                    <div className="grid grid-cols-2 gap-2 mt-2">
                                        {pieData.slice(0, 6).map((item: any, index: number) => (
                                            <div key={index} className="flex items-center gap-2 text-xs">
                                                <div className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ backgroundColor: item.fill }}></div>
                                                <span className={cn("truncate", isDark ? "text-gray-400" : "text-gray-600")}>{item.name}</span>
                                            </div>
                                        ))}
                                    </div>
                                </motion.div>
                            )}
                        </div>

                        {/* Category Details Table */}
                        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}
                            className={cn("rounded-2xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="p-5 border-b" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                <h2 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>Category Breakdown</h2>
                                <p className={cn("text-sm mt-0.5", isDark ? "text-gray-400" : "text-gray-500")}>
                                    Detailed analysis of each budget category
                                </p>
                            </div>
                            <div className="overflow-x-auto">
                                <table className="w-full">
                                    <thead className={cn("text-xs uppercase", isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-50 text-gray-600")}>
                                        <tr>
                                            <th className="px-5 py-4 text-left font-semibold">Category</th>
                                            <th className="px-5 py-4 text-right font-semibold">Budgeted</th>
                                            <th className="px-5 py-4 text-right font-semibold">Actual</th>
                                            <th className="px-5 py-4 text-right font-semibold">Variance</th>
                                            <th className="px-5 py-4 text-center font-semibold">Progress</th>
                                            <th className="px-5 py-4 text-center font-semibold">Status</th>
                                        </tr>
                                    </thead>
                                    <tbody className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-100")}>
                                        {items?.map((item: any, index: number) => {
                                            const StatusIcon = getStatusIcon(item.status);
                                            return (
                                                <motion.tr
                                                    key={item.id}
                                                    initial={{ opacity: 0, x: -20 }}
                                                    animate={{ opacity: 1, x: 0 }}
                                                    transition={{ delay: 0.05 * index }}
                                                    className={cn("transition-colors", isDark ? "hover:bg-[#2d3136]/50" : "hover:bg-gray-50")}
                                                >
                                                    <td className={cn("px-5 py-4 font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                        <div className="flex items-center gap-3">
                                                            <div
                                                                className="w-2 h-8 rounded-full"
                                                                style={{ backgroundColor: getBarColor(item.percentUsed) }}
                                                            ></div>
                                                            {item.categoryName}
                                                        </div>
                                                    </td>
                                                    <td className={cn("px-5 py-4 text-right font-medium tabular-nums", isDark ? "text-white" : "text-gray-900")}>
                                                        {formatAmount(item.budgetedAmount)}
                                                    </td>
                                                    <td className={cn("px-5 py-4 text-right tabular-nums", isDark ? "text-gray-300" : "text-gray-600")}>
                                                        {formatAmount(item.actualAmount)}
                                                    </td>
                                                    <td className={cn("px-5 py-4 text-right font-semibold tabular-nums", item.variance >= 0 ? "text-emerald-500" : "text-red-500")}>
                                                        {item.variance >= 0 ? '+' : ''}{formatAmount(item.variance)}
                                                    </td>
                                                    <td className="px-5 py-4">
                                                        <div className="flex items-center justify-center gap-3">
                                                            <div className={cn("w-24 h-2.5 rounded-full overflow-hidden", isDark ? "bg-[#1a1d21]" : "bg-gray-200")}>
                                                                <motion.div
                                                                    initial={{ width: 0 }}
                                                                    animate={{ width: `${Math.min(item.percentUsed, 100)}%` }}
                                                                    transition={{ duration: 0.8, delay: 0.1 * index }}
                                                                    className="h-full rounded-full"
                                                                    style={{ backgroundColor: getBarColor(item.percentUsed) }}
                                                                />
                                                            </div>
                                                            <span className={cn("text-sm font-medium w-12 text-right", isDark ? "text-gray-300" : "text-gray-600")}>
                                                                {item.percentUsed?.toFixed(0)}%
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="px-5 py-4 text-center">
                                                        <Badge className={cn("gap-1.5 px-3 py-1", getStatusColor(item.status))}>
                                                            <StatusIcon size={12} />
                                                            {item.status}
                                                        </Badge>
                                                    </td>
                                                </motion.tr>
                                            );
                                        })}
                                    </tbody>
                                </table>
                            </div>
                        </motion.div>
                    </div>
                </main>
            </div>
        </div>
    );
}
