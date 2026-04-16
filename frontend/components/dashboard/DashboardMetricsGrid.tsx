'use client';

import React, { useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import {
    TrendingUp,
    TrendingDown,
    Wallet,
    ArrowUpRight,
    ArrowDownRight,
} from 'lucide-react';
import { motion } from 'framer-motion';

interface MetricCardProps {
    label: string;
    value: number;
    icon: React.ElementType;
    color: string;
    trend?: number;
    sparklineData?: number[]; // NEW: Mini trend data points
    isDark?: boolean;
    loading?: boolean;
}

interface DashboardMetricsGridProps {
    metrics: Array<{
        label: string;
        value: number;
        icon: React.ElementType;
        color: string;
        trend?: number;
        sparklineData?: number[]; // NEW: Mini trend data points
    }>;
    isDark?: boolean;
    loading?: boolean;
}

// Animated number component
const AnimatedValue: React.FC<{ value: number; isDark: boolean }> = ({ value, isDark }) => {
    const [displayValue, setDisplayValue] = useState(0);

    useEffect(() => {
        const duration = 800;
        const steps = 25;
        const increment = value / steps;
        let current = 0;

        const timer = setInterval(() => {
            current += increment;
            if (current >= value) {
                setDisplayValue(value);
                clearInterval(timer);
            } else {
                setDisplayValue(Math.floor(current));
            }
        }, duration / steps);

        return () => clearInterval(timer);
    }, [value]);

    const formatCurrency = (val: number) => {
        if (val >= 10000000) return `₹${(val / 10000000).toFixed(2)} Cr`;
        if (val >= 100000) return `₹${(val / 100000).toFixed(2)} L`;
        if (val >= 1000) return `₹${(val / 1000).toFixed(1)}K`;
        return `₹${val.toLocaleString('en-IN')}`;
    };

    return (
        <span className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
            {formatCurrency(displayValue)}
        </span>
    );
};

// Mini Sparkline SVG Component - lightweight trend visualization
const MiniSparkline: React.FC<{ data: number[]; color: string; isDark: boolean }> = ({ data, color, isDark }) => {
    if (!data || data.length < 2) return null;

    const height = 24;
    const width = 60;
    const padding = 2;

    const min = Math.min(...data);
    const max = Math.max(...data);
    const range = max - min || 1;

    const points = data.map((value, index) => {
        const x = padding + (index / (data.length - 1)) * (width - 2 * padding);
        const y = height - padding - ((value - min) / range) * (height - 2 * padding);
        return `${x},${y}`;
    }).join(' ');

    const colorMap: Record<string, string> = {
        emerald: '#10b981',
        green: '#22c55e',
        blue: '#3b82f6',
        purple: '#a855f7',
        amber: '#f59e0b',
        red: '#ef4444',
    };
    const strokeColor = colorMap[color] || colorMap.blue;

    return (
        <svg width={width} height={height} className="shrink-0">
            <defs>
                <linearGradient id={`sparkGrad-${color}`} x1="0%" y1="0%" x2="0%" y2="100%">
                    <stop offset="0%" stopColor={strokeColor} stopOpacity="0.3" />
                    <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
                </linearGradient>
            </defs>
            <polygon
                points={`${padding},${height - padding} ${points} ${width - padding},${height - padding}`}
                fill={`url(#sparkGrad-${color})`}
            />
            <polyline
                points={points}
                fill="none"
                stroke={strokeColor}
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
        </svg>
    );
};

// Skeleton card
const MetricCardSkeleton: React.FC<{ isDark: boolean }> = ({ isDark }) => (
    <div className={`p-6 rounded-2xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
        <div className="animate-pulse">
            <div className="flex items-start justify-between">
                <div className="flex-1">
                    <div className={`h-4 w-24 rounded mb-3 ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                    <div className={`h-8 w-32 rounded mb-2 ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                    <div className={`h-3 w-20 rounded ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                </div>
                <div className={`w-12 h-12 rounded-xl ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
            </div>
        </div>
    </div>
);

const MetricCard: React.FC<MetricCardProps> = ({
    label,
    value,
    icon: Icon,
    color,
    trend,
    sparklineData,
    isDark,
    loading,
}) => {
    if (loading) {
        return <MetricCardSkeleton isDark={isDark || false} />;
    }

    const colorClasses: Record<string, { gradient: string; bg: string }> = {
        emerald: { gradient: 'from-emerald-500 to-emerald-600', bg: 'bg-emerald-500/10' },
        green: { gradient: 'from-green-500 to-green-600', bg: 'bg-green-500/10' },
        red: { gradient: 'from-red-500 to-red-600', bg: 'bg-red-500/10' },
        blue: { gradient: 'from-blue-500 to-blue-600', bg: 'bg-blue-500/10' },
        violet: { gradient: 'from-violet-500 to-violet-600', bg: 'bg-violet-500/10' },
        purple: { gradient: 'from-purple-500 to-purple-600', bg: 'bg-purple-500/10' },
        amber: { gradient: 'from-amber-500 to-amber-600', bg: 'bg-amber-500/10' },
        orange: { gradient: 'from-orange-500 to-orange-600', bg: 'bg-orange-500/10' },
    };

    const colorStyle = colorClasses[color] || colorClasses.blue;

    return (
        <motion.div
            whileHover={{ y: -4, scale: 1.02 }}
            transition={{ type: "spring", stiffness: 300 }}
        >
            <Card
                className={`overflow-hidden border-0 rounded-2xl transition-all duration-300 hover:shadow-xl ${isDark
                    ? 'bg-[#232629] shadow-[0_4px_20px_0_rgba(0,0,0,0.25)]'
                    : 'bg-white shadow-[0_4px_20px_0_rgba(0,0,0,0.06)]'
                    }`}
            >
                <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                        <div className="flex-1">
                            <p className={`text-xs font-medium uppercase tracking-wider mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                {label}
                            </p>
                            <div className="mb-1">
                                <AnimatedValue value={value} isDark={isDark || false} />
                            </div>
                            {trend !== undefined && (
                                <div className="flex items-center gap-1.5">
                                    <div className={`flex items-center gap-0.5 px-1.5 py-0.5 rounded-full ${trend >= 0 ? 'bg-emerald-500/10' : 'bg-red-500/10'
                                        }`}>
                                        {trend >= 0 ? (
                                            <ArrowUpRight className="w-3 h-3 text-emerald-500" />
                                        ) : (
                                            <ArrowDownRight className="w-3 h-3 text-red-500" />
                                        )}
                                        <span className={`text-xs font-semibold ${trend >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                            {trend >= 0 ? '+' : ''}{trend.toFixed(1)}%
                                        </span>
                                    </div>
                                    <span className={`text-[10px] ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                        vs last month
                                    </span>
                                </div>
                            )}
                        </div>
                        {/* Sparkline + Icon Column */}
                        <div className="flex flex-col items-end gap-2">
                            {sparklineData && sparklineData.length > 1 && (
                                <MiniSparkline data={sparklineData} color={color} isDark={isDark || false} />
                            )}
                            <motion.div
                                whileHover={{ rotate: 5, scale: 1.1 }}
                                className={`p-3 rounded-xl bg-gradient-to-br ${colorStyle.gradient}`}
                            >
                                <Icon className="w-5 h-5 text-white" />
                            </motion.div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        </motion.div>
    );
};

/**
 * Dashboard Metrics Grid Component
 * Displays key financial metrics in a modern grid layout with animations
 */
export default function DashboardMetricsGrid({
    metrics,
    isDark = false,
    loading = false,
}: DashboardMetricsGridProps) {
    if (loading) {
        return (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((i) => (
                    <MetricCardSkeleton key={i} isDark={isDark} />
                ))}
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {metrics.map((metric, index) => (
                <motion.div
                    key={metric.label}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: index * 0.1, duration: 0.4 }}
                >
                    <MetricCard {...metric} isDark={isDark} />
                </motion.div>
            ))}
        </div>
    );
}
