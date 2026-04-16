'use client';

import React from 'react';
import { useTheme } from '@/contexts/theme-context';
import {
    PieChart,
    Pie,
    Cell,
    ResponsiveContainer,
    Tooltip,
    Legend,
} from 'recharts';
import { cn } from '@/lib/utils';

interface BudgetItem {
    id: string;
    categoryName: string;
    budgetedAmount: number;
    actualAmount: number;
}

interface BudgetUtilizationDonutProps {
    items: BudgetItem[];
    totalBudgeted: number;
    totalActual: number;
    className?: string;
}

const COLORS = [
    '#3b82f6', '#22c55e', '#f59e0b', '#ef4444', '#8b5cf6',
    '#06b6d4', '#ec4899', '#14b8a6', '#f97316', '#6366f1'
];

export function BudgetUtilizationDonut({
    items,
    totalBudgeted,
    totalActual,
    className,
}: BudgetUtilizationDonutProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const chartData = items.map((item, index) => ({
        name: item.categoryName,
        value: item.actualAmount,
        budgeted: item.budgetedAmount,
        color: COLORS[index % COLORS.length],
    }));

    const utilization = totalBudgeted > 0
        ? Math.round((totalActual / totalBudgeted) * 100)
        : 0;

    const formatCurrency = (value: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            notation: 'compact',
            maximumFractionDigits: 1,
        }).format(value);
    };

    const CustomTooltip = ({ active, payload }: any) => {
        if (active && payload && payload.length) {
            const data = payload[0].payload;
            return (
                <div className={cn(
                    "p-3 rounded-lg border shadow-lg",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                )}>
                    <p className={cn("font-medium mb-2", isDark ? "text-white" : "text-gray-900")}>
                        {data.name}
                    </p>
                    <div className="space-y-1 text-sm">
                        <p className={isDark ? "text-gray-400" : "text-gray-600"}>
                            Actual: {formatCurrency(data.value)}
                        </p>
                        <p className={isDark ? "text-gray-400" : "text-gray-600"}>
                            Budgeted: {formatCurrency(data.budgeted)}
                        </p>
                    </div>
                </div>
            );
        }
        return null;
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
                Spending Distribution
            </h3>
            <div className="relative">
                <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                        <Pie
                            data={chartData}
                            cx="50%"
                            cy="50%"
                            innerRadius={70}
                            outerRadius={110}
                            paddingAngle={2}
                            dataKey="value"
                        >
                            {chartData.map((entry, index) => (
                                <Cell key={`cell-${index}`} fill={entry.color} />
                            ))}
                        </Pie>
                        <Tooltip content={<CustomTooltip />} />
                    </PieChart>
                </ResponsiveContainer>

                {/* Center text */}
                <div className="absolute top-1/2 left-1/2 transform -translate-x-1/2 -translate-y-1/2 text-center">
                    <p className={cn(
                        "text-3xl font-bold",
                        utilization > 100 ? "text-red-500" :
                            utilization > 80 ? "text-amber-500" :
                                isDark ? "text-white" : "text-gray-900"
                    )}>
                        {utilization}%
                    </p>
                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                        Utilized
                    </p>
                </div>
            </div>

            {/* Legend */}
            <div className="grid grid-cols-2 gap-2 mt-4">
                {chartData.slice(0, 6).map((item, index) => (
                    <div key={index} className="flex items-center gap-2">
                        <div
                            className="w-3 h-3 rounded-full flex-shrink-0"
                            style={{ backgroundColor: item.color }}
                        />
                        <span className={cn(
                            "text-sm truncate",
                            isDark ? "text-gray-400" : "text-gray-600"
                        )}>
                            {item.name}
                        </span>
                    </div>
                ))}
                {chartData.length > 6 && (
                    <div className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-400")}>
                        +{chartData.length - 6} more
                    </div>
                )}
            </div>
        </div>
    );
}

export default BudgetUtilizationDonut;
