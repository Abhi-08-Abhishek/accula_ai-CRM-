"use client";

import React from "react";
import { Sparkles, MessageCircle, Lightbulb, TrendingUp, AlertTriangle, ChevronRight } from "lucide-react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";

interface AIBusinessInsightsProps {
    summary?: string;
    digest?: any;
    isDark: boolean;
    loading?: boolean;
}

export const AIBusinessInsights: React.FC<AIBusinessInsightsProps> = ({ summary, digest, isDark, loading }) => {
    const handleWhatsAppShare = () => {
        const textToShare = digest?.summary || summary || "Analyzing your business data...";
        const text = `🚀 Accula AI Business Insights:\n\n${textToShare}\n\nSent from my Accula Dashboard.`;
        window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, "_blank");
    };

    // Extract structured data
    const aiData = digest?.summary?.aiInsights || digest?.aiInsights || {};
    const hasStructuredData = !!aiData.summary || (aiData.highlights && aiData.highlights.length > 0);
    const isAiDisabled = !aiData.aiGenerated && !loading;

    const displayGreeting = aiData.greeting || (summary ? "Business Intelligence" : null);
    const displaySummary = aiData.summary || summary || null;
    const highlights = aiData.highlights || [];
    const predictions = aiData.predictions || [];

    // If no data is available and we aren't loading, show welcome card
    if (!loading && !displaySummary && !hasStructuredData) {
        return (
            <motion.div
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5 }}
                className="relative group h-full"
            >
                <div className="absolute -inset-[1px] bg-gradient-to-r from-blue-500 via-purple-500 to-blue-500 rounded-2xl opacity-30 blur-[1px]" />
                <div className={`relative h-full p-2 rounded-2xl backdrop-blur-md flex flex-col ${isDark ? "bg-[#232629]" : "bg-white"}`}>
                    <div className="flex items-center gap-3 mb-4">
                        <motion.div
                            className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600"
                            whileHover={{ scale: 1.05, rotate: 5 }}
                        >
                            <Sparkles className="w-5 h-5 text-white" />
                        </motion.div>
                        <div>
                            <h3 className={`font-semibold text-base ${isDark ? "text-white" : "text-gray-900"}`}>
                                Welcome to Your Dashboard
                            </h3>
                            <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                Business Overview
                            </p>
                        </div>
                    </div>
                    <div className="flex-1 flex flex-col justify-center">
                        <div className="relative pl-4">
                            <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-blue-500 to-purple-500 rounded-full opacity-50" />
                            <p className={`text-[13px] leading-relaxed ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                                Your financial metrics are displayed across this dashboard. Track revenue, expenses, receivables, and more in real-time.
                            </p>
                        </div>
                        <div className="grid grid-cols-2 gap-3 mt-4">
                            <div className={`p-3 rounded-lg ${isDark ? 'bg-[#2d3136]/50 border-[#33373d]' : 'bg-gray-50 border-gray-100'} border`}>
                                <TrendingUp className="w-4 h-4 text-emerald-500 mb-1" />
                                <p className={`text-xs font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Revenue Tracking</p>
                                <p className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Monitor income trends</p>
                            </div>
                            <div className={`p-3 rounded-lg ${isDark ? 'bg-[#2d3136]/50 border-[#33373d]' : 'bg-gray-50 border-gray-100'} border`}>
                                <AlertTriangle className="w-4 h-4 text-amber-500 mb-1" />
                                <p className={`text-xs font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Overdue Alerts</p>
                                <p className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Stay on top of collections</p>
                            </div>
                        </div>
                    </div>
                </div>
            </motion.div>
        );
    }

    if (loading) {
        return (
            <div className={`p-6 rounded-2xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <div className="animate-pulse">
                    <div className="flex items-center gap-2 mb-4">
                        <div className={`w-8 h-8 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                        <div className={`h-5 w-40 rounded ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                    </div>
                    <div className="space-y-2">
                        <div className={`h-4 w-full rounded ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                        <div className={`h-4 w-3/4 rounded ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`} />
                    </div>
                </div>
            </div>
        );
    }

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
            className="relative group h-full"
        >
            {/* Gradient border effect */}
            <div className="absolute -inset-[1px] bg-gradient-to-r from-blue-500 via-purple-500 to-blue-500 rounded-2xl opacity-40 group-hover:opacity-100 transition-opacity blur-[1px]" />

            <div className={`relative h-full p-5 rounded-2xl backdrop-blur-md flex flex-col ${isDark
                ? "bg-[#232629]"
                : "bg-white"
                }`}
            >
                {/* Header */}
                <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-3">
                        <motion.div
                            className="p-2.5 rounded-xl bg-gradient-to-br from-blue-500 to-purple-600"
                            whileHover={{ scale: 1.05, rotate: 5 }}
                        >
                            <Sparkles className="w-5 h-5 text-white" />
                        </motion.div>
                        <div>
                            <h3 className={`font-semibold text-base ${isDark ? "text-white" : "text-gray-900"}`}>
                                {displayGreeting}
                            </h3>
                            <div className="flex items-center gap-2">
                                <p className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                                    Accula Intelligence
                                </p>
                                {aiData.aiGenerated && (
                                    <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-500/10 text-blue-400 font-medium border border-blue-500/20">
                                        AI INSIGHT
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={handleWhatsAppShare}
                        className="h-8 text-[11px] gap-1.5 text-emerald-500 hover:text-emerald-600 hover:bg-emerald-500/10"
                    >
                        <MessageCircle className="w-3.5 h-3.5" />
                        Share
                    </Button>
                </div>

                {/* Main Content */}
                <div className="flex-1 space-y-4">
                    <div className="relative pl-4">
                        <div className="absolute left-0 top-0 bottom-0 w-1 bg-gradient-to-b from-blue-500 to-purple-500 rounded-full opacity-50" />
                        <p className={`text-[13px] leading-relaxed ${isDark ? "text-gray-300" : "text-gray-600"}`}>
                            {displaySummary || "Analyzing your financial data for actionable insights..."}
                        </p>
                    </div>

                    {/* Highlights & Predictions Grid */}
                    {hasStructuredData && (
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-4">
                            {/* Highlights */}
                            <div className="space-y-2">
                                <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-500 flex items-center gap-1.5">
                                    <TrendingUp className="w-3 h-3 text-emerald-500" />
                                    Performance Today
                                </p>
                                <div className="space-y-1.5">
                                    {highlights.map((h: string, i: number) => (
                                        <div key={i} className={`text-xs p-2 rounded-lg ${isDark ? 'bg-[#2d3136]/50' : 'bg-gray-50'} border ${isDark ? 'border-[#33373d]' : 'border-gray-100'}`}>
                                            {h}
                                        </div>
                                    ))}
                                </div>
                            </div>

                            {/* Predictions */}
                            <div className="space-y-2">
                                <p className="text-[10px] uppercase tracking-wider font-semibold text-gray-500 flex items-center gap-1.5">
                                    <Lightbulb className="w-3 h-3 text-amber-500" />
                                    AI Forecast & Advice
                                </p>
                                <div className="space-y-1.5">
                                    {predictions.map((p: string, i: number) => (
                                        <div key={i} className={`text-xs p-2 rounded-lg ${isDark ? 'bg-amber-500/5' : 'bg-amber-50/50'} border ${isDark ? 'border-amber-500/20' : 'border-amber-100'}`}>
                                            {p}
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Mood/Priority Badge Footer */}
                {aiData.priorityAction && (
                    <div className="mt-4 pt-4 border-t border-dashed border-gray-800 flex items-center justify-between">
                        <div className="flex items-center gap-2">
                            <div className={`w-2 h-2 rounded-full ${aiData.mood === 'urgent' ? 'bg-red-500 animate-pulse' :
                                aiData.mood === 'attention_needed' ? 'bg-amber-500' :
                                    'bg-emerald-500'
                                }`} />
                            <span className="text-[11px] font-medium text-gray-500 uppercase tracking-tight">
                                Recommended Action: <span className={isDark ? 'text-white' : 'text-gray-900'}>{aiData.priorityAction}</span>
                            </span>
                        </div>
                        <ChevronRight className="w-4 h-4 text-gray-600" />
                    </div>
                )}
            </div>
        </motion.div>
    );
};
