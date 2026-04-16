'use client';

import React from 'react';
import { useTheme } from '@/contexts/theme-context';
import {
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    Legend,
    ResponsiveContainer,
    ReferenceLine,
    Cell,
} from 'recharts';
import { cn } from '@/lib/utils';

interface BudgetItem {
    id: string;
    categoryName: string;
    budgetedAmount: number;
    actualAmount: number;
    variance?: number;
}

interface BudgetVsActualChartProps {
    items: BudgetItem[];
    warningThreshold?: number;
    criticalThreshold?: number;
    className?: string;
}

export function BudgetVsActualChart({
    items,
    warningThreshold = 80,
    criticalThreshold = 95,
    className,
}: BudgetVsActualChartProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    // Transform data for chart
    const chartData = items.map((item) => {
        const utilization = item.budgetedAmount > 0
            ? (item.actualAmount / item.budgetedAmount) * 100
            : 0;

        return {
            name: item.categoryName.length > 15
                ? item.categoryName.substring(0, 12) + '...'
                : item.categoryName,
            fullName: item.categoryName,
            budgeted: item.budgetedAmount,
            actual: item.actualAmount,
            variance: item.budgetedAmount - item.actualAmount,
            utilization: Math.round(utilization),
            status: utilization >= criticalThreshold
                ? 'critical'
                : utilization >= warningThreshold
                    ? 'warning'
                    : 'normal',
        };
    });

    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            notation: 'compact',
            maximumFractionDigits: 1,
        }).format(value);
    };

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            const data = payload[0].payload;
            return (
                <div className={cn(
                    "p-3 rounded-lg border shadow-lg",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                )}>
                    <p className={cn("font-medium mb-2", isDark ? "text-white" : "text-gray-900")}>
                        {data.fullName}
                    </p>
                    <div className="space-y-1 text-sm">
                        <p className={isDark ? "text-blue-400" : "text-blue-600"}>
                            Budgeted: {formatCurrency(data.budgeted)}
                        </p>
                        <p className={isDark ? "text-green-400" : "text-green-600"}>
                            Actual: {formatCurrency(data.actual)}
                        </p>
                        <p className={data.variance >= 0 ? "text-green-500" : "text-red-500"}>
                            Variance: {formatCurrency(data.variance)}
                        </p>
                        <p className={cn(
                            "font-medium pt-1 border-t",
                            isDark ? "border-[#2d3136]" : "border-gray-200",
                            data.status === 'critical' ? "text-red-500" :
                                data.status === 'warning' ? "text-amber-500" : "text-green-500"
                        )}>
                            {data.utilization}% utilized
                        </p>
                    </div>
                </div>
            );
        }
        return null;
    };

    const getBarColor = (status: string) => {
        if (status === 'critical') return isDark ? '#ef4444' : '#dc2626';
        if (status === 'warning') return isDark ? '#f59e0b' : '#d97706';
        return isDark ? '#22c55e' : '#16a34a';
    };

    if (items.length === 0) {
        return (
            <div className={cn(
                "flex items-center justify-center h-64 rounded-xl border",
                isDark ? "bg-[#232629] border-[#2d3136] text-gray-400" : "bg-white border-gray-200 text-gray-500"
            )}>
                No budget categories to display
            </div>
        );
    }

    return (
        <div className={cn(
            "p-6 rounded-xl border",
            isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200",
            className
        )}>
            <h3 className={cn("text-lg font-semibold mb-4", isDark ? "text-white" : "text-gray-900")}>
                Budget vs Actual by Category
            </h3>
            <ResponsiveContainer width="100%" height={400}>
                <BarChart
                    data={chartData}
                    margin={{ top: 20, right: 30, left: 20, bottom: 60 }}
                >
                    <CartesianGrid
                        strokeDasharray="3 3"
                        stroke={isDark ? '#2d3136' : '#e5e7eb'}
                    />
                    <XAxis
                        dataKey="name"
                        tick={{ fill: isDark ? '#9ca3af' : '#6b7280', fontSize: 12 }}
                        axisLine={{ stroke: isDark ? '#2d3136' : '#e5e7eb' }}
                        angle={-45}
                        textAnchor="end"
                        height={80}
                    />
                    <YAxis
                        tickFormatter={formatCurrency}
                        tick={{ fill: isDark ? '#9ca3af' : '#6b7280', fontSize: 12 }}
                        axisLine={{ stroke: isDark ? '#2d3136' : '#e5e7eb' }}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Legend
                        wrapperStyle={{ paddingTop: 20 }}
                        formatter={(value) => (
                            <span style={{ color: isDark ? '#9ca3af' : '#6b7280' }}>{value}</span>
                        )}
                    />
                    <Bar
                        dataKey="budgeted"
                        name="Budgeted"
                        fill={isDark ? '#3b82f6' : '#2563eb'}
                        radius={[4, 4, 0, 0]}
                    />
                    <Bar
                        dataKey="actual"
                        name="Actual"
                        radius={[4, 4, 0, 0]}
                    >
                        {chartData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={getBarColor(entry.status)} />
                        ))}
                    </Bar>
                </BarChart>
            </ResponsiveContainer>

            {/* Legend for status colors */}
            <div className="flex items-center justify-center gap-6 mt-4 pt-4 border-t" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-green-500"></div>
                    <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                        On Track (&lt;{warningThreshold}%)
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-amber-500"></div>
                    <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                        Warning ({warningThreshold}-{criticalThreshold}%)
                    </span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-3 h-3 rounded-full bg-red-500"></div>
                    <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                        Critical (&gt;{criticalThreshold}%)
                    </span>
                </div>
            </div>
        </div>
    );
}

export default BudgetVsActualChart;
