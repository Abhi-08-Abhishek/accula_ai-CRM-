"use client";

import React, { useState, useEffect } from "react";
import { Target, Plus, TrendingUp, CheckCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { motion, AnimatePresence } from "framer-motion";

interface Goal {
    id: string;
    name: string;
    target: number;
    current: number;
    type: "revenue" | "invoices" | "customers" | "savings" | "collections";
    period: "monthly" | "quarterly" | "yearly";
}

interface GoalTrackingWidgetProps {
    isDark?: boolean;
    // Data from dashboard summary for auto-calculation
    dashboardData?: {
        totalRevenue?: number;
        totalInvoices?: number;
        totalCustomers?: number;
        totalCollections?: number;
    };
}

const typeColors = {
    revenue: { bg: "bg-blue-500", light: "bg-blue-500/20", text: "text-blue-500" },
    invoices: { bg: "bg-emerald-500", light: "bg-emerald-500/20", text: "text-emerald-500" },
    customers: { bg: "bg-purple-500", light: "bg-purple-500/20", text: "text-purple-500" },
    savings: { bg: "bg-amber-500", light: "bg-amber-500/20", text: "text-amber-500" },
    collections: { bg: "bg-cyan-500", light: "bg-cyan-500/20", text: "text-cyan-500" },
};

function formatValue(value: number, type: string): string {
    if (type === "revenue" || type === "savings" || type === "collections") {
        if (value >= 100000) return `₹${(value / 100000).toFixed(1)}L`;
        if (value >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
        return `₹${value}`;
    }
    return value.toString();
}

// Default goals based on typical business targets
const generateDefaultGoals = (dashboardData?: GoalTrackingWidgetProps["dashboardData"]): Goal[] => {
    const now = new Date();
    const currentMonth = now.toLocaleString('default', { month: 'short' });

    // Calculate targets based on current data + growth expectations
    const currentRevenue = dashboardData?.totalRevenue || 0;
    const currentInvoices = dashboardData?.totalInvoices || 0;
    const currentCustomers = dashboardData?.totalCustomers || 0;
    const currentCollections = dashboardData?.totalCollections || 0;

    // Set targets with 20% growth expectation
    return [
        {
            id: "revenue-goal",
            name: `${currentMonth} Revenue Target`,
            target: Math.max(currentRevenue * 1.2, 500000),
            current: currentRevenue,
            type: "revenue",
            period: "monthly"
        },
        {
            id: "invoices-goal",
            name: "Invoices This Month",
            target: Math.max(Math.ceil(currentInvoices * 1.2), 20),
            current: currentInvoices,
            type: "invoices",
            period: "monthly"
        },
        {
            id: "collections-goal",
            name: "Collections Target",
            target: Math.max(currentCollections * 1.2, 400000),
            current: currentCollections,
            type: "collections",
            period: "monthly"
        }
    ];
};

export function GoalTrackingWidget({ isDark = false, dashboardData }: GoalTrackingWidgetProps) {
    const [goals, setGoals] = useState<Goal[]>([]);

    useEffect(() => {
        setGoals(generateDefaultGoals(dashboardData));
    }, [dashboardData]);

    if (goals.length === 0) {
        return (
            <div className={`p-5 rounded-xl border ${isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"}`}>
                <div className="animate-pulse space-y-4">
                    <div className="flex items-center gap-2">
                        <div className={`w-10 h-10 rounded-lg ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                        <div className={`h-6 w-32 rounded ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                    </div>
                    <div className="space-y-3">
                        {[1, 2, 3].map(i => (
                            <div key={i} className={`h-20 rounded-lg ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`}></div>
                        ))}
                    </div>
                </div>
            </div>
        );
    }

    return (
        <div className={`p-5 rounded-xl border ${isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"}`}>
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <div className={`p-2 rounded-lg ${isDark ? "bg-blue-500/20" : "bg-blue-100"}`}>
                        <Target className="w-4 h-4 text-blue-500" />
                    </div>
                    <h3 className={`font-semibold ${isDark ? "text-white" : "text-gray-900"}`}>Goals & Targets</h3>
                </div>
                <Button
                    variant="ghost"
                    size="sm"
                    className={`h-8 text-xs ${isDark ? "text-blue-400 hover:bg-[#2d3136]" : "text-blue-600 hover:bg-blue-50"}`}
                >
                    <Plus className="w-3 h-3 mr-1" /> Add Goal
                </Button>
            </div>

            {/* Goals List */}
            <div className="space-y-4">
                <AnimatePresence>
                    {goals.map((goal, index) => {
                        const progress = Math.min((goal.current / goal.target) * 100, 100);
                        const isComplete = progress >= 100;
                        const colors = typeColors[goal.type];

                        return (
                            <motion.div
                                key={goal.id}
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                exit={{ opacity: 0, x: -20 }}
                                transition={{ delay: index * 0.05 }}
                                className={`p-3 rounded-lg ${isDark ? "bg-[#2d3136]" : "bg-gray-50"}`}
                            >
                                {/* Goal Header */}
                                <div className="flex items-center justify-between mb-2">
                                    <div className="flex items-center gap-2">
                                        {isComplete ? (
                                            <CheckCircle className="w-4 h-4 text-emerald-500" />
                                        ) : (
                                            <TrendingUp className={`w-4 h-4 ${colors.text}`} />
                                        )}
                                        <span className={`text-sm font-medium ${isDark ? "text-white" : "text-gray-900"}`}>
                                            {goal.name}
                                        </span>
                                    </div>
                                    <span className={`text-xs px-2 py-0.5 rounded-full ${colors.light} ${colors.text}`}>
                                        {goal.period}
                                    </span>
                                </div>

                                {/* Progress Bar */}
                                <div className="relative h-2 rounded-full overflow-hidden bg-gray-200 dark:bg-gray-700 mb-2">
                                    <motion.div
                                        initial={{ width: 0 }}
                                        animate={{ width: `${progress}%` }}
                                        transition={{ duration: 0.8, delay: index * 0.1, ease: "easeOut" }}
                                        className={`absolute left-0 top-0 h-full rounded-full ${isComplete ? "bg-emerald-500" : colors.bg}`}
                                    />
                                </div>

                                {/* Stats */}
                                <div className="flex items-center justify-between">
                                    <span className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                                        {formatValue(goal.current, goal.type)} of {formatValue(goal.target, goal.type)}
                                    </span>
                                    <span className={`text-xs font-semibold ${isComplete ? "text-emerald-500" : colors.text}`}>
                                        {progress.toFixed(0)}%
                                    </span>
                                </div>
                            </motion.div>
                        );
                    })}
                </AnimatePresence>
            </div>

            {/* Summary Footer */}
            {goals.length > 0 && (
                <div className={`mt-4 pt-3 border-t flex items-center justify-between ${isDark ? "border-[#3d4148]" : "border-gray-200"}`}>
                    <span className={`text-xs ${isDark ? "text-gray-500" : "text-gray-400"}`}>
                        {goals.filter((g) => (g.current / g.target) >= 1).length} of {goals.length} completed
                    </span>
                    <Button
                        variant="ghost"
                        size="sm"
                        className={`h-7 text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}
                    >
                        View All Goals
                    </Button>
                </div>
            )}
        </div>
    );
}
