'use client';

import { motion } from 'framer-motion';
import {
    BarChart3, CheckCircle2, Circle, TrendingUp, Sparkles, AlertCircle,
    Settings2, Zap, Brain, Wallet, Building2, Plus, Link2, MoreVertical, Star, Pencil, PlusCircle
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';

const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#ef4444', '#06b6d4'];

interface BankingDashboardProps {
    isDark: boolean;
    stats: any;
    aiStatus: any;
    dashboardData: any;
    settings: any;
    accounts: any[];
    onBulkReconcile: () => void;
    onSettingsClick: () => void;
    onAccountSelect: (account: any) => void;
    onAddAccount: () => void;
    onSetPrimary?: (account: any) => void;
    onEditAccount?: (account: any) => void;
    onAddTransaction?: (account: any) => void;
}

export function BankingDashboard({
    isDark, stats, aiStatus, dashboardData, settings, accounts, onBulkReconcile, onSettingsClick, onAccountSelect, onAddAccount,
    onSetPrimary, onEditAccount, onAddTransaction
}: BankingDashboardProps) {
    const formatCurrency = (amt: number) => `₹${(amt || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;

    return (
        <div className="space-y-6">

            {/* AI Status Banner */}
            <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className={`relative overflow-hidden rounded-2xl border ${isDark ? 'bg-gradient-to-r from-purple-900/30 to-blue-900/30 border-purple-500/30' : 'bg-gradient-to-r from-purple-50 to-blue-50 border-purple-200'}`}
            >
                <div className="absolute inset-0 bg-grid-pattern opacity-5" />
                <div className="relative p-6">
                    <div className="flex flex-col md:flex-row items-center justify-between gap-4">
                        <div className="flex items-center gap-4">
                            <div className={`p-3 rounded-xl ${aiStatus?.aiEnabled ? 'bg-emerald-500/20' : 'bg-amber-500/20'}`}>
                                {aiStatus?.aiEnabled ? (
                                    <Sparkles className="w-8 h-8 text-emerald-400" />
                                ) : (
                                    <AlertCircle className="w-8 h-8 text-amber-400" />
                                )}
                            </div>
                            <div>
                                <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    {aiStatus?.aiEnabled ? 'AI Engine Active' : 'AI Engine Not Configured'}
                                </h2>
                                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                    {aiStatus?.aiEnabled
                                        ? `Powered by ${aiStatus.provider} • Model: ${aiStatus.model?.split('/').pop()}`
                                        : 'Configure OPENROUTER_API_KEY to enable AI features'}
                                </p>
                            </div>
                        </div>
                        <div className="flex gap-2 w-full md:w-auto">
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={onSettingsClick}
                                className={`flex-1 md:flex-none ${isDark ? 'border-purple-500/50 text-purple-300' : ''}`}
                            >
                                <Settings2 className="w-4 h-4 mr-1" /> Settings
                            </Button>
                            <Button
                                size="sm"
                                onClick={onBulkReconcile}
                                className="flex-1 md:flex-none bg-gradient-to-r from-purple-600 to-blue-600 hover:from-purple-700 hover:to-blue-700"
                            >
                                <Zap className="w-4 h-4 mr-1" /> Bulk Reconcile
                            </Button>
                        </div>
                    </div>
                </div>
            </motion.div>

            {/* Quick Stats Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                    { label: 'Total Transactions', value: stats?.overview?.totalTransactions || 0, icon: BarChart3, color: 'blue' },
                    { label: 'Reconciled', value: stats?.overview?.reconciledCount || 0, icon: CheckCircle2, color: 'emerald' },
                    { label: 'Pending', value: stats?.overview?.unreconciledCount || 0, icon: Circle, color: 'amber' },
                    { label: 'Automation Rate', value: `${stats?.automation?.automationRate || 0}%`, icon: Brain, color: 'purple' },
                ].map((stat, i) => (
                    <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}
                    >
                        <div className="flex items-center gap-2 mb-2">
                            <stat.icon className={`w-4 h-4 text-${stat.color}-500`} />
                            <span className={`text-[10px] uppercase font-bold tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stat.label}</span>
                        </div>
                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                    </motion.div>
                ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                {/* Financial Summary */}
                <Card className={`lg:col-span-2 ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle className={isDark ? 'text-white' : ''}>Financial Health</CardTitle>
                            <CardDescription>Consolidated movements across all accounts</CardDescription>
                        </div>
                        <Wallet className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                    </CardHeader>
                    <CardContent className="space-y-6">
                        <div className="grid grid-cols-3 gap-4">
                            <div className="space-y-1">
                                <p className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Income</p>
                                <div className="flex items-center gap-1">
                                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                                    <p className="text-xl font-bold text-emerald-500">{formatCurrency(dashboardData?.totalCredit)}</p>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <p className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Expenses</p>
                                <div className="flex items-center gap-1">
                                    <div className="w-2 h-2 rounded-full bg-red-500" />
                                    <p className="text-xl font-bold text-red-500">{formatCurrency(dashboardData?.totalDebit)}</p>
                                </div>
                            </div>
                            <div className="space-y-1">
                                <p className={`text-xs font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Closing Balance</p>
                                <div className="flex items-center gap-1">
                                    <div className="w-2 h-2 rounded-full bg-blue-500" />
                                    <p className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(dashboardData?.closingBalance)}</p>
                                </div>
                            </div>
                        </div>

                        {/* Linked Accounts */}
                        <div className="mt-8">
                            <div className="flex items-center justify-between mb-4">
                                <h4 className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Linked Bank Accounts</h4>
                                {accounts.length === 0 && (
                                    <Button
                                        size="sm"
                                        onClick={onAddAccount}
                                        className="bg-blue-600 hover:bg-blue-700 text-white gap-2"
                                    >
                                        <Plus className="w-4 h-4" /> Add Account
                                    </Button>
                                )}
                            </div>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                                {[...accounts].sort((a, b) => b.isPrimary ? 1 : a.isPrimary ? -1 : 0).map((acc) => (
                                    <div
                                        key={acc.id}
                                        onClick={() => onAccountSelect(acc)}
                                        className={`p-4 rounded-lg border cursor-pointer transition-all relative group ${isDark ? 'bg-[#2d3136] border-[#3d4148] hover:border-blue-500' : 'bg-gray-50 border-gray-200 hover:border-blue-400'}`}
                                    >
                                        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity" onClick={(e) => e.stopPropagation()}>
                                            <DropdownMenu>
                                                <DropdownMenuTrigger asChild>
                                                    <Button variant="ghost" size="sm" className="h-7 w-7 p-0">
                                                        <MoreVertical className="w-4 h-4" />
                                                    </Button>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                                    {!acc.isPrimary && (
                                                        <DropdownMenuItem onClick={() => onSetPrimary?.(acc)} className={isDark ? 'text-gray-300 focus:bg-[#2d3136]' : ''}>
                                                            <Star className="w-4 h-4 mr-2" /> Set as Primary
                                                        </DropdownMenuItem>
                                                    )}
                                                    <DropdownMenuItem onClick={() => onEditAccount?.(acc)} className={isDark ? 'text-gray-300 focus:bg-[#2d3136]' : ''}>
                                                        <Pencil className="w-4 h-4 mr-2" /> Edit Account
                                                    </DropdownMenuItem>
                                                    <DropdownMenuItem onClick={() => onAddTransaction?.(acc)} className={isDark ? 'text-gray-300 focus:bg-[#2d3136]' : ''}>
                                                        <PlusCircle className="w-4 h-4 mr-2" /> Add Transaction
                                                    </DropdownMenuItem>
                                                </DropdownMenuContent>
                                            </DropdownMenu>
                                        </div>
                                        <div className="flex items-center justify-between mb-2">
                                            <div className="flex items-center gap-2">
                                                <Building2 className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{acc.accountName || acc.bankName}</span>
                                            </div>
                                            {acc.isPrimary && <span className="text-xs px-2 py-0.5 rounded-full bg-blue-600 text-white">Primary</span>}
                                        </div>
                                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>****{acc.accountNumber?.slice(-4)}</p>
                                        <div className="flex items-center justify-between mt-2">
                                            <span className={`text-lg font-bold ${(acc.currentBalance || 0) >= 0 ? 'text-emerald-500' : 'text-red-500'}`}>
                                                {formatCurrency(acc.currentBalance)}
                                            </span>
                                            {acc.unreconciledCount > 0 && (
                                                <span className="text-xs px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-500">
                                                    {acc.unreconciledCount} pending
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Category Breakdown */}
                <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <CardHeader>
                        <CardTitle className={isDark ? 'text-white' : ''}>Spend Analysis</CardTitle>
                        <CardDescription>Spending by category</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="h-[300px] w-full">
                            <ResponsiveContainer width="100%" height="100%">
                                <PieChart>
                                    <Pie
                                        data={dashboardData?.categorySummary || []}
                                        cx="50%"
                                        cy="50%"
                                        innerRadius={60}
                                        outerRadius={80}
                                        paddingAngle={5}
                                        dataKey="total"
                                        nameKey="category"
                                    >
                                        {(dashboardData?.categorySummary || []).map((entry: any, index: number) => (
                                            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                                        ))}
                                    </Pie>
                                    <Tooltip
                                        contentStyle={{ backgroundColor: isDark ? '#232629' : 'white', borderColor: isDark ? '#2d3136' : '#e5e7eb' }}
                                        itemStyle={{ color: isDark ? 'white' : 'black' }}
                                    />
                                    <Legend />
                                </PieChart>
                            </ResponsiveContainer>
                        </div>
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
