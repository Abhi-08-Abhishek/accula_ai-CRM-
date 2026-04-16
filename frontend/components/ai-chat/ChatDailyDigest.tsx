// components/ai-chat/DailyDigestWidget.tsx
'use client';

import { useEffect } from 'react';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchTodayDigest } from '@/store/slices/digestSlice';
import { AlertCircle, TrendingUp, DollarSign, FileText, Clock, CheckCircle2, ArrowRight } from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';

interface DailyDigestWidgetProps {
    companyId: string;
    userId: string;
}

export default function ChatDailyDigest({ companyId, userId }: DailyDigestWidgetProps) {
    const dispatch = useAppDispatch();
    const { todayDigest, loading, error } = useAppSelector((state) => state.digest);

    useEffect(() => {
        if (companyId && userId) {
            dispatch(fetchTodayDigest({ companyId, userId }));
        }
    }, [companyId, userId, dispatch]);

    if (loading) {
        return (
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="animate-pulse space-y-4">
                    <div className="h-6 bg-gray-200 dark:bg-gray-700 rounded w-1/3"></div>
                    <div className="space-y-2">
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded"></div>
                        <div className="h-4 bg-gray-200 dark:bg-gray-700 rounded w-5/6"></div>
                    </div>
                </div>
            </div>
        );
    }

    if (error) {
        return (
            <div className="bg-white dark:bg-gray-800 rounded-xl p-6 shadow-sm border border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-3 text-red-600">
                    <AlertCircle className="w-5 h-5" />
                    <p className="text-sm">Failed to load daily digest</p>
                </div>
            </div>
        );
    }

    if (!todayDigest) {
        return null;
    }

    const urgentItems = todayDigest.workItems?.filter(item => item.priority === 'Urgent') || [];
    const hasUrgentItems = urgentItems.length > 0;

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="bg-gradient-to-br from-blue-50 to-purple-50 dark:from-gray-800 dark:to-gray-900 rounded-xl p-6 shadow-lg border border-blue-200 dark:border-gray-700"
        >
            {/* Header */}
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-3">
                    <div className="bg-gradient-to-r from-blue-600 to-purple-600 p-2 rounded-lg">
                        <TrendingUp className="w-5 h-5 text-white" />
                    </div>
                    <div>
                        <h3 className="text-lg font-semibold text-gray-900 dark:text-white">
                            Today's Summary
                        </h3>
                        <p className="text-xs text-gray-600 dark:text-gray-400">
                            {new Date().toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
                        </p>
                    </div>
                </div>
                <Link
                    href="/daily-digest"
                    className="text-blue-600 hover:text-blue-700 text-sm font-medium flex items-center gap-1"
                >
                    View All
                    <ArrowRight className="w-4 h-4" />
                </Link>
            </div>

            {/* Summary Message */}
            {todayDigest.summary?.message && (
                <div className="bg-white dark:bg-gray-800 rounded-lg p-4 mb-4 border border-gray-200 dark:border-gray-700">
                    <p className="text-sm text-gray-700 dark:text-gray-300">
                        {todayDigest.summary.message}
                    </p>
                </div>
            )}

            {/* Stats Grid */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-4">
                <StatCard
                    icon={FileText}
                    label="Pending"
                    value={todayDigest.pendingInvoices}
                    color="blue"
                />
                <StatCard
                    icon={AlertCircle}
                    label="Overdue"
                    value={todayDigest.overdueInvoices}
                    color="red"
                />
                <StatCard
                    icon={DollarSign}
                    label="Revenue"
                    value={`₹${((todayDigest.todayRevenue || 0) / 1000).toFixed(1)}k`}
                    color="green"
                />
                <StatCard
                    icon={Clock}
                    label="Payments"
                    value={`₹${((todayDigest.pendingPayments || 0) / 1000).toFixed(1)}k`}
                    color="orange"
                />
            </div>

            {/* Urgent Items */}
            {hasUrgentItems && (
                <div className="bg-red-50 dark:bg-red-900/20 rounded-lg p-4 border border-red-200 dark:border-red-800">
                    <div className="flex items-center gap-2 mb-3">
                        <AlertCircle className="w-4 h-4 text-red-600" />
                        <h4 className="text-sm font-semibold text-red-900 dark:text-red-200">
                            Urgent Items ({urgentItems.length})
                        </h4>
                    </div>
                    <div className="space-y-2">
                        {urgentItems.slice(0, 3).map((item) => (
                            <div
                                key={item.id}
                                className="flex items-center justify-between text-sm"
                            >
                                <span className="text-red-800 dark:text-red-300 truncate flex-1">
                                    {item.title}
                                </span>
                                <span className="text-red-900 dark:text-red-200 font-medium ml-2">
                                    ₹{item.amount.toLocaleString('en-IN')}
                                </span>
                            </div>
                        ))}
                    </div>
                </div>
            )}

            {/* Recommendations */}
            {todayDigest.recommendations && todayDigest.recommendations.length > 0 && (
                <div className="mt-4 bg-blue-50 dark:bg-blue-900/20 rounded-lg p-4 border border-blue-200 dark:border-blue-800">
                    <div className="flex items-center gap-2 mb-2">
                        <CheckCircle2 className="w-4 h-4 text-blue-600" />
                        <h4 className="text-sm font-semibold text-blue-900 dark:text-blue-200">
                            AI Recommendations
                        </h4>
                    </div>
                    <ul className="space-y-1">
                        {todayDigest.recommendations.slice(0, 2).map((rec, index) => (
                            <li key={index} className="text-sm text-blue-800 dark:text-blue-300 flex items-start gap-2">
                                <span className="text-blue-600 mt-1">•</span>
                                <span>{rec.message}</span>
                            </li>
                        ))}
                    </ul>
                </div>
            )}
        </motion.div>
    );
}

// Stat Card Component
function StatCard({ icon: Icon, label, value, color }: {
    icon: any;
    label: string;
    value: string | number;
    color: 'blue' | 'red' | 'green' | 'orange';
}) {
    const colorClasses = {
        blue: 'bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400',
        red: 'bg-red-100 dark:bg-red-900/30 text-red-600 dark:text-red-400',
        green: 'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400',
        orange: 'bg-orange-100 dark:bg-orange-900/30 text-orange-600 dark:text-orange-400',
    };

    return (
        <div className="bg-white dark:bg-gray-800 rounded-lg p-3 border border-gray-200 dark:border-gray-700">
            <div className={`${colorClasses[color]} w-8 h-8 rounded-lg flex items-center justify-center mb-2`}>
                <Icon className="w-4 h-4" />
            </div>
            <p className="text-xs text-gray-600 dark:text-gray-400 mb-1">{label}</p>
            <p className="text-lg font-bold text-gray-900 dark:text-white">{value}</p>
        </div>
    );
}
