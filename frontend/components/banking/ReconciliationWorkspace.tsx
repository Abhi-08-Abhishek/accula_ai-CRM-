'use client';

import {
    CheckCircle2, Link2, RefreshCw, Loader2,
    Sparkles, Brain, Info
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { motion, AnimatePresence } from 'framer-motion';
import { format } from 'date-fns';

interface ReconciliationWorkspaceProps {
    isDark: boolean;
    unreconciled: any[];
    loading: boolean;
    onReconcile: (txnId: string, matchType?: string, matchId?: string) => void;
    onMagicReconcile: () => void;
    magicLoading: boolean;
    onMarkManual?: (txn: any) => void;
    onChooseMatch?: (txn: any) => void;
    onViewPatterns?: () => void;
}

export function ReconciliationWorkspace({
    isDark, unreconciled, loading, onReconcile, onMagicReconcile, magicLoading,
    onMarkManual, onChooseMatch, onViewPatterns
}: ReconciliationWorkspaceProps) {
    const formatCurrency = (amt: number) => `₹${(amt || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    const formatDate = (d: string) => format(new Date(d), 'dd MMM yyyy');

    if (loading) {
        return (
            <div className="py-20 text-center">
                <Loader2 className="animate-spin h-10 w-10 mx-auto text-blue-600 mb-4" />
                <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Analyzing transactions for potential matches...</p>
            </div>
        );
    }

    if (unreconciled.length === 0) {
        return (
            <div className="py-20 text-center">
                <div className="w-16 h-16 bg-emerald-100 dark:bg-emerald-900/30 rounded-full flex items-center justify-center mx-auto mb-4">
                    <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                </div>
                <h3 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>All Caught Up!</h3>
                <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Every bank transaction is matched and reconciled.</p>
            </div>
        );
    }

    return (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Main Reconciliation List */}
            <div className="lg:col-span-2 space-y-4">
                <div className="flex items-center justify-between">
                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        Pending Transactions ({unreconciled.length})
                    </h3>
                    <Button
                        size="sm"
                        onClick={onMagicReconcile}
                        disabled={magicLoading}
                        className="bg-gradient-to-r from-purple-600 to-indigo-600 border-none text-white shadow-lg shadow-purple-500/20"
                    >
                        {magicLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Sparkles className="w-4 h-4 mr-2" />}
                        Run Magic Reconcile
                    </Button>
                </div>

                <div className="space-y-3">
                    {unreconciled.map((txn, idx) => (
                        <motion.div
                            key={txn.id}
                            initial={{ opacity: 0, x: -10 }}
                            animate={{ opacity: 1, x: 0 }}
                            transition={{ delay: idx * 0.05 }}
                            className={`group p-4 rounded-xl border transition-all ${isDark ? 'bg-[#232629] border-[#2d3136] hover:border-purple-500/50' : 'bg-white border-gray-100 hover:shadow-md'}`}
                        >
                            <div className="flex items-start justify-between mb-4">
                                <div className="space-y-1">
                                    <div className="flex items-center gap-2">
                                        <Badge variant="outline" className={`text-[10px] font-bold ${txn.type === 'Deposit' ? 'text-emerald-500 border-emerald-500/30' : 'text-red-500 border-red-500/30'}`}>
                                            {txn.type === 'Deposit' ? 'MONEY IN' : 'MONEY OUT'}
                                        </Badge>
                                        <span className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{formatDate(txn.date)}</span>
                                    </div>
                                    <p className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{txn.description}</p>
                                    {txn.reference && <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Ref: {txn.reference}</p>}
                                </div>
                                <div className="text-right">
                                    <p className={`text-xl font-bold ${txn.type === 'Deposit' ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {txn.type === 'Deposit' ? '+' : '-'}{formatCurrency(txn.amount)}
                                    </p>
                                </div>
                            </div>

                            {/* Suggestions Section */}
                            <AnimatePresence>
                                {txn.suggestedMatches?.length > 0 && (
                                    <motion.div
                                        initial={{ opacity: 0, height: 0 }}
                                        animate={{ opacity: 1, height: 'auto' }}
                                        className={`mt-4 pt-4 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-50'}`}
                                    >
                                        <div className="flex items-center gap-2 mb-3">
                                            <Brain className={`w-3 h-3 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                                            <span className={`text-[10px] font-bold uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>AI Match Suggestions</span>
                                        </div>
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                                            {txn.suggestedMatches.map((match: any, mIdx: number) => (
                                                <div
                                                    key={mIdx}
                                                    onClick={() => onReconcile(txn.id, match.type, match.id)}
                                                    className={`p-3 rounded-lg border cursor-pointer transition-all flex items-center justify-between ${isDark ? 'bg-[#1a1d21] border-[#2d3136] hover:border-emerald-500/50' : 'bg-gray-50 border-gray-100 hover:border-emerald-500/50 hover:bg-emerald-50/10'}`}
                                                >
                                                    <div className="space-y-1">
                                                        <div className="flex items-center gap-2">
                                                            <span className={`text-[10px] font-bold uppercase ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{match.type}</span>
                                                            {match.confidence === 'high' && (
                                                                <Badge className="bg-emerald-500 text-white border-none text-[8px] h-4">98% Match</Badge>
                                                            )}
                                                        </div>
                                                        <p className={`text-xs font-semibold ${isDark ? 'text-gray-200' : 'text-gray-800'}`}>{match.reference}</p>
                                                        <p className="text-[10px] text-gray-500">{formatCurrency(match.amount)}</p>
                                                    </div>
                                                    <div className={`p-1.5 rounded-full ${isDark ? 'bg-emerald-500/10' : 'bg-emerald-50'} text-emerald-500 opacity-0 group-hover:opacity-100 transition-opacity`}>
                                                        <CheckCircle2 className="w-4 h-4" />
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </motion.div>
                                )}
                            </AnimatePresence>

                            <div className="mt-4 flex items-center justify-between opacity-0 group-hover:opacity-100 transition-opacity">
                                <Button variant="ghost" size="sm" className={`text-xs ${isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500'}`} onClick={() => onMarkManual ? onMarkManual(txn) : onReconcile(txn.id, 'manual')}>
                                    <RefreshCw className="w-3 h-3 mr-1" /> Mark as manual
                                </Button>
                                <Button size="sm" variant="ghost" className="text-xs text-blue-500 hover:text-blue-600" onClick={() => onChooseMatch ? onChooseMatch(txn) : onReconcile(txn.id)}>
                                    <Link2 className="w-3 h-3 mr-1" /> Choose Match manually
                                </Button>
                            </div>
                        </motion.div>
                    ))}
                </div>
            </div>

            {/* Sidebar Tools */}
            <div className="space-y-6">
                <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <CardHeader className="pb-3 border-b border-dashed mb-4">
                        <CardTitle className={`text-sm flex items-center gap-2 ${isDark ? 'text-white' : ''}`}>
                            <Info className="w-4 h-4 text-blue-500" />
                            Help & Tips
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-1">
                            <p className={`text-xs font-bold uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Smart Matching</p>
                            <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                The AI engine looks for Invoices, Bills, and Expenses that match the Amount and Date within a 3-day window.
                            </p>
                        </div>
                        <div className="space-y-1">
                            <p className={`text-xs font-bold uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>TDS Handling</p>
                            <p className={`text-xs leading-relaxed ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                If a payment is lower than the invoice due to TDS, use the manual reconcile window to enter the TDS amount.
                            </p>
                        </div>
                    </CardContent>
                </Card>

                <div className={`p-6 rounded-xl border text-center ${isDark ? 'bg-gradient-to-b from-purple-500/10 to-transparent border-purple-500/20' : 'bg-gradient-to-b from-purple-50 to-transparent border-purple-100'}`}>
                    <Brain className={`w-8 h-8 mx-auto mb-3 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                    <h4 className={`font-semibold mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>AI Learning</h4>
                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'} mb-4`}>
                        Reconciling transactions manually helps the AI learn your patterns.
                    </p>
                    <Button variant="outline" size="sm" className="w-full text-[10px] font-bold uppercase tracking-widest border-purple-500/30 text-purple-500 hover:bg-purple-500 hover:text-white transition-all" onClick={onViewPatterns}>
                        View Learned Patterns
                    </Button>
                </div>
            </div>
        </div>
    );
}
