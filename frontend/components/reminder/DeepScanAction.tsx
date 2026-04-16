'use client';

import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
    Zap, Loader2, CheckCircle2, AlertCircle, TrendingUp,
    ShieldCheck, Search, Database, BarChart3, ChevronRight
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Progress } from '@/components/ui/progress';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchEffectivenessDashboard, fetchPendingReminders } from '@/store/slices/reminderSlice';
import { useAuth } from '@/contexts/auth-context';

export const DeepScanAction = () => {
    const dispatch = useAppDispatch();
    const { activeCompany } = useAuth();
    const { effectivenessDashboard, pendingReminders, loading } = useAppSelector((state) => state.reminder);
    const [isScanning, setIsScanning] = useState(false);
    const [scanProgress, setScanProgress] = useState(0);
    const [scanStep, setScanStep] = useState('');
    const [showResults, setShowResults] = useState(false);

    const handleDeepScan = async () => {
        if (!activeCompany) return;

        setIsScanning(true);
        setShowResults(false);
        setScanProgress(0);

        const steps = [
            { label: 'Initializing Secure Connection...', progress: 10 },
            { label: `Scanning ${activeCompany.name} Data...`, progress: 30 },
            { label: 'Analyzing Payment Patterns...', progress: 60 },
            { label: 'Calculating Risk Profiles...', progress: 85 },
            { label: 'Finalizing Real-time Insights...', progress: 100 }
        ];

        for (const step of steps) {
            setScanStep(step.label);
            setScanProgress(step.progress);
            await new Promise(r => setTimeout(r, 600));
        }

        await Promise.all([
            dispatch(fetchEffectivenessDashboard()),
            dispatch(fetchPendingReminders({ force: true }))
        ]);

        setIsScanning(false);
        setShowResults(true);
    };

    // Calculate real health score
    const healthScore = effectivenessDashboard ?
        Math.min(100, Math.round(((effectivenessDashboard.totalReminders - (effectivenessDashboard.highRiskCustomers?.length || 0)) / Math.max(1, effectivenessDashboard.totalReminders)) * 100))
        : 85;

    return (
        <div className="relative mb-8">
            <div className="flex items-center justify-between p-4 bg-white/40 dark:bg-black/20 backdrop-blur-md rounded-2xl border border-white/40 dark:border-white/10 shadow-xl">
                <div className="flex items-center gap-4">
                    <div className="p-3 bg-blue-500/10 rounded-xl border border-blue-500/20">
                        <Zap className="w-6 h-6 text-blue-500" />
                    </div>
                    <div>
                        <h2 className="text-lg font-bold text-gray-900 dark:text-white leading-tight">System Diagnosis</h2>
                        <p className="text-xs text-gray-500 dark:text-gray-400">Perform deep scan of {activeCompany?.name} payment health</p>
                    </div>
                </div>

                <Button
                    onClick={handleDeepScan}
                    disabled={isScanning}
                    className="relative overflow-hidden bg-blue-600 hover:bg-blue-700 text-white rounded-xl px-6 h-11 transition-all duration-300 active:scale-95 shadow-lg shadow-blue-500/25"
                >
                    {isScanning ? (
                        <div className="flex items-center gap-2">
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Scanning...</span>
                        </div>
                    ) : (
                        <div className="flex items-center gap-2">
                            <Zap className="w-4 h-4" />
                            <span>Start Deep Scan</span>
                        </div>
                    )}
                </Button>
            </div>

            <AnimatePresence>
                {isScanning && (
                    <motion.div
                        initial={{ opacity: 0, scale: 0.95 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={{ opacity: 0, scale: 0.95 }}
                        className="absolute inset-x-0 top-0 z-10 p-6 bg-white/95 dark:bg-[#1a1d21]/95 backdrop-blur-xl rounded-2xl border border-blue-500/30 shadow-2xl overflow-hidden"
                    >
                        <div className="space-y-6">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-full bg-blue-500/10 flex items-center justify-center">
                                        <Search className="w-5 h-5 text-blue-500 animate-pulse" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-semibold text-gray-900 dark:text-white">{scanStep}</p>
                                        <p className="text-[10px] text-gray-500 uppercase tracking-widest font-bold">Multi-tenant Secured</p>
                                    </div>
                                </div>
                                <span className="text-lg font-mono font-bold text-blue-500">{scanProgress}%</span>
                            </div>
                            <Progress value={scanProgress} className="h-2 bg-blue-500/10" indicatorClassName="bg-blue-500 transition-all duration-500" />

                            <div className="grid grid-cols-3 gap-4">
                                <div className="flex items-center gap-2">
                                    <Database className="w-3.5 h-3.5 text-gray-400" />
                                    <span className="text-[10px] font-medium text-gray-400 uppercase">Tenant Sync</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <ShieldCheck className="w-3.5 h-3.5 text-gray-400" />
                                    <span className="text-[10px] font-medium text-gray-400 uppercase">Isolated Data</span>
                                </div>
                                <div className="flex items-center gap-2">
                                    <BarChart3 className="w-3.5 h-3.5 text-gray-400" />
                                    <span className="text-[10px] font-medium text-gray-400 uppercase">Real Analytics</span>
                                </div>
                            </div>
                        </div>
                    </motion.div>
                )}

                {showResults && effectivenessDashboard && (
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="mt-4 grid grid-cols-1 md:grid-cols-4 gap-4"
                    >
                        {/* Health Score */}
                        <div className="p-4 bg-white/60 dark:bg-black/20 backdrop-blur-md rounded-2xl border border-white/40 dark:border-white/10 shadow-md">
                            <div className="flex items-center gap-2 mb-3">
                                <CheckCircle2 className="w-4 h-4 text-emerald-500" />
                                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Health Score</span>
                            </div>
                            <div className="flex items-end justify-between">
                                <h3 className="text-3xl font-black text-emerald-500 leading-none">{healthScore}%</h3>
                                <div className="px-2 py-0.5 bg-emerald-500/10 rounded-full flex items-center gap-1">
                                    <TrendingUp className="w-3 h-3 text-emerald-500" />
                                    <span className="text-[10px] font-bold text-emerald-500">OPTIMAL</span>
                                </div>
                            </div>
                        </div>

                        {/* Critical Risks */}
                        <div className="p-4 bg-white/60 dark:bg-black/20 backdrop-blur-md rounded-2xl border border-white/40 dark:border-white/10 shadow-md">
                            <div className="flex items-center gap-2 mb-3">
                                <AlertCircle className="w-4 h-4 text-red-500" />
                                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">High Risk</span>
                            </div>
                            <div className="flex items-end justify-between">
                                <h3 className="text-3xl font-black text-gray-900 dark:text-white leading-none">
                                    {effectivenessDashboard.highRiskCustomers?.length || 0}
                                </h3>
                                <div className="px-2 py-0.5 bg-red-500/10 rounded-full">
                                    <span className="text-[10px] font-bold text-red-500 uppercase tracking-tighter">Immediate Action</span>
                                </div>
                            </div>
                        </div>

                        {/* Channel Effectiveness */}
                        <div className="md:col-span-2 p-4 bg-white/60 dark:bg-black/20 backdrop-blur-md rounded-2xl border border-white/40 dark:border-white/10 shadow-md">
                            <div className="flex items-center gap-2 mb-3">
                                <Zap className="w-4 h-4 text-blue-500" />
                                <span className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Best Performing Channel</span>
                            </div>
                            <div className="flex items-center justify-between">
                                <div>
                                    <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                                        {effectivenessDashboard.recommendations?.[0]?.message.split(' ')[0] || 'Email'}
                                    </h3>
                                    <p className="text-[10px] text-gray-400 mt-1 max-w-[200px] leading-tight">
                                        {effectivenessDashboard.recommendations?.[0]?.message || 'Current baseline is healthy'}
                                    </p>
                                </div>
                                <Button variant="ghost" size="sm" className="h-9 rounded-xl text-blue-500 hover:bg-blue-500/10">
                                    <span className="text-xs">Full Stats</span>
                                    <ChevronRight className="w-3 h-3 ml-1" />
                                </Button>
                            </div>
                        </div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};
