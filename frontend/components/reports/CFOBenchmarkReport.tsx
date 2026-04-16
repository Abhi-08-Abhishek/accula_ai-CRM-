"use client";

import React, { useState, useEffect } from "react";
import {
    TrendingUp, TrendingDown, Target, Zap,
    ShieldCheck, ArrowRight, Download,
    Activity, Info
} from "lucide-react";
import { reportApi } from "@/lib/api-client";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

interface Benchmark {
    metric: string;
    value: string;
    target: string;
    status: 'Good' | 'Caution' | 'Critical' | 'N/A';
    insight: string;
}

interface ActionItem {
    priority: 'Critical' | 'High' | 'Medium' | 'Low';
    task: string;
    description: string;
}

interface CFOData {
    companyId: string;
    generatedAt: string;
    totalCash: number;
    runway: string;
    avgMonthlyBurn: number;
    avgMonthlyIncome: number;
    benchmarks: Benchmark[];
    healthScore: number;
    liquidity: string;
    actionItems: ActionItem[];
}

interface CFOBenchmarkReportProps {
    isDark: boolean;
}

export function CFOBenchmarkReport({ isDark }: CFOBenchmarkReportProps) {
    const [data, setData] = useState<CFOData | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const fetchData = async () => {
            try {
                const res = await reportApi.getCFOBenchmarks();
                if (res.data?.success) {
                    setData(res.data.data);
                }
            } catch (error) {
                console.error("Failed to fetch CFO benchmarks:", error);
            } finally {
                setLoading(false);
            }
        };
        fetchData();
    }, []);

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount);
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-indigo-600"></div>
            </div>
        );
    }

    if (!data) return <div className="p-8 text-center text-gray-500">Failed to load strategic benchmarks.</div>;

    return (
        <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-700">
            {/* Top Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                <div className={cn(
                    "p-6 rounded-2xl border relative overflow-hidden group",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-100 shadow-sm"
                )}>
                    <p className="text-xs font-bold text-gray-500 mb-1 uppercase tracking-tight">Total Liquidity</p>
                    <h3 className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{formatCurrency(data.totalCash)}</h3>
                    <div className="mt-4 flex items-center gap-2 text-blue-500 font-bold text-[10px] uppercase">
                        <Zap className="w-3 h-3" />
                        {data.liquidity} Status
                    </div>
                </div>

                <div className={cn(
                    "p-6 rounded-2xl border relative overflow-hidden group",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-100 shadow-sm"
                )}>
                    <p className="text-xs font-bold text-gray-500 mb-1 uppercase tracking-tight">Cash Runway</p>
                    <h3 className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{data.runway} Months</h3>
                    <div className="mt-4 flex items-center gap-2 text-emerald-500 font-bold text-[10px] uppercase">
                        Operational Survival
                    </div>
                </div>

                <div className={cn(
                    "p-6 rounded-2xl border relative overflow-hidden group",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-100 shadow-sm"
                )}>
                    <p className="text-xs font-bold text-gray-500 mb-1 uppercase tracking-tight">Avg Monthly Burn</p>
                    <h3 className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{formatCurrency(data.avgMonthlyBurn)}</h3>
                    <div className="mt-4 flex items-center gap-2 text-rose-500 font-bold text-[10px] uppercase">
                        <TrendingDown className="w-3 h-3" />
                        OpEx Velocity
                    </div>
                </div>

                <div className={cn(
                    "p-6 rounded-2xl border relative overflow-hidden group",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-100 shadow-sm"
                )}>
                    <p className="text-xs font-bold text-gray-500 mb-1 uppercase tracking-tight">Health Score</p>
                    <h3 className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{data.healthScore}%</h3>
                    <div className="mt-4 flex items-center gap-2 text-amber-500 font-bold text-[10px] uppercase">
                        Overall Efficiency
                    </div>
                </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Benchmarks List */}
                <div className="lg:col-span-2 space-y-6">
                    <div className={cn(
                        "rounded-2xl border overflow-hidden",
                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-100 shadow-sm"
                    )}>
                        <div className="px-8 py-6 border-b border-gray-50 dark:border-[#2d3136] flex items-center justify-between">
                            <h2 className={cn("text-lg font-bold flex items-center gap-2", isDark ? "text-white" : "text-gray-900")}>
                                <Target className="w-5 h-5 text-indigo-500" />
                                Strategic Benchmarks
                            </h2>
                            <div className="flex gap-2">
                                <button className="p-2 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg transition-colors">
                                    <Download className="w-4 h-4 text-gray-400" />
                                </button>
                            </div>
                        </div>
                        <div className="divide-y divide-gray-50 dark:divide-[#2d3136]">
                            {data.benchmarks.map((b, idx) => (
                                <motion.div
                                    key={idx}
                                    initial={{ opacity: 0 }}
                                    animate={{ opacity: 1 }}
                                    transition={{ delay: idx * 0.1 }}
                                    className="p-8 group hover:bg-gray-50/50 dark:hover:bg-gray-800/20 transition-all"
                                >
                                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
                                        <div className="flex-1">
                                            <div className="flex items-center gap-3 mb-2">
                                                <h4 className={cn("font-bold", isDark ? "text-white group-hover:text-blue-400" : "text-gray-900 group-hover:text-blue-600")}>
                                                    {b.metric}
                                                </h4>
                                                <span className={`text-[9px] uppercase font-bold px-2 py-0.5 rounded-md ${b.status === 'Good' ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400' :
                                                        b.status === 'Caution' ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400' :
                                                            'bg-rose-100 text-rose-700 dark:bg-rose-900/30 dark:text-rose-400'
                                                    }`}>
                                                    {b.status}
                                                </span>
                                            </div>
                                            <p className="text-xs text-gray-500 dark:text-gray-400 leading-relaxed italic">
                                                {b.insight}
                                            </p>
                                        </div>
                                        <div className="flex flex-col items-end min-w-[120px]">
                                            <div className={cn("text-xl font-black mb-0.5", isDark ? "text-white" : "text-gray-900")}>
                                                {b.value}
                                            </div>
                                            <div className="text-[9px] text-gray-400 font-bold uppercase tracking-wider">
                                                Target: {b.target}
                                            </div>
                                        </div>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Action Items Sidebar */}
                <div className="space-y-6">
                    <div className={cn(
                        "rounded-2xl p-8 border",
                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-100 shadow-sm"
                    )}>
                        <h3 className={cn("text-md font-bold mb-6 flex items-center gap-2", isDark ? "text-white" : "text-gray-900")}>
                            <Zap className="w-5 h-5 text-amber-500" />
                            Action Items
                        </h3>
                        <div className="space-y-6">
                            {data.actionItems.map((item, idx) => (
                                <div key={idx} className="relative pl-6 border-l-2 border-indigo-100 dark:border-gray-800">
                                    <div className={cn("absolute -left-[5px] top-0 w-2 h-2 rounded-full",
                                        item.priority === 'Critical' ? 'bg-rose-500' :
                                            item.priority === 'High' ? 'bg-amber-500' : 'bg-blue-500'
                                    )}></div>
                                    <span className={cn("text-[9px] font-bold uppercase",
                                        item.priority === 'Critical' ? 'text-rose-500' :
                                            item.priority === 'High' ? 'text-amber-500' : 'text-blue-500'
                                    )}>
                                        {item.priority}
                                    </span>
                                    <h4 className={cn("font-bold text-sm mt-0.5", isDark ? "text-white" : "text-gray-900")}>{item.task}</h4>
                                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 leading-relaxed">
                                        {item.description}
                                    </p>
                                </div>
                            ))}
                        </div>

                        <div className="mt-8 pt-6 border-t border-gray-50 dark:border-[#2d3136]">
                            <div className="bg-blue-500/5 dark:bg-blue-500/10 rounded-xl p-4 border border-blue-500/10">
                                <div className="flex gap-3">
                                    <Info className="w-4 h-4 text-blue-500 mt-0.5" />
                                    <div>
                                        <p className="text-[11px] font-bold text-blue-500 uppercase mb-1">CFO Insight</p>
                                        <p className="text-[11px] text-blue-600/80 dark:text-blue-400/80 leading-relaxed">
                                            Maintaining a healthy DSO is critical for current runway stability.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
