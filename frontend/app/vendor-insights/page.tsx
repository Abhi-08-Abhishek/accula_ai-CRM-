'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { vendorApi, vendorInsightApi } from '@/lib/api-client';
import {
    Search, RefreshCcw, Loader2, Users,
    AlertTriangle, Star, ShieldCheck, Building2, BarChart3, TrendingUp,
    Truck, Clock, Activity, AlertOctagon, ChevronRight
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { AIAnalysisPanel } from '@/components/reports/AIAnalysisPanel';

const segmentConfig: Record<string, { color: string; bg: string; icon: any }> = {
    Strategic: { color: 'text-violet-500', bg: 'bg-violet-100', icon: Star },
    Reliable: { color: 'text-blue-500', bg: 'bg-blue-100', icon: ShieldCheck },
    Regular: { color: 'text-green-500', bg: 'bg-green-100', icon: Building2 },
    New: { color: 'text-gray-500', bg: 'bg-gray-100', icon: Users },
    'At Risk': { color: 'text-red-500', bg: 'bg-red-100', icon: AlertOctagon },
};

export default function VendorInsightsPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();

    const [vendors, setVendors] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [selectedVendor, setSelectedVendor] = useState<any>(null);
    const [calculating, setCalculating] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany) {
            fetchVendors();
        }
    }, [activeCompany, user]);

    const fetchVendors = async () => {
        try {
            setLoading(true);
            const res = await vendorApi.getAll();
            setVendors(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch vendors:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleCalculate = async (vendorId: string) => {
        try {
            setCalculating(true);
            const res = await vendorInsightApi.calculate(vendorId);
            if (res.data.success) {
                const updatedVendor = { ...selectedVendor, insight: res.data.data };
                setSelectedVendor(updatedVendor);
                setVendors(vendors.map(v => v.id === vendorId ? { ...v, insight: res.data.data } : v));
            }
        } catch (err) {
            console.error('Failed to calculate insight:', err);
        } finally {
            setCalculating(false);
        }
    };

    const formatAmount = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount || 0);

    const filteredVendors = vendors.filter(v =>
        v.name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.email?.toLowerCase().includes(searchTerm.toLowerCase())
    );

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
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Vendor Insights</h1>
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-bold bg-gradient-to-r from-violet-500 to-purple-500 text-white">AI</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchVendors} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
                            <RefreshCcw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />Refresh
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {/* Selected Vendor Detail & AI Panel */}
                    {selectedVendor && (
                        <motion.div initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }} className="mb-6">
                            <div className={cn("p-6 rounded-xl border relative", isDark ? "bg-[#232629] border-blue-500/30" : "bg-blue-50/50 border-blue-200")}>
                                <div className="flex justify-between items-start mb-6">
                                    <div>
                                        <h2 className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                            {selectedVendor.name}
                                        </h2>
                                        <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                            {selectedVendor.email} • {selectedVendor.category || 'Vendor Performance Analysis'}
                                        </p>
                                    </div>
                                    <Button variant="ghost" size="sm" onClick={() => setSelectedVendor(null)}>Close Analysis</Button>
                                </div>

                                {selectedVendor.insight ? (
                                    <div className="space-y-6">
                                        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                            {[
                                                { label: 'Reliability Score', value: `${selectedVendor.insight.reliabilityScore}%`, icon: ShieldCheck, color: 'text-emerald-500' },
                                                { label: 'Avg Lead Time', value: `${selectedVendor.insight.averageLeadTime} days`, icon: Clock, color: 'text-blue-500' },
                                                { label: 'Supply Risk', value: selectedVendor.insight.supplyRisk, icon: AlertOctagon, color: selectedVendor.insight.supplyRisk === 'High' ? 'text-red-500' : 'text-emerald-500' },
                                                { label: 'Segment', value: selectedVendor.insight.segment, icon: Activity, color: 'text-violet-500' },
                                            ].map((stat, i) => (
                                                <div key={i} className={cn("p-4 rounded-lg", isDark ? "bg-[#1a1d21]" : "bg-white")}>
                                                    <div className="flex items-center gap-2 mb-2">
                                                        <stat.icon className={stat.color} size={16} />
                                                        <span className={cn("text-xs font-medium", isDark ? "text-gray-400" : "text-gray-500")}>{stat.label}</span>
                                                    </div>
                                                    <p className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>{stat.value}</p>
                                                </div>
                                            ))}
                                        </div>

                                        <AIAnalysisPanel
                                            type="financial"
                                            data={selectedVendor.insight}
                                            isDark={isDark}
                                            onAnalyze={() => handleCalculate(selectedVendor.id)}
                                            loading={calculating}
                                            aiData={{
                                                reasoning: selectedVendor.insight.aiReasoning,
                                                strategy: selectedVendor.insight.aiStrategy,
                                                nextBestAction: selectedVendor.insight.nextBestAction,
                                                healthScore: selectedVendor.insight.reliabilityScore
                                            }}
                                        />
                                    </div>
                                ) : (
                                    <div className="text-center py-10">
                                        <Button onClick={() => handleCalculate(selectedVendor.id)} disabled={calculating}>
                                            {calculating ? <Loader2 className="animate-spin mr-2" /> : <Sparkles className="mr-2" />}
                                            Generate AI Performance Insights
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    )}

                    {/* Vendors List */}
                    <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                        <div className={cn("p-4 flex items-center gap-4 border-b", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                            <div className="relative flex-1">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search vendors..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className={cn("w-full pl-9 pr-4 py-2 rounded-lg border text-sm", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300 text-gray-900")}
                                />
                            </div>
                        </div>

                        {loading ? (
                            <div className="flex items-center justify-center py-20"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
                        ) : filteredVendors.length === 0 ? (
                            <div className="text-center py-20">
                                <Truck size={48} className="mx-auto text-gray-400 mb-4" />
                                <p className={cn("text-lg font-medium", isDark ? "text-gray-300" : "text-gray-700")}>No vendors found</p>
                            </div>
                        ) : (
                            <table className="w-full">
                                <thead className={cn("text-xs uppercase", isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-50 text-gray-600")}>
                                    <tr>
                                        <th className="px-4 py-3 text-left">Vendor</th>
                                        <th className="px-4 py-3 text-left">Segment</th>
                                        <th className="px-4 py-3 text-right">Reliability</th>
                                        <th className="px-4 py-3 text-right">Risk</th>
                                        <th className="px-4 py-3 text-center">Action</th>
                                    </tr>
                                </thead>
                                <tbody className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-200")}>
                                    {filteredVendors.map((vendor) => {
                                        const insight = vendor.insight;
                                        const config = segmentConfig[insight?.segment] || segmentConfig.New;
                                        const Icon = config.icon;
                                        const isSelected = selectedVendor?.id === vendor.id;

                                        return (
                                            <tr key={vendor.id}
                                                className={cn("transition-colors",
                                                    isSelected ? (isDark ? "bg-blue-600/10" : "bg-blue-50") : (isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50")
                                                )}>
                                                <td className="px-4 py-3">
                                                    <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{vendor.name}</p>
                                                    <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>{vendor.email}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={cn("inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium", config.bg, config.color)}>
                                                        <Icon size={12} />{insight?.segment || 'New'}
                                                    </span>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    <div className="flex flex-col items-end">
                                                        <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                            {insight?.reliabilityScore ? `${insight.reliabilityScore}%` : '-'}
                                                        </span>
                                                        {insight?.lateDeliveryCount > 0 && (
                                                            <span className="text-[10px] text-red-500">{insight.lateDeliveryCount} late</span>
                                                        )}
                                                    </div>
                                                </td>
                                                <td className="px-4 py-3 text-right">
                                                    {insight?.supplyRisk ? (
                                                        <Badge variant="outline" className={cn(
                                                            insight.supplyRisk === 'High' ? "text-red-500 border-red-500/30 bg-red-500/10" :
                                                                insight.supplyRisk === 'Medium' ? "text-amber-500 border-amber-500/30 bg-amber-500/10" :
                                                                    "text-emerald-500 border-emerald-500/30 bg-emerald-500/10"
                                                        )}>
                                                            {insight.supplyRisk}
                                                        </Badge>
                                                    ) : '-'}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <Button variant="ghost" size="sm" onClick={() => setSelectedVendor(vendor)}>
                                                        Analyze <ChevronRight size={14} className="ml-1" />
                                                    </Button>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}

// Helper components for icons not in lucide-react (using fallback or simple Lucide ones)
const Sparkles = (props: any) => <Star {...props} />;
const Badge = ({ children, variant, className }: any) => (
    <span className={cn("px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider", className)}>
        {children}
    </span>
);
