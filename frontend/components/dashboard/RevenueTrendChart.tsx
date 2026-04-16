'use client';

import React from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { TrendingUp, TrendingDown } from 'lucide-react';
import {
    ResponsiveContainer,
    AreaChart,
    Area,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
} from 'recharts';

interface RevenueTrendChartProps {
    data: Array<{
        month: string;
        revenue: number;
        expenses: number;
        profit: number;
    }>;
    isDark?: boolean;
    period?: '30' | '90' | '180';
}

/**
 * Revenue Trend Chart Component
 * Displays revenue, expenses, and profit trends over time
 */
export default function RevenueTrendChart({
    data,
    isDark = false,
    period = '90',
}: RevenueTrendChartProps) {
    // Calculate totals and trends
    const totalRevenue = data.reduce((sum, item) => sum + item.revenue, 0);
    const totalExpenses = data.reduce((sum, item) => sum + item.expenses, 0);
    const totalProfit = data.reduce((sum, item) => sum + item.profit, 0);

    // Calculate trend (comparing first half vs second half)
    const midPoint = Math.floor(data.length / 2);
    const firstHalfRevenue = data.slice(0, midPoint).reduce((sum, item) => sum + item.revenue, 0);
    const secondHalfRevenue = data.slice(midPoint).reduce((sum, item) => sum + item.revenue, 0);
    const revenueTrend = secondHalfRevenue > firstHalfRevenue ? 'up' : 'down';
    const trendPercentage = firstHalfRevenue > 0
        ? (((secondHalfRevenue - firstHalfRevenue) / firstHalfRevenue) * 100).toFixed(1)
        : '0';

    const formatCurrency = (value: number) => {
        if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
        if (value >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
        return `₹${(value / 1000).toFixed(0)}K`;
    };

    return (
        <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
            <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                    <div>
                        <CardTitle className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Revenue Trend
                        </CardTitle>
                        <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            Last {period} days performance
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <div className={`flex items-center gap-1 px-2 py-1 rounded-full ${revenueTrend === 'up'
                                ? 'bg-emerald-500/10 text-emerald-500'
                                : 'bg-red-500/10 text-red-500'
                            }`}>
                            {revenueTrend === 'up' ? (
                                <TrendingUp className="w-3 h-3" />
                            ) : (
                                <TrendingDown className="w-3 h-3" />
                            )}
                            <span className="text-xs font-semibold">
                                {revenueTrend === 'up' ? '+' : ''}{trendPercentage}%
                            </span>
                        </div>
                    </div>
                </div>
            </CardHeader>
            <CardContent>
                {/* Summary Stats */}
                <div className="grid grid-cols-3 gap-4 mb-6">
                    <div>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Revenue</p>
                        <p className={`text-lg font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                            {formatCurrency(totalRevenue)}
                        </p>
                    </div>
                    <div>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Expenses</p>
                        <p className={`text-lg font-bold ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                            {formatCurrency(totalExpenses)}
                        </p>
                    </div>
                    <div>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Profit</p>
                        <p className={`text-lg font-bold ${totalProfit >= 0
                                ? (isDark ? 'text-blue-400' : 'text-blue-600')
                                : (isDark ? 'text-red-400' : 'text-red-600')
                            }`}>
                            {formatCurrency(totalProfit)}
                        </p>
                    </div>
                </div>

                {/* Chart */}
                <ResponsiveContainer width="100%" height={250}>
                    <AreaChart data={data}>
                        <defs>
                            <linearGradient id="revenueGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#10b981" stopOpacity={0.3} />
                                <stop offset="100%" stopColor="#10b981" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="expensesGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#ef4444" stopOpacity={0.3} />
                                <stop offset="100%" stopColor="#ef4444" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="profitGradient" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.3} />
                                <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid
                            strokeDasharray="3 3"
                            stroke={isDark ? '#2d3136' : '#e5e7eb'}
                            vertical={false}
                        />
                        <XAxis
                            dataKey="month"
                            tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#6b7280' }}
                            axisLine={false}
                            tickLine={false}
                        />
                        <YAxis
                            tick={{ fontSize: 11, fill: isDark ? '#9ca3af' : '#6b7280' }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={formatCurrency}
                        />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: isDark ? '#232629' : '#fff',
                                border: 'none',
                                borderRadius: '8px',
                                boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                            }}
                            formatter={(value: number) => [`₹${value.toLocaleString('en-IN')}`, '']}
                        />
                        <Legend
                            wrapperStyle={{ fontSize: '12px' }}
                            iconType="circle"
                        />
                        <Area
                            type="monotone"
                            dataKey="revenue"
                            stroke="#10b981"
                            strokeWidth={2}
                            fill="url(#revenueGradient)"
                            name="Revenue"
                        />
                        <Area
                            type="monotone"
                            dataKey="expenses"
                            stroke="#ef4444"
                            strokeWidth={2}
                            fill="url(#expensesGradient)"
                            name="Expenses"
                        />
                        <Area
                            type="monotone"
                            dataKey="profit"
                            stroke="#3b82f6"
                            strokeWidth={2}
                            fill="url(#profitGradient)"
                            name="Profit"
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </CardContent>
        </Card>
    );
}
