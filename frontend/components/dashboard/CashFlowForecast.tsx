"use client";

import React, { useState, useMemo, useEffect } from "react";
import { TrendingUp, TrendingDown, Sparkles, ChevronRight, DollarSign, Calendar, Target, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useRouter } from "next/navigation";
import {
    ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid, ReferenceLine
} from "recharts";
import { motion } from "framer-motion";
import { dashboardApi } from "@/lib/api-client";

interface ForecastDataPoint {
    month: string;
    actual?: number;
    forecast?: number;
    lowerBound?: number;
    upperBound?: number;
    isProjection?: boolean;
}

interface CashFlowForecastProps {
    isDark?: boolean;
    historicalData?: { month: string; income: number; expense: number }[];
}

// Generate forecast based on historical data
function generateForecast(
    historicalData: { month: string; income: number; expense: number }[]
): ForecastDataPoint[] {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const now = new Date();
    const currentMonthIndex = now.getMonth();

    if (!historicalData || historicalData.length === 0) {
        return [];
    }

    // Calculate average net cash flow from historical data
    const historicalNet = historicalData.map(d => d.income - d.expense);
    const avgNet = historicalNet.length > 0
        ? historicalNet.reduce((a, b) => a + b, 0) / historicalNet.length
        : 50000;

    // Calculate trend (simple linear regression)
    let trend = 0;
    if (historicalNet.length > 1) {
        const n = historicalNet.length;
        const sumX = (n * (n - 1)) / 2;
        const sumY = historicalNet.reduce((a, b) => a + b, 0);
        const sumXY = historicalNet.reduce((sum, y, i) => sum + i * y, 0);
        const sumX2 = historicalNet.reduce((sum, _, i) => sum + i * i, 0);
        trend = (n * sumXY - sumX * sumY) / (n * sumX2 - sumX * sumX) || 0;
    }

    const result: ForecastDataPoint[] = [];

    // Add historical months (last 3)
    const startMonth = Math.max(0, historicalData.length - 3);
    for (let i = startMonth; i < historicalData.length; i++) {
        const d = historicalData[i];
        result.push({
            month: d.month,
            actual: d.income - d.expense,
            isProjection: false
        });
    }

    // Generate 4 months of forecast
    let lastValue = historicalNet.length > 0 ? historicalNet[historicalNet.length - 1] : avgNet;
    const currentMonthName = months[currentMonthIndex];

    // Bridge point: Add the current month to the forecast as well, starting from the last actual value
    // this ensures the lines connect in Recharts
    result.push({
        month: currentMonthName,
        forecast: Math.round(lastValue),
        lowerBound: Math.round(lastValue),
        upperBound: Math.round(lastValue),
        isProjection: true
    });

    for (let i = 1; i <= 4; i++) {
        const forecastMonth = months[(currentMonthIndex + i) % 12];
        const forecastValue = lastValue + trend * i;
        const variance = Math.abs(forecastValue) * 0.15;

        result.push({
            month: forecastMonth,
            forecast: Math.round(forecastValue),
            lowerBound: Math.round(forecastValue - variance),
            upperBound: Math.round(forecastValue + variance),
            isProjection: true
        });

        lastValue = forecastValue;
    }

    return result;
}

function formatValue(value: number): string {
    const absValue = Math.abs(value);
    if (absValue >= 10000000) return `${(value / 10000000).toFixed(1)} Cr`;
    if (absValue >= 100000) return `${(value / 100000).toFixed(1)} L`;
    if (absValue >= 1000) return `${(value / 1000).toFixed(0)} K`;
    return value.toString();
}

function formatINR(value: number): string {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(value);
}

