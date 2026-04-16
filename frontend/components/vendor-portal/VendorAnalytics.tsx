'use client';

import { useTheme } from '@/contexts/theme-context';
import { cn } from '@/lib/utils';
import {
    AreaChart, Area, BarChart, Bar, PieChart, Pie, Cell,
    XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer
} from 'recharts';

interface POTrendData {
    month: string;
    count: number;
    amount: number;
}

interface POStatusData {
    name: string;
    value: number;
    color: string;
}

interface VendorAnalyticsProps {
    poTrendData: POTrendData[];
    poStatusData: POStatusData[];
    totalPOs: number;
    totalAmount: number;
}

export function VendorAnalytics({ poTrendData, poStatusData, totalPOs, totalAmount }: VendorAnalyticsProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const formatCurrency = (value: number) =>
        new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            notation: 'compact',
            maximumFractionDigits: 1
        }).format(value);

    const chartColors = {
        primary: '#10b981',
        secondary: '#6366f1',
        accent: '#f59e0b',
        grid: isDark ? '#2d3136' : '#e5e7eb',
        text: isDark ? '#9ca3af' : '#6b7280',
        background: isDark ? '#232629' : '#ffffff'
    };

    const statusColors = [
        '#10b981', // green - approved/completed
        '#f59e0b', // amber - pending
        '#6366f1', // indigo - in review
        '#ef4444', // red - rejected
    ];

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* PO Activity Trend */}
            <div className={cn(
                "p-5 rounded-xl border",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            PO Activity Trend
                        </h3>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            Last 6 months
                        </p>
                    </div>
                    <div className="text-right">
                        <p className={`text-2xl font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                            {totalPOs}
                        </p>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            Total POs
                        </p>
                    </div>
                </div>

                <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={poTrendData}>
                            <defs>
                                <linearGradient id="colorAmount" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="5%" stopColor={chartColors.primary} stopOpacity={0.3} />
                                    <stop offset="95%" stopColor={chartColors.primary} stopOpacity={0} />
                                </linearGradient>
                            </defs>
                            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                            <XAxis
                                dataKey="month"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: chartColors.text, fontSize: 12 }}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: chartColors.text, fontSize: 12 }}
                                tickFormatter={(value) => `₹${(value / 1000).toFixed(0)}k`}
                            />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: chartColors.background,
                                    border: `1px solid ${chartColors.grid}`,
                                    borderRadius: '8px',
                                    boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.1)'
                                }}
                                labelStyle={{ color: isDark ? '#fff' : '#111' }}
                                formatter={(value: number, name: string) => [
                                    name === 'amount' ? formatCurrency(value) : value,
                                    name === 'amount' ? 'Amount' : 'Count'
                                ]}
                            />
                            <Area
                                type="monotone"
                                dataKey="amount"
                                stroke={chartColors.primary}
                                strokeWidth={2}
                                fillOpacity={1}
                                fill="url(#colorAmount)"
                            />
                        </AreaChart>
                    </ResponsiveContainer>
                </div>
            </div>

            {/* PO Status Breakdown */}
            <div className={cn(
                "p-5 rounded-xl border",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            PO Status Breakdown
                        </h3>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            Current distribution
                        </p>
                    </div>
                    <div className="text-right">
                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            {formatCurrency(totalAmount)}
                        </p>
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                            Total Value
                        </p>
                    </div>
                </div>

                <div className="h-64 flex items-center">
                    <div className="w-1/2 h-full">
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={poStatusData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={50}
                                    outerRadius={80}
                                    paddingAngle={4}
                                    dataKey="value"
                                >
                                    {poStatusData.map((entry, index) => (
                                        <Cell
                                            key={`cell-${index}`}
                                            fill={entry.color || statusColors[index % statusColors.length]}
                                            strokeWidth={0}
                                        />
                                    ))}
                                </Pie>
                                <Tooltip
                                    contentStyle={{
                                        backgroundColor: chartColors.background,
                                        border: `1px solid ${chartColors.grid}`,
                                        borderRadius: '8px'
                                    }}
                                    formatter={(value: number) => [value, 'POs']}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    </div>
                    <div className="w-1/2 pl-4 space-y-2">
                        {poStatusData.map((item, index) => (
                            <div key={index} className="flex items-center gap-2">
                                <div
                                    className="w-3 h-3 rounded-full"
                                    style={{ backgroundColor: item.color || statusColors[index % statusColors.length] }}
                                />
                                <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                    {item.name}
                                </span>
                                <span className={`text-sm font-medium ml-auto ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    {item.value}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* Monthly Comparison */}
            <div className={cn(
                "p-5 rounded-xl border lg:col-span-2",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <div className="mb-4">
                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        Monthly PO Count
                    </h3>
                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                        Number of purchase orders per month
                    </p>
                </div>

                <div className="h-48">
                    <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={poTrendData} barSize={32}>
                            <CartesianGrid strokeDasharray="3 3" stroke={chartColors.grid} vertical={false} />
                            <XAxis
                                dataKey="month"
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: chartColors.text, fontSize: 12 }}
                            />
                            <YAxis
                                axisLine={false}
                                tickLine={false}
                                tick={{ fill: chartColors.text, fontSize: 12 }}
                            />
                            <Tooltip
                                contentStyle={{
                                    backgroundColor: chartColors.background,
                                    border: `1px solid ${chartColors.grid}`,
                                    borderRadius: '8px'
                                }}
                                cursor={{ fill: isDark ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.05)' }}
                            />
                            <Bar
                                dataKey="count"
                                fill={chartColors.secondary}
                                radius={[4, 4, 0, 0]}
                            />
                        </BarChart>
                    </ResponsiveContainer>
                </div>
            </div>
        </div>
    );
}
