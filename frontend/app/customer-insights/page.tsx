'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { customerInsightApi } from '@/lib/api-client';
import {
    Search, RefreshCcw, Loader2, Users,
    AlertTriangle, Star, Crown, UserCheck, BarChart3, PieChart, ChevronRight
} from 'lucide-react';
import { AIAnalysisPanel } from '@/components/reports/AIAnalysisPanel';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const segmentConfig: Record<string, { color: string; bg: string; icon: any }> = {
    VIP: { color: 'text-yellow-500', bg: 'bg-yellow-100', icon: Crown },
    Premium: { color: 'text-purple-500', bg: 'bg-purple-100', icon: Star },
    Regular: { color: 'text-blue-500', bg: 'bg-blue-100', icon: UserCheck },
    Occasional: { color: 'text-gray-500', bg: 'bg-gray-100', icon: Users },
    New: { color: 'text-green-500', bg: 'bg-green-100', icon: Users },
};

export default function CustomerInsightsPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();

    const [insights, setInsights] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [segments, setSegments] = useState<any[]>([]);
    const [atRisk, setAtRisk] = useState<any[]>([]);
    const [segmentFilter, setSegmentFilter] = useState('');
    const [calculating, setCalculating] = useState(false);
    const [selectedInsight, setSelectedInsight] = useState<any>(null);

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany) {
            fetchInsights();
            fetchSegments();
            fetchAtRisk();
        }
    }, [segmentFilter, user, activeCompany]);

    const fetchInsights = async () => {
        try {
            setLoading(true);
            const params: any = { limit: 50 };
            if (segmentFilter) params.segment = segmentFilter;
            const res = await customerInsightApi.getAll(params);
            setInsights(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch insights:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchSegments = async () => {
        try {
            const res = await customerInsightApi.getSegments();
            setSegments(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch segments:', err);
        }
    };

    const fetchAtRisk = async () => {
        try {
            const res = await customerInsightApi.getAtRisk(0.5);
            setAtRisk(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch at-risk customers:', err);
        }
    };

    const handleBatchCalculate = async () => {
        try {
            setCalculating(true);
            await customerInsightApi.batchCalculate();
            fetchInsights();
            fetchSegments();
        } catch (err) {
            console.error('Failed to calculate insights:', err);
        } finally {
            setCalculating(false);
        }
    };

    const formatAmount = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0);
    const totalLTV = segments.reduce((sum, s) => sum + (s.totalLifetimeValue || 0), 0);

    if (authLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Customer Insights</h1>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gradient-to-r from-violet-500 to-purple-500 text-white">AI</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchInsights} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
                            <RefreshCcw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />Refresh
                        </Button>
                        <Button size="sm" className="h-8" onClick={handleBatchCalculate} disabled={calculating}>
                            {calculating ? <Loader2 size={16} className="animate-spin mr-1.5" /> : <BarChart3 size={16} className="mr-1.5" />}
                            {calculating ? 'Calculating...' : 'Recalculate All'}
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {/* Segment Overview */}
                    <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
                        {segments.map((seg, idx) => {
                            const config = segmentConfig[seg.segment] || segmentConfig.New;
                            const Icon = config.icon;
                            const percentage = totalLTV > 0 ? ((seg.totalLifetimeValue / totalLTV) * 100).toFixed(1) : 0;
                            return (
                                <motion.div key={seg.segment} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
                                    onClick={() => setSegmentFilter(seg.segment === segmentFilter ? '' : seg.segment)}
                                    className={cn("p-4 rounded-xl border cursor-pointer transition-all",
                                        segmentFilter === seg.segment ? "ring-2 ring-blue-500 border-blue-500"
                                            : isDark ? "bg-[#232629] border-[#2d3136] hover:border-[#3d4148]" : "bg-white border-gray-200 hover:border-gray-300"
                                    )}>
                                    <div className="flex items-center gap-3 mb-3">
                                        <div className={cn("p-2 rounded-lg", config.bg)}><Icon className={config.color} size={18} /></div>
                                        <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{seg.segment}</span>
                                    </div>
                                    <div className="space-y-1">
                                        <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{seg.customerCount}</p>
                                        <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>{percentage}% of LTV</p>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </div>

                    {/* At-Risk Customers Alert */}
                    {atRisk.length > 0 && (
                        <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                            className={cn("p-4 rounded-xl border mb-6", isDark ? "bg-red-900/20 border-red-700" : "bg-red-50 border-red-200")}>
                            <div className="flex items-start gap-3">
                                <AlertTriangle className="text-red-500 mt-0.5" size={20} />
                                <div>
                                    <p className={cn("font-medium", isDark ? "text-red-300" : "text-red-800")}>{atRisk.length} At-Risk Customer{atRisk.length > 1 ? 's' : ''}</p>
                                    <p className={cn("text-sm mt-1", isDark ? "text-red-400" : "text-red-700")}>These customers have high churn risk and may need attention</p>
                                    <div className="flex flex-wrap gap-2 mt-2">
                                        {atRisk.slice(0, 5).map(c => (
                                            <span key={c.id} className={cn("px-2 py-1 rounded text-xs font-medium", isDark ? "bg-red-800/30 text-red-300" : "bg-white text-red-700")}>{c.customer?.name || 'Unknown'}</span>
                                        ))}
                                        {atRisk.length > 5 && <span className="px-2 py-1 text-xs text-red-500">+{atRisk.length - 5} more</span>}
                                    </div>
                                </div>
                            </div>
                        </motion.div>
                    )}

                    {/* Customer Insights Table */}
                    <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                        <div className={cn("p-4 flex items-center gap-4 border-b", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                            <div className="relative flex-1">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input type="text" placeholder="Search customers..."
                                    className={cn("w-full pl-9 pr-4 py-2 rounded-lg border text-sm", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300 text-gray-900")} />
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
                        ) : insights.length === 0 ? (
                            <div className="text-center py-20">
                                <PieChart size={48} className="mx-auto text-gray-400 mb-4" />
                                <p className={cn("text-lg font-medium", isDark ? "text-gray-300" : "text-gray-700")}>No customer insights available</p>
                                <p className={cn("text-sm mt-1", isDark ? "text-gray-500" : "text-gray-500")}>Click "Recalculate All" to generate insights</p>
                            </div>
                        ) : (
                            <table className="w-full">
                                <thead className={cn("text-xs uppercase", isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-50 text-gray-600")}>
                                    <tr>
                                        <th className="px-4 py-3 text-left">Customer</th>
                                        <th className="px-4 py-3 text-left">Segment</th>
                                        <th className="px-4 py-3 text-right">Lifetime Value</th>
                                        <th className="px-4 py-3 text-right">Transactions</th>
                                        <th className="px-4 py-3 text-center">Payment Score</th>
                                        <th className="px-4 py-3 text-center">Churn Risk</th>
                                    </tr>
                                </thead>
                                <tbody className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-200")}>
                                    {insights.map((insight) => {
                                        const config = segmentConfig[insight.segment] || segmentConfig.New;
                                        const Icon = config.icon;
                                        const churnRisk = insight.churnRisk || 0;
                                        const isSelected = selectedInsight?.id === insight.id;

                                        return (
                                            <tr key={insight.id}
                                                onClick={() => setSelectedInsight(isSelected ? null : insight)}
                                                className={cn("transition-colors cursor-pointer",
                                                    isSelected ? (isDark ? "bg-blue-600/10" : "bg-blue-50") : (isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50")
                                                )}>
                                                <td className="px-4 py-3">
                                                    <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{insight.customer?.name || 'Unknown'}</p>
                                                    <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>{insight.customer?.email}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={cn("inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium", config.bg, config.color)}>
                                                        <Icon size={12} />{insight.segment}
                                                    </span>
                                                </td>
                                                <td className={cn("px-4 py-3 text-right font-medium", isDark ? "text-white" : "text-gray-900")}>{formatAmount(insight.lifetimeValue)}</td>
                                                <td className={cn("px-4 py-3 text-right", isDark ? "text-gray-300" : "text-gray-600")}>{insight.totalTransactions || 0}</td>
                                                <td className="px-4 py-3 text-center">
                                                    <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mx-auto",
                                                        insight.paymentScore >= 80 ? "bg-green-100 text-green-600" : insight.paymentScore >= 50 ? "bg-yellow-100 text-yellow-600" : "bg-red-100 text-red-600"
                                                    )}>{insight.paymentScore || 0}</div>
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <div className="flex items-center justify-center">
                                                        <div className={cn("w-16 h-2 rounded-full overflow-hidden", isDark ? "bg-gray-600" : "bg-gray-200")}>
                                                            <div className={cn("h-full rounded-full", churnRisk >= 0.7 ? "bg-red-500" : churnRisk >= 0.4 ? "bg-yellow-500" : "bg-green-500")}
                                                                style={{ width: `${churnRisk * 100}%` }} />
                                                        </div>
                                                        <span className={cn("ml-2 text-xs", churnRisk >= 0.7 ? "text-red-500" : churnRisk >= 0.4 ? "text-yellow-500" : "text-green-500")}>
                                                            {(churnRisk * 100).toFixed(0)}%
                                                        </span>
                                                    </div>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>

                    {/* AI Strategy Panel for Selected Customer */}
                    {selectedInsight && (
                        <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }} className="mb-6">
                            <div className={cn("p-6 rounded-xl border relative", isDark ? "bg-[#232629] border-blue-500/30" : "bg-blue-50/50 border-blue-200")}>
                                <div className="flex justify-between items-start mb-4">
                                    <div>
                                        <h3 className={cn("text-lg font-bold", isDark ? "text-white" : "text-gray-900")}>
                                            Strategy for {selectedInsight.customer?.name}
                                        </h3>
                                        <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                            AI-powered customer retention & growth plan
                                        </p>
                                    </div>
                                    <Button variant="ghost" size="sm" onClick={() => setSelectedInsight(null)}>Close</Button>
                                </div>
                                <AIAnalysisPanel
                                    type="customer"
                                    data={selectedInsight}
                                    isDark={isDark}
                                    onAnalyze={handleBatchCalculate} // Or a specific reload
                                    loading={calculating}
                                    aiData={{
                                        reasoning: selectedInsight.aiReasoning,
                                        strategy: selectedInsight.aiStrategy,
                                        nextBestAction: selectedInsight.nextBestAction,
                                        healthScore: (selectedInsight.paymentScore + (1 - (selectedInsight.churnRisk || 0)) * 100) / 2
                                    }}
                                />
                            </div>
                        </motion.div>
                    )}
                </main>
            </div>
        </div>
    );
}