export function CashFlowForecast({ isDark = false, historicalData }: CashFlowForecastProps) {
    const router = useRouter();
    const [apiData, setApiData] = useState<{ month: string; income: number; expense: number }[]>([]);
    const [loading, setLoading] = useState(!historicalData);

    useEffect(() => {
        if (historicalData && historicalData.length > 0) {
            return;
        }

        const fetchCashFlow = async () => {
            try {
                setLoading(true);
                const response = await dashboardApi.getCashFlow();
                if (response.data?.success && response.data?.data) {
                    const data = response.data.data;
                    if (Array.isArray(data)) {
                        setApiData(data);
                    } else if (data.monthlyData) {
                        setApiData(data.monthlyData);
                    }
                }
            } catch (error) {
                console.error("Failed to fetch cash flow:", error);
            } finally {
                setLoading(false);
            }
        };

        fetchCashFlow();
    }, [historicalData]);

    const data = (historicalData && historicalData.length > 0) ? historicalData : apiData;
    const forecastData = useMemo(() => generateForecast(data), [data]);

    // Calculate insights with proper precision
    const actualPoints = forecastData.filter(d => !d.isProjection && d.actual !== undefined);
    const forecastPoints = forecastData.filter(d => d.isProjection && d.forecast !== undefined);

    const lastActual = actualPoints.length > 0 ? actualPoints[actualPoints.length - 1].actual || 0 : 0;
    const firstForecast = forecastPoints.length > 0 ? forecastPoints[0].forecast || 0 : 0;
    const finalForecast = forecastPoints.length > 0 ? forecastPoints[forecastPoints.length - 1].forecast || 0 : 0;

    // Calculate total projected cash flow over forecast period
    const totalProjectedCashFlow = forecastPoints.reduce((sum, d) => sum + (d.forecast || 0), 0);

    // Better trend percentage calculation
    const trendDirection = finalForecast >= lastActual ? "up" : "down";
    const trendPercent = lastActual !== 0
        ? Math.abs(((finalForecast - lastActual) / Math.abs(lastActual)) * 100)
        : (finalForecast > 0 ? 100 : 0);

    const hasNegativeMonth = forecastData.some(d => (d.forecast || d.actual || 0) < 0);

    // Average monthly forecast
    const avgMonthlyForecast = forecastPoints.length > 0 ? totalProjectedCashFlow / forecastPoints.length : 0;

    // Confidence score (mock for now - could be based on data variance)
    const confidenceScore = Math.min(95, 70 + (data.length * 5));

    if (loading) {
        return (
            <div className={`p-6 rounded-2xl border backdrop-blur-sm ${isDark ? "bg-[#232629]/80 border-[#2d3136]" : "bg-white/80 border-gray-200"}`}>
                <div className="animate-pulse space-y-4">
                    <div className="flex items-center gap-3">
                        <div className={`w-12 h-12 rounded-xl ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                        <div className={`h-6 w-48 rounded ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                    </div>
                    <div className="grid grid-cols-3 gap-4">
                        {[1, 2, 3].map(i => (
                            <div key={i} className={`h-20 rounded-xl ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                        ))}
                    </div>
                    <div className={`h-48 rounded-xl ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                </div>
            </div>
        );
    }

    if (forecastData.length === 0) {
        return (
            <div className={`p-6 rounded-2xl border backdrop-blur-sm ${isDark ? "bg-[#232629]/80 border-[#2d3136]" : "bg-white/80 border-gray-200"}`}>
                <div className="flex items-center gap-3 mb-4">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-purple-500/25">
                        <Sparkles className="w-5 h-5 text-white" />
                    </div>
                    <h3 className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>AI Cash Flow Forecast</h3>
                </div>
                <div className={`text-center py-12 ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                    <Sparkles className="w-12 h-12 mx-auto mb-3 opacity-50" />
                    <p className="text-sm font-medium">Not enough data for forecast</p>
                    <p className="text-xs mt-1">Add more transactions to generate predictions</p>
                </div>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className={`p-6 rounded-2xl border backdrop-blur-sm ${isDark ? "bg-[#232629]/80 border-[#2d3136]" : "bg-white/80 border-gray-200"} shadow-xl`}
        >
            {/* Header */}
            <div className="flex items-center justify-between mb-3">
                <div className="flex items-center gap-3">
                    <div className="p-3 rounded-xl bg-gradient-to-br from-violet-500 to-purple-600 shadow-lg shadow-purple-500/25">
                        <Sparkles className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h3 className={`text-lg font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>AI Cash Flow Forecast</h3>
                        <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>Next 4 months prediction • {confidenceScore}% confidence</p>
                    </div>
                </div>
                <Badge className={`px-3 py-1.5 text-sm font-semibold ${trendDirection === "up" ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/30" : "bg-red-500/20 text-red-500 border-red-500/30"}`}>
                    {trendDirection === "up" ? <TrendingUp className="w-4 h-4 mr-1.5" /> : <TrendingDown className="w-4 h-4 mr-1.5" />}
                    {trendPercent.toFixed(1)}% {trendDirection}
                </Badge>
            </div>

            {/* Summary Metrics */}
            <div className="grid grid-cols-3 gap-2 mb-2">
                <div className={`p-4 rounded-xl ${isDark ? "bg-[#1a1d21]" : "bg-gradient-to-br from-blue-50 to-indigo-50"} border ${isDark ? "border-[#2d3136]" : "border-blue-100"}`}>
                    <div className="flex items-center gap-2 mb-2">
                        <Target className={`w-4 h-4 ${isDark ? "text-blue-400" : "text-blue-500"}`} />
                        <span className={`text-xs font-medium ${isDark ? "text-gray-400" : "text-gray-500"}`}>Projected Total</span>
                    </div>
                    <p className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{formatINR(totalProjectedCashFlow)}</p>
                    <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>over 4 months</p>
                </div>

                <div className={`p-4 rounded-xl ${isDark ? "bg-[#1a1d21]" : "bg-gradient-to-br from-green-50 to-emerald-50"} border ${isDark ? "border-[#2d3136]" : "border-green-100"}`}>
                    <div className="flex items-center gap-2 mb-2">
                        <Calendar className={`w-4 h-4 ${isDark ? "text-emerald-400" : "text-emerald-500"}`} />
                        <span className={`text-xs font-medium ${isDark ? "text-gray-400" : "text-gray-500"}`}>Avg Monthly</span>
                    </div>
                    <p className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{formatINR(avgMonthlyForecast)}</p>
                    <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>per month avg</p>
                </div>

                <div className={`p-4 rounded-xl ${isDark ? "bg-[#1a1d21]" : "bg-gradient-to-br from-purple-50 to-violet-50"} border ${isDark ? "border-[#2d3136]" : "border-purple-100"}`}>
                    <div className="flex items-center gap-2 mb-2">
                        <Zap className={`w-4 h-4 ${isDark ? "text-purple-400" : "text-purple-500"}`} />
                        <span className={`text-xs font-medium ${isDark ? "text-gray-400" : "text-gray-500"}`}>End of Period</span>
                    </div>
                    <p className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>{formatINR(finalForecast)}</p>
                    <p className={`text-xs ${hasNegativeMonth ? "text-amber-500" : isDark ? "text-gray-500" : "text-gray-400"}`}>
                        {hasNegativeMonth ? "⚠️ Risk detected" : "projected net"}
                    </p>
                </div>
            </div>

            {/* Chart */}
            <div className={`h-52 p-4 rounded-xl ${isDark ? "bg-[#1a1d21]" : "bg-gray-50/50"}`}>
                <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={forecastData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                        <defs>
                            <linearGradient id="actualGradForecast" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#3b82f6" stopOpacity={0.4} />
                                <stop offset="100%" stopColor="#3b82f6" stopOpacity={0} />
                            </linearGradient>
                            <linearGradient id="forecastGrad" x1="0" y1="0" x2="0" y2="1">
                                <stop offset="0%" stopColor="#8b5cf6" stopOpacity={0.4} />
                                <stop offset="100%" stopColor="#8b5cf6" stopOpacity={0} />
                            </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? "#2d3136" : "#e5e7eb"} vertical={false} />
                        <XAxis
                            dataKey="month"
                            tick={{ fontSize: 11, fill: isDark ? "#9ca3af" : "#6b7280" }}
                            axisLine={false}
                            tickLine={false}
                        />
                        <YAxis
                            tick={{ fontSize: 10, fill: isDark ? "#9ca3af" : "#6b7280" }}
                            axisLine={false}
                            tickLine={false}
                            tickFormatter={(v) => `₹${formatValue(v)}`}
                            width={60}
                        />
                        <Tooltip
                            contentStyle={{
                                backgroundColor: isDark ? "#232629" : "#fff",
                                border: "none",
                                borderRadius: "12px",
                                boxShadow: "0 8px 24px rgba(0,0,0,0.2)"
                            }}
                            formatter={(value: number, name: string) => [
                                formatINR(value),
                                name === "actual" ? "Actual" : name === "forecast" ? "AI Forecast" : name
                            ]}
                        />
                        <ReferenceLine y={0} stroke={isDark ? "#4b5563" : "#d1d5db"} strokeDasharray="3 3" />

                        <Area
                            type="monotone"
                            dataKey="actual"
                            stroke="#3b82f6"
                            strokeWidth={3}
                            fill="url(#actualGradForecast)"
                            dot={{ fill: "#3b82f6", strokeWidth: 0, r: 5 }}
                        />

                        <Area
                            type="monotone"
                            dataKey="forecast"
                            stroke="#8b5cf6"
                            strokeWidth={3}
                            strokeDasharray="8 4"
                            fill="url(#forecastGrad)"
                            dot={{ fill: "#8b5cf6", strokeWidth: 2, stroke: "#fff", r: 5 }}
                        />
                    </AreaChart>
                </ResponsiveContainer>
            </div>

            {/* Legend */}
            <div className="flex items-center justify-center gap-8 mt-4">
                <div className="flex items-center gap-2">
                    <div className="w-4 h-1 bg-blue-500 rounded-full" />
                    <span className={`text-xs font-medium ${isDark ? "text-gray-400" : "text-gray-500"}`}>Actual</span>
                </div>
                <div className="flex items-center gap-2">
                    <div className="w-4 h-1 bg-purple-500 rounded-full" style={{ backgroundImage: "repeating-linear-gradient(90deg, #8b5cf6, #8b5cf6 4px, transparent 4px, transparent 8px)" }} />
                    <span className={`text-xs font-medium ${isDark ? "text-gray-400" : "text-gray-500"}`}>AI Forecast</span>
                </div>
            </div>

            {/* AI Insights */}
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.3 }}
                className={`mt-5 p-4 rounded-xl border-l-4 ${hasNegativeMonth
                    ? `${isDark ? "bg-amber-500/10 border-amber-500" : "bg-amber-50 border-amber-500"}`
                    : trendDirection === "up"
                        ? `${isDark ? "bg-emerald-500/10 border-emerald-500" : "bg-emerald-50 border-emerald-500"}`
                        : `${isDark ? "bg-blue-500/10 border-blue-500" : "bg-blue-50 border-blue-500"}`
                    }`}
            >
                <div className="flex items-start gap-3">
                    <Sparkles className={`w-5 h-5 mt-0.5 ${hasNegativeMonth ? "text-amber-500" : trendDirection === "up" ? "text-emerald-500" : "text-blue-500"
                        }`} />
                    <div>
                        <p className={`text-sm font-medium mb-1 ${isDark ? "text-white" : "text-gray-900"}`}>
                            {hasNegativeMonth ? "⚠️ Cash Flow Alert" : trendDirection === "up" ? "📈 Growth Detected" : "💡 Steady State"}
                        </p>
                        <p className={`text-sm ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                            {hasNegativeMonth
                                ? "Projected cash flow may turn negative. Consider accelerating receivables or reducing expenses to maintain liquidity."
                                : trendDirection === "up"
                                    ? `Your cash flow is projected to grow by ${trendPercent.toFixed(1)}% over the next 4 months, reaching ${formatINR(finalForecast)}. Great momentum!`
                                    : "Cash flow remains stable. Focus on optimizing receivables turnover to improve cash position."
                            }
                        </p>
                    </div>
                </div>
            </motion.div>

            {/* Footer */}
            <div className={`mt-4 pt-4 border-t flex items-center justify-between ${isDark ? "border-[#3d4148]" : "border-gray-200"}`}>
                <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full bg-gradient-to-r from-violet-500 to-purple-500 animate-pulse" />
                    <span className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                        Powered by Accula AI
                    </span>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    className={`h-8 text-xs font-medium ${isDark ? "text-purple-400 hover:bg-purple-500/10" : "text-purple-600 hover:bg-purple-50"}`}
                    onClick={() => router.push('/reports')}
                >
                    View Full Report <ChevronRight className="w-4 h-4 ml-1" />
                </Button>
            </div>
        </motion.div>
    );
}
