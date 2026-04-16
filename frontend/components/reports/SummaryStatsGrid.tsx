"use client";

import React from "react";
import { motion } from "framer-motion";
import { TrendingUp, TrendingDown, Wallet, Building2, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { cn } from "@/lib/utils";

interface StatItem {
    label: string;
    value: number;
    icon: any;
    color: string;
    positive: boolean;
}

interface SummaryStatsGridProps {
    stats: StatItem[];
    isDark: boolean;
}

export function SummaryStatsGrid({ stats, isDark }: SummaryStatsGridProps) {
    const formatCompact = (value: number) => {
        if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
        if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
        if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
        return `₹${value.toLocaleString('en-IN')}`;
    };

    return (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {stats.map((stat, i) => (
                <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.05 }}
                    whileHover={{ y: -5, transition: { duration: 0.2 } }}
                >
                    <div className={cn(
                        "relative overflow-hidden p-6 rounded-2xl border transition-all duration-300",
                        isDark
                            ? "bg-[#232629]/90 border-[#2d3136] hover:border-blue-500/40 shadow-[0_8px_30px_rgb(0,0,0,0.12)]"
                            : "bg-white border-gray-100 hover:border-blue-500/30 shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
                    )}>
                        {/* Decorative Gradient Background */}
                        <div className={cn(
                            "absolute -right-6 -top-6 w-24 h-24 blur-3xl opacity-20 rounded-full",
                            stat.color === 'emerald' ? "bg-emerald-500" : stat.color === 'red' ? "bg-rose-500" : "bg-indigo-500"
                        )} />

                        <div className="flex items-center justify-between mb-5">
                            <div className="flex flex-col">
                                <span className={cn(
                                    "text-[10px] font-bold uppercase tracking-[0.1em] opacity-60",
                                    isDark ? "text-gray-400" : "text-gray-500"
                                )}>{stat.label}</span>
                            </div>
                            <div className={cn(
                                "p-2.5 rounded-xl shadow-inner",
                                isDark ? "bg-[#2d3136]/80 text-gray-300" : "bg-gray-50 text-gray-500"
                            )}>
                                <stat.icon className="w-4 h-4" />
                            </div>
                        </div>

                        <div className="relative">
                            <p className={cn(
                                "text-3xl font-extrabold tracking-tight mb-2",
                                isDark ? "text-white" : "text-gray-900"
                            )}>
                                {formatCompact(stat.value)}
                            </p>

                            <div className="flex items-center gap-2">
                                <div className={cn(
                                    "flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold",
                                    stat.positive
                                        ? (isDark ? "bg-emerald-500/10 text-emerald-400" : "bg-emerald-50 text-emerald-600")
                                        : (isDark ? "bg-rose-500/10 text-rose-400" : "bg-rose-50 text-rose-600")
                                )}>
                                    {stat.positive ? (
                                        <>
                                            <ArrowUpRight className="w-3 h-3" />
                                            Active
                                        </>
                                    ) : (
                                        <>
                                            <ArrowDownRight className="w-3 h-3" />
                                            Attention
                                        </>
                                    )}
                                </div>
                                <span className={cn(
                                    "text-[10px] font-medium opacity-50",
                                    isDark ? "text-gray-400" : "text-gray-500"
                                )}>
                                    Live Balance
                                </span>
                            </div>
                        </div>
                    </div>
                </motion.div>
            ))}
        </div>
    );
}
