"use client";

import React from "react";
import { motion } from "framer-motion";
import { Sparkles, TrendingUp, AlertCircle, Lightbulb, Target } from "lucide-react";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface AIAnalysisPanelProps {
    data: any;
    loading?: boolean;
    isDark: boolean;
    type: 'financial' | 'customer' | 'order';
    onAnalyze?: () => void;
    aiData?: any;
}

export function AIAnalysisPanel({ data, loading, isDark, type, onAnalyze, aiData }: AIAnalysisPanelProps) {
    const displayData = aiData || data;

    if (loading) {
        return (
            <div className={cn(
                "p-6 rounded-2xl border animate-pulse",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
            )}>
                <div className="h-6 bg-gray-700/20 rounded w-1/4 mb-4"></div>
                <div className="space-y-2">
                    <div className="h-4 bg-gray-700/10 rounded w-full"></div>
                    <div className="h-4 bg-gray-700/10 rounded w-5/6"></div>
                    <div className="h-4 bg-gray-700/10 rounded w-4/6"></div>
                </div>
            </div>
        );
    }

    if (!displayData) {
        return (
            <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className={cn(
                    "p-8 rounded-2xl border border-dashed flex flex-col items-center justify-center text-center gap-4",
                    isDark ? "bg-[#232629]/50 border-[#2d3136]" : "bg-white/50 border-gray-200"
                )}
            >
                <div className="p-3 bg-violet-500/10 rounded-full">
                    <Sparkles className="w-6 h-6 text-violet-500" />
                </div>
                <div>
                    <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Deep AI Insights</h3>
                    <p className={cn("text-sm max-w-xs mx-auto mt-1", isDark ? "text-gray-500" : "text-gray-500")}>
                        Generate strategic reasoning and execution steps with Gemini 2.0
                    </p>
                </div>
                <Button
                    onClick={onAnalyze}
                    className="bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-700 hover:to-purple-700 text-white shadow-lg shadow-violet-500/20"
                >
                    <Sparkles className="w-4 h-4 mr-2" />
                    Analyze with AI
                </Button>
            </motion.div>
        );
    }

    const dataToRender = displayData;

    return (
        <motion.div
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className={cn(
                "relative overflow-hidden p-6 rounded-2xl border backdrop-blur-xl",
                isDark
                    ? "bg-gradient-to-br from-[#1e293b]/50 to-[#0f172a]/50 border-violet-500/20"
                    : "bg-gradient-to-br from-violet-50/50 to-blue-50/50 border-violet-200 shadow-xl"
            )}
        >
            {/* AI Sparkle Icon Background */}
            <Sparkles className="absolute -right-4 -top-4 w-24 h-24 text-violet-500/10 rotate-12" />

            <div className="relative z-10">
                <div className="flex items-center justify-between mb-6">
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-gradient-to-br from-violet-500 to-purple-600 rounded-xl shadow-lg shadow-violet-500/20">
                            <Sparkles className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h2 className={cn("text-lg font-bold tracking-tight", isDark ? "text-white" : "text-gray-900")}>
                                AI Intelligence {type === 'financial' ? 'Executive Summary' : type === 'customer' ? 'Strategy' : 'Order Insight'}
                            </h2>
                            <p className={cn("text-xs font-medium", isDark ? "text-violet-400" : "text-violet-600")}>
                                Powered by Gemini 2.0 Flash
                            </p>
                        </div>
                    </div>
                    {data.score && (
                        <div className="text-right">
                            <p className={cn("text-[10px] font-bold uppercase tracking-widest", isDark ? "text-gray-500" : "text-gray-400")}>Health Score</p>
                            <p className={cn("text-2xl font-black text-transparent bg-clip-text bg-gradient-to-r from-violet-500 to-fuchsia-500")}>
                                {data.score}
                            </p>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {/* Main Analysis */}
                    <div className="space-y-4">
                        <section>
                            <h3 className={cn("text-sm font-semibold flex items-center gap-2 mb-2", isDark ? "text-gray-200" : "text-gray-700")}>
                                <TrendingUp className="w-4 h-4 text-emerald-500" />
                                {type === 'financial' ? 'Deep Analysis' : type === 'customer' ? 'Reasoning' : 'Order Evaluation'}
                            </h3>
                            <p className={cn("text-sm leading-relaxed", isDark ? "text-gray-400" : "text-gray-600")}>
                                {dataToRender.analysis || dataToRender.reasoning}
                            </p>
                        </section>

                        {data.keyTrends && data.keyTrends.length > 0 && (
                            <section>
                                <h3 className={cn("text-sm font-semibold flex items-center gap-2 mb-2", isDark ? "text-gray-200" : "text-gray-700")}>
                                    <Target className="w-4 h-4 text-blue-500" />
                                    Key Insights
                                </h3>
                                <ul className="space-y-2">
                                    {dataToRender.keyTrends.map((trend: string, i: number) => (
                                        <li key={i} className={cn("text-xs flex items-start gap-2", isDark ? "text-gray-400" : "text-gray-600")}>
                                            <span className="w-1.5 h-1.5 rounded-full bg-blue-500 mt-1 flex-shrink-0" />
                                            {trend}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}
                    </div>

                    {/* Actionable Strategies */}
                    <div className="space-y-4">
                        {data.recommendations && data.recommendations.length > 0 && (
                            <section className={cn("p-4 rounded-xl", isDark ? "bg-[#2d3136]/50" : "bg-white/50 shadow-sm")}>
                                <h3 className={cn("text-sm font-semibold flex items-center gap-2 mb-3", isDark ? "text-gray-200" : "text-gray-700")}>
                                    <Lightbulb className="w-4 h-4 text-amber-500" />
                                    Strategic Recommendations
                                </h3>
                                <ul className="space-y-3">
                                    {dataToRender.recommendations.map((rec: string, i: number) => (
                                        <li key={i} className={cn("text-xs flex items-start gap-3 p-2 rounded-lg transition-colors border border-transparent", isDark ? "hover:bg-[#3d4148] hover:border-violet-500/10 text-gray-300" : "hover:bg-violet-50 hover:border-violet-100 text-gray-700")}>
                                            <Badge variant="outline" className="h-5 px-1 bg-violet-500/5 text-violet-500 border-violet-500/20">{i + 1}</Badge>
                                            {rec}
                                        </li>
                                    ))}
                                </ul>
                            </section>
                        )}

                        {(data.strategy || data.nextBestAction) && (
                            <section className={cn("p-4 rounded-xl", isDark ? "bg-[#2d3136]/50" : "bg-white/50 shadow-sm")}>
                                <h3 className={cn("text-sm font-semibold flex items-center gap-2 mb-3", isDark ? "text-gray-200" : "text-gray-700")}>
                                    <Target className="w-4 h-4 text-blue-500" />
                                    Execution Strategy
                                </h3>
                                <div className="space-y-3">
                                    {data.strategy && (
                                        <p className={cn("text-xs leading-relaxed", isDark ? "text-gray-400" : "text-gray-600")}>
                                            {dataToRender.strategy}
                                        </p>
                                    )}
                                    {data.nextBestAction && (
                                        <div className={cn("mt-4 p-3 rounded-lg border flex flex-col gap-1", isDark ? "bg-emerald-500/10 border-emerald-500/20" : "bg-emerald-50 border-emerald-200")}>
                                            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-600">Next Best Action</span>
                                            <p className={cn("text-xs font-medium", isDark ? "text-emerald-400" : "text-emerald-700")}>{dataToRender.nextBestAction}</p>
                                        </div>
                                    )}
                                </div>
                            </section>
                        )}

                        {data.anomalies && data.anomalies.length > 0 && (
                            <section>
                                <h3 className={cn("text-sm font-semibold flex items-center gap-2 mb-2", isDark ? "text-gray-200" : "text-gray-700")}>
                                    <AlertCircle className="w-4 h-4 text-red-500" />
                                    Critical Flags
                                </h3>
                                <div className="flex flex-wrap gap-2">
                                    {dataToRender.anomalies.map((ano: string, i: number) => (
                                        <Badge key={i} variant="destructive" className="text-[10px] bg-red-500/10 text-red-500 border-red-500/20 hover:bg-red-500/20">
                                            {ano}
                                        </Badge>
                                    ))}
                                </div>
                            </section>
                        )}
                    </div>
                </div>
            </div>
        </motion.div >
    );
}
