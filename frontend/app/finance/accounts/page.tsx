'use client';

import { useState, useEffect } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
    Plus, Search, Landmark, ChevronRight, ChevronDown,
    Folder, FileText, MoreVertical, Edit2, Trash2, Filter
} from 'lucide-react';
import { accountApi } from '@/lib/api-client';
import { motion, AnimatePresence } from 'framer-motion';

interface Account {
    id: string;
    name: string;
    code: string;
    type: string;
    category: string;
    balance: string;
    parentAccountId: string | null;
    childAccounts?: Account[];
}

export default function ChartOfAccountsPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();

    const [accounts, setAccounts] = useState<Account[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchQuery, setSearchQuery] = useState('');
    const [expandedNodes, setExpandedNodes] = useState<Set<string>>(new Set());

    useEffect(() => {
        loadAccounts();
    }, []);

    const loadAccounts = async () => {
        try {
            const res = await accountApi.getAll();
            const allAccounts: Account[] = res.data.data || [];

            // Build hierarchy
            const accountMap = new Map<string, Account>();
            allAccounts.forEach(acc => accountMap.set(acc.id, { ...acc, childAccounts: [] }));

            const rootAccounts: Account[] = [];
            accountMap.forEach(acc => {
                if (acc.parentAccountId && accountMap.has(acc.parentAccountId)) {
                    accountMap.get(acc.parentAccountId)?.childAccounts?.push(acc);
                } else {
                    rootAccounts.push(acc);
                }
            });

            setAccounts(rootAccounts);

            // Expand top level by default
            const initialExpanded = new Set<string>();
            rootAccounts.forEach(acc => initialExpanded.add(acc.id));
            setExpandedNodes(initialExpanded);

        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to load chart of accounts',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const toggleNode = (id: string) => {
        const newExpanded = new Set(expandedNodes);
        if (newExpanded.has(id)) {
            newExpanded.delete(id);
        } else {
            newExpanded.add(id);
        }
        setExpandedNodes(newExpanded);
    };

    const renderAccount = (account: Account, level: number = 0) => {
        const isExpanded = expandedNodes.has(account.id);
        const hasChildren = account.childAccounts && account.childAccounts.length > 0;
        const isGroup = account.category === 'Group';

        return (
            <div key={account.id} className="w-full">
                <div
                    className={cn(
                        "flex items-center py-2 px-4 hover:bg-black/5 rounded-lg transition-colors group cursor-pointer",
                        isDark ? "hover:bg-white/5" : "hover:bg-gray-100"
                    )}
                    style={{ paddingLeft: `${level * 24 + 16}px` }}
                    onClick={() => hasChildren && toggleNode(account.id)}
                >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                        {hasChildren ? (
                            isExpanded ? <ChevronDown className="w-4 h-4 text-gray-400" /> : <ChevronRight className="w-4 h-4 text-gray-400" />
                        ) : (
                            <div className="w-4" />
                        )}

                        {isGroup ? (
                            <Folder className={cn("w-4 h-4", isDark ? "text-blue-400" : "text-blue-500")} />
                        ) : (
                            <FileText className={cn("w-4 h-4", isDark ? "text-emerald-400" : "text-emerald-500")} />
                        )}

                        <div className="flex flex-col min-w-0">
                            <div className="flex items-center gap-2">
                                <span className={cn(
                                    "text-sm font-medium truncate",
                                    isGroup ? "font-bold uppercase tracking-tight text-[11px]" : "font-semibold",
                                    isDark ? "text-white" : "text-gray-900"
                                )}>
                                    {account.name}
                                </span>
                                {account.code && (
                                    <span className="text-[10px] font-mono text-gray-500 bg-gray-500/10 px-1.5 rounded">
                                        {account.code}
                                    </span>
                                )}
                            </div>
                            {!isGroup && (
                                <span className="text-[10px] text-gray-500 uppercase font-bold">
                                    {account.type}
                                </span>
                            )}
                        </div>
                    </div>

                    <div className="flex items-center gap-6">
                        {!isGroup && (
                            <div className="text-right min-w-[120px]">
                                <span className={cn(
                                    "text-sm font-mono font-bold",
                                    Number(account.balance) > 0 ? "text-emerald-500" : Number(account.balance) < 0 ? "text-rose-500" : "text-gray-500"
                                )}>
                                    ₹{Math.abs(Number(account.balance)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    {Number(account.balance) > 0 ? ' Dr' : Number(account.balance) < 0 ? ' Cr' : ''}
                                </span>
                            </div>
                        )}

                        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-2">
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-400 hover:text-blue-400">
                                <Edit2 className="w-3.5 h-3.5" />
                            </Button>
                            <Button variant="ghost" size="icon" className="h-8 w-8 text-gray-400 hover:text-rose-400">
                                <Trash2 className="w-3.5 h-3.5" />
                            </Button>
                        </div>
                    </div>
                </div>

                <AnimatePresence>
                    {isExpanded && hasChildren && (
                        <motion.div
                            initial={{ height: 0, opacity: 0 }}
                            animate={{ height: 'auto', opacity: 1 }}
                            exit={{ height: 0, opacity: 0 }}
                            className="overflow-hidden"
                        >
                            {account.childAccounts?.map(child => renderAccount(child, level + 1))}
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        );
    };

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f7fa]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-16 px-8 flex items-center justify-between border-b ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'
                    }`}>
                    <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-xl ${isDark ? 'bg-blue-500/10' : 'bg-blue-50'}`}>
                            <Landmark className={`w-6 h-6 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                        </div>
                        <div>
                            <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Chart of Accounts
                            </h1>
                            <p className="text-xs text-gray-500">Manage your ledger hierarchy and groups</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
                            <Input
                                placeholder="Search ledgers..."
                                className={`pl-10 h-10 w-64 ${isDark ? 'bg-[#1a1d21] border-[#2d3239] text-white' : 'bg-gray-50 border-gray-200'}`}
                                value={searchQuery}
                                onChange={(e) => setSearchQuery(e.target.value)}
                            />
                        </div>
                        <Button className="bg-blue-600 hover:bg-blue-700 text-white gap-2 font-semibold shadow-lg shadow-blue-600/20">
                            <Plus className="w-4 h-4" /> New Account
                        </Button>
                    </div>
                </header>

                <div className="flex-1 overflow-y-auto p-8">
                    <Card className={`border-none shadow-xl overflow-hidden p-4 ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-20 gap-4">
                                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                                <p className="text-sm text-gray-500">Loading your hierarchy...</p>
                            </div>
                        ) : (
                            <div className="space-y-1">
                                {accounts.length > 0 ? (
                                    accounts.map(acc => renderAccount(acc))
                                ) : (
                                    <div className="text-center py-20">
                                        <p className="text-gray-500">No accounts found.</p>
                                    </div>
                                )}
                            </div>
                        )}
                    </Card>
                </div>
            </div>
        </div>
    );
}

function cn(...classes: any[]) {
    return classes.filter(Boolean).join(' ');
}
