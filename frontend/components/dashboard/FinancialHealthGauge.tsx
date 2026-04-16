"use client";

import React, { useEffect, useState } from "react";
import { ResponsiveContainer, PieChart, Pie, Cell } from "recharts";
import { Activity, AlertTriangle, CheckCircle2, TrendingUp, TrendingDown } from "lucide-react";
import { motion } from "framer-motion";

interface FinancialHealthGaugeProps {
    score: number; // 0 to 100
    isDark: boolean;
    loading?: boolean;
    liquidity?: string;
    invoicing?: string;
}

// Animated number component
const AnimatedNumber: React.FC<{ value: number; className?: string }> = ({ value, className }) => {
    const [displayValue, setDisplayValue] = useState(0);

    useEffect(() => {
        const duration = 1000;
        const steps = 30;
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

    return <span className={className}>{displayValue}</span>;
};

export const FinancialHealthGauge: React.FC<FinancialHealthGaugeProps> = ({
    score,
    isDark,
    loading,
    liquidity = "Healthy",
    invoicing = "Optimum"
}) => {
    const data = [
        { name: "Score", value: score },
        { name: "Remaining", value: 100 - score },
    ];

    const getColor = (s: number) => {
        if (s < 40) return "#ef4444"; // Red
        if (s < 70) return "#f59e0b"; // Amber
        return "#10b981"; // Emerald
    };

    const status = score < 40 ? "Needs Work" : score < 70 ? "Fair" : "GOOD";
    const StatusIcon = score < 40 ? AlertTriangle : score < 70 ? Activity : CheckCircle2;

    if (loading) {
        return (
            <div className={`p-6 rounded-2xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <div className="animate-pulse">
                    <div className="flex items-center justify-between mb-4">
                        <div className={`h-5 w-32 rounded ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                        <div className={`h-6 w-16 rounded-full ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                    </div>
                    <div className={`h-32 w-full rounded-xl ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                    <div className="grid grid-cols-2 gap-4 mt-4">
                        <div className={`h-14 rounded-xl ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                        <div className={`h-14 rounded-xl ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                    </div>
                </div>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.4 }}
            className={`p-3 rounded-2xl border backdrop-blur-md ${isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"}`}
        >
            <div className="flex items-center justify-between mb-1">
                <h3 className={`font-semibold text-base ${isDark ? "text-white" : "text-gray-900"}`}>
                    Financial Health
                </h3>
                <motion.div
                    initial={{ scale: 0 }}
                    animate={{ scale: 1 }}
                    transition={{ delay: 0.5, type: "spring" }}
                    className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${score < 40 ? "bg-red-500/10 text-red-500" :
                        score < 70 ? "bg-amber-500/10 text-amber-500" :
                            "bg-emerald-500/10 text-emerald-500"
                        }`}
                >
                    <StatusIcon className="w-3 h-3" />
                    {status}
                </motion.div>
            </div>

            <div className="relative h-[90px] ">
                <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                        <defs>
                            <linearGradient id="gaugeGradient" x1="0" y1="0" x2="1" y2="0">
                                <stop offset="0%" stopColor={getColor(score)} stopOpacity={1} />
                                <stop offset="100%" stopColor={getColor(score)} stopOpacity={0.7} />
                            </linearGradient>
                        </defs>
                        <Pie
                            data={data}
                            cx="50%"
                            cy="100%"
                            startAngle={180}
                            endAngle={0}
                            innerRadius={60}
                            outerRadius={85}
                            paddingAngle={0}
                            dataKey="value"
                            stroke="none"
                        >
                            <Cell fill="url(#gaugeGradient)" />
                            <Cell fill={isDark ? "#2d3136" : "#f3f4f6"} />
                        </Pie>
                    </PieChart>
                </ResponsiveContainer>
                <div className="absolute inset-x-0 bottom-4 flex flex-col items-center">
                    <motion.div
                        initial={{ scale: 0.5, opacity: 0 }}
                        animate={{ scale: 1, opacity: 1 }}
                        transition={{ delay: 0.3, duration: 0.4 }}
                    >
                        <AnimatedNumber
                            value={score}
                            className={`text-2xl font-black ${isDark ? "text-white" : "text-gray-900"}`}
                        />
                    </motion.div>
                    <span className={`text-xs font-medium ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                        Efficiency Score
                    </span>
                </div>
            </div>

            <div className="mt-1 grid grid-cols-2 gap-3">
                <motion.div
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.4 }}
                    className={`text-center p-1 rounded-xl border ${isDark ? 'bg-blue-500/5 border-blue-500/20' : 'bg-blue-50 border-blue-100'}`}
                >
                    <p className={`text-[10px] uppercase tracking-wider font-semibold ${isDark ? "text-gray-500" : "text-gray-400"}`}>Liquidity</p>
                    <p className={`text-sm font-bold ${isDark ? "text-blue-400" : "text-blue-600"}`}>{liquidity}</p>
                </motion.div>
                <motion.div
                    initial={{ opacity: 0, x: 10 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: 0.5 }}
                    className={`text-center p-1 rounded-xl border ${isDark ? 'bg-purple-500/5 border-purple-500/20' : 'bg-purple-50 border-purple-100'}`}
                >
                    <p className={`text-[10px] uppercase tracking-wider font-semibold ${isDark ? "text-gray-500" : "text-gray-400"}`}>Invoicing</p>
                    <p className={`text-sm font-bold ${isDark ? "text-purple-400" : "text-purple-600"}`}>{invoicing}</p>
                </motion.div>
            </div>
        </motion.div>
    );
};
