'use client';

import { useTheme } from '@/contexts/theme-context';
import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
    PieChart, Pie, Cell, Legend
} from 'recharts';
import { cn } from '@/lib/utils';

interface PaymentTrendData {
    month: string;
    amount: number;
    count: number;
}

interface InvoiceStatusData {
    status: string;
    count: number;
    value: number;
}

interface CustomerAnalyticsProps {
    paymentTrend?: PaymentTrendData[];
    invoiceStatus?: InvoiceStatusData[];
}

const STATUS_COLORS: Record<string, string> = {
    Paid: '#22c55e',
    'Partially Paid': '#3b82f6',
    Unpaid: '#f59e0b',
    Overdue: '#ef4444',
    Draft: '#6b7280',
};

const formatCurrency = (amount: number) => {
    if (amount >= 100000) {
        return `₹${(amount / 100000).toFixed(1)}L`;
    }
    if (amount >= 1000) {
        return `₹${(amount / 1000).toFixed(1)}K`;
    }
    return `₹${amount}`;
};

export function CustomerAnalytics({ paymentTrend = [], invoiceStatus = [] }: CustomerAnalyticsProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const trendData = paymentTrend;
    const statusData = invoiceStatus;

    const CustomTooltip = ({ active, payload, label }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className={cn(
                    "px-3 py-2 rounded-lg shadow-lg border text-sm",
                    isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'bg-white border-gray-200 text-gray-900'
                )}>
                    <p className="font-medium">{label}</p>
                    <p className="text-green-500">
                        {formatCurrency(payload[0].value)}
                    </p>
                </div>
            );
        }
        return null;
    };

    const PieTooltip = ({ active, payload }: any) => {
        if (active && payload && payload.length) {
            return (
                <div className={cn(
                    "px-3 py-2 rounded-lg shadow-lg border text-sm",
                    isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'bg-white border-gray-200 text-gray-900'
                )}>
                    <p className="font-medium">{payload[0].name}</p>
                    <p>{payload[0].value} invoices</p>
                    <p className="text-gray-400">{formatCurrency(payload[0].payload.value)}</p>
                </div>
            );
        }
        return null;
    };

    return (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Payment Trend */}
            <div className={cn(
                "p-5 rounded-xl border",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <h3 className={`text-sm font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                    Payment Activity
                </h3>
                <div className="h-48">
                    {trendData.length > 0 && trendData.some(d => d.amount > 0) ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={trendData}>
                                <defs>
                                    <linearGradient id="paymentGradient" x1="0" y1="0" x2="0" y2="1">
                                        <stop offset="5%" stopColor="#22c55e" stopOpacity={0.3} />
                                        <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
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
                                    dataKey="amount"
                                    stroke="#22c55e"
                                    strokeWidth={2}
                                    fill="url(#paymentGradient)"
                                    activeDot={{ r: 4, fill: '#22c55e' }}
                                />
                            </AreaChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
                            <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>No payment activity yet</p>
                        </div>
                    )}
                </div>
            </div>

            {/* Invoice Status */}
            <div className={cn(
                "p-5 rounded-xl border",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <h3 className={`text-sm font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                    Invoice Status
                </h3>
                <div className="h-48">
                    {statusData.length > 0 ? (
                        <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                                <Pie
                                    data={statusData}
                                    cx="50%"
                                    cy="50%"
                                    innerRadius={45}
                                    outerRadius={65}
                                    paddingAngle={3}
                                    dataKey="count"
                                    nameKey="status"
                                >
                                    {statusData.map((entry, index) => (
                                        <Cell
                                            key={`cell-${index}`}
                                            fill={STATUS_COLORS[entry.status] || '#6b7280'}
                                        />
                                    ))}
                                </Pie>
                                <Tooltip content={<PieTooltip />} />
                                <Legend
                                    layout="vertical"
                                    align="right"
                                    verticalAlign="middle"
                                    iconType="circle"
                                    iconSize={8}
                                    formatter={(value) => (
                                        <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                            {value}
                                        </span>
                                    )}
                                />
                            </PieChart>
                        </ResponsiveContainer>
                    ) : (
                        <div className="h-full flex flex-col items-center justify-center text-center opacity-50">
                            <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>No invoices found</p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
