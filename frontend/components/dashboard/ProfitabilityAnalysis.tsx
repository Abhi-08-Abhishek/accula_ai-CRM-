"use client";

import React from "react";
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, Cell, Legend } from "recharts";
import { TrendingUp, Percent } from "lucide-react";

interface ProfitabilityAnalysisProps {
    data: Array<{
        name: string;
        gross: number;
        net: number;
    }>;
    isDark: boolean;
}

export const ProfitabilityAnalysis: React.FC<ProfitabilityAnalysisProps> = ({ data, isDark }) => {
    return (
        <div className={`p-6 rounded-2xl border backdrop-blur-md h-full ${isDark ? "bg-[#232629]/80 border-[#2d3136]" : "bg-white/80 border-gray-100"
            }`}>
            <div className="flex items-center justify-between mb-6">
                <div>
                    <h3 className={`font-semibold text-base ${isDark ? "text-white" : "text-gray-900"}`}>
                        Profitability Analysis
                    </h3>
                    <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>Gross vs Net Margin</p>
                </div>
                <div className={`p-2 rounded-xl ${isDark ? "bg-emerald-500/10" : "bg-emerald-50"}`}>
                    <TrendingUp className="w-5 h-5 text-emerald-500" />
                </div>
            </div>

            <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={data} barGap={8}>
                        <XAxis
                            dataKey="name"
                            axisLine={false}
                            tickLine={false}
                            tick={{ fontSize: 10, fill: isDark ? "#9ca3af" : "#6b7280" }}
                        />
                        <YAxis hide />
                        <Tooltip
                            cursor={{ fill: isDark ? "#ffffff05" : "#00000005" }}
                            contentStyle={{
                                backgroundColor: isDark ? "#1a1d21" : "#ffffff",
                                border: "none",
                                borderRadius: "12px",
                                boxShadow: "0 10px 15px -3px rgba(0,0,0,0.1)",
                            }}
                            formatter={(value: number) => [`${value}%`, ""]}
                        />
                        <Legend verticalAlign="top" height={36} iconType="circle" wrapperStyle={{ fontSize: '10px', textTransform: 'uppercase', letterSpacing: '0.05em' }} />
                        <Bar dataKey="gross" name="Gross Margin" fill="#3b82f6" radius={[4, 4, 0, 0]} barSize={16} />
                        <Bar dataKey="net" name="Net Margin" fill="#10b981" radius={[4, 4, 0, 0]} barSize={16} />
                    </BarChart>
                </ResponsiveContainer>
            </div>

            <div className="mt-4 flex items-center justify-between p-3 rounded-xl bg-gradient-to-r from-blue-500/5 to-emerald-500/5">
                <div className="flex items-center gap-2">
                    <Percent className="w-4 h-4 text-blue-500" />
                    <span className={`text-[11px] font-medium ${isDark ? "text-gray-400" : "text-gray-600"}`}>Target Margin</span>
                </div>
                <span className={`text-xs font-bold ${isDark ? "text-white" : "text-gray-900"}`}>25.0%</span>
            </div>
        </div>
    );
};
