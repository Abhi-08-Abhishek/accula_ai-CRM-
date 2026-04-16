'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
    Plus, Search, Filter, Calendar, FileText,
    ChevronRight, MoreVertical, Trash2, ShieldAlert,
    ArrowRightLeft, Download, RotateCcw, Loader2
} from 'lucide-react';
import { journalApi, accountingApi } from '@/lib/api-client';
import { format } from 'date-fns';

interface JournalEntry {
    id: string;
    date: string;
    reference: string;
    description: string;
    amount: number;
    entryType: string;
    metadata?: {
        isVoided?: boolean;
        entries?: any[];
    }
}

export default function JournalVouchersPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [vouchers, setVouchers] = useState<JournalEntry[]>([]);
    const [loading, setLoading] = useState(true);
    const [isScanning, setIsScanning] = useState(false);
    const [search, setSearch] = useState('');
    const [activeType, setActiveType] = useState('all');

    useEffect(() => {
        if (activeCompany) {
            loadVouchers();
        }
    }, [activeCompany, activeType]);

    const loadVouchers = async () => {
        setLoading(true);
        try {
            const params = activeType !== 'all' ? { type: activeType } : {};
            const res = await journalApi.getVouchers(params);
            setVouchers(res.data.data || []);
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to load journal vouchers',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleDeepScan = async () => {
        setIsScanning(true);
        toast({
            title: 'Deep Scan Started',
            description: 'Analyzing transactions and generating missing journal entries...',
        });

        try {
            const res = await accountingApi.runSync(false); // DryRun: false to actually perform sync
            toast({
                title: 'Deep Scan Complete',
                description: res.data.message || 'Accounting sync completed successfully',
            });
            loadVouchers();
        } catch (err: any) {
            toast({
                title: 'Scan Failed',
                description: err.response?.data?.message || 'Failed to complete accounting sync',
                variant: 'destructive',
            });
        } finally {
            setIsScanning(false);
        }
    };

    const handleVoid = async (id: string) => {
        if (!confirm('Are you sure you want to void this voucher? This will create a reversal entry in the GL.')) return;

        try {
            await journalApi.voidVoucher(id);
            toast({
                title: 'Success',
                description: 'Voucher voided successfully',
            });
            loadVouchers();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to void voucher',
                variant: 'destructive',
            });
        }
    };

    const filteredVouchers = vouchers.filter(v =>
        v.description?.toLowerCase().includes(search.toLowerCase()) ||
        v.reference?.toLowerCase().includes(search.toLowerCase())
    );

    const getVoucherTypeColor = (type: string) => {
        switch (type) {
            case 'journal': return 'bg-purple-500/10 text-purple-500 border-purple-500/20';
            case 'receipt': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
            case 'payment': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
            case 'contra': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
            default: return 'bg-gray-500/10 text-gray-500 border-gray-500/20';
        }
    };

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f7fa]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-16 px-8 flex items-center justify-between border-b ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'
                    }`}>
                    <div className="flex items-center gap-3">
                        <div className="p-2 bg-blue-600 rounded-lg">
                            <FileText className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Journal Vouchers
                            </h1>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                Manage manual adjusting entries and non-cash transactions
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            variant="outline"
                            onClick={handleDeepScan}
                            disabled={isScanning}
                            className={`gap-2 border-blue-600/30 font-semibold ${isDark ? 'text-blue-400 hover:bg-blue-600/10' : 'text-blue-600 hover:bg-blue-50'
                                }`}
                        >
                            {isScanning ? (
                                <>
                                    <Loader2 className="w-4 h-4 animate-spin" />
                                    Scanning...
                                </>
                            ) : (
                                <>
                                    <ShieldAlert className="w-4 h-4" />
                                    Deep Scan
                                </>
                            )}
                        </Button>
                        <Button
                            onClick={() => router.push('/finance/journal-vouchers/new')}
                            className="bg-blue-600 hover:bg-blue-700 text-white gap-2 font-semibold shadow-lg shadow-blue-600/20"
                        >
                            <Plus className="w-4 h-4" /> New Voucher
                        </Button>
                    </div>
                </header>

                {/* Filters & Search */}
                <main className="flex-1 overflow-y-auto p-6 px-8 space-y-4">
                    <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide w-full md:w-auto">
                            {['all', 'journal', 'receipt', 'payment', 'contra'].map((type) => (
                                <button
                                    key={type}
                                    onClick={() => setActiveType(type)}
                                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all border whitespace-nowrap ${activeType === type
                                        ? 'bg-blue-600 border-blue-600 text-white'
                                        : isDark
                                            ? 'bg-[#23262d] border-[#2d3239] text-gray-400 hover:text-gray-200'
                                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                                        }`}
                                >
                                    {type.toUpperCase()}
                                </button>
                            ))}
                        </div>

                        <div className="relative w-full md:w-80">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <Input
                                placeholder="Search by reference or notes..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className={`pl-10 ${isDark
                                    ? 'bg-[#23262d] border-[#2d3239] text-white focus:ring-blue-600'
                                    : 'bg-white border-gray-200 focus:ring-blue-500'
                                    }`}
                            />
                        </div>
                    </div>

                    <Card className={`overflow-hidden border-none shadow-xl ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                        <div className="overflow-x-auto">
                            <table className="w-full text-left">
                                <thead>
                                    <tr className={`text-xs font-bold uppercase tracking-wider border-b ${isDark ? 'bg-[#23262d] text-gray-400 border-[#2d3239]' : 'bg-gray-50 text-gray-500 border-gray-200'
                                        }`}>
                                        <th className="px-6 py-4">Date</th>
                                        <th className="px-6 py-4">Voucher No / Ref</th>
                                        <th className="px-6 py-4">Type</th>
                                        <th className="px-6 py-4">Particulars</th>
                                        <th className="px-6 py-4 text-right">Amount</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200/5">
                                    {loading ? (
                                        [...Array(5)].map((_, i) => (
                                            <tr key={i} className="animate-pulse">
                                                <td colSpan={7} className="px-6 py-4">
                                                    <div className={`h-12 w-full rounded-lg ${isDark ? 'bg-[#23262d]' : 'bg-gray-100'}`} />
                                                </td>
                                            </tr>
                                        ))
                                    ) : filteredVouchers.length === 0 ? (
                                        <tr>
                                            <td colSpan={7} className="px-6 py-20 text-center">
                                                <div className="flex flex-col items-center gap-3">
                                                    <RotateCcw className="w-10 h-10 text-gray-500" />
                                                    <h3 className={`text-lg font-semibold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>No Vouchers Found</h3>
                                                    <p className="text-sm text-gray-500">Try adjusting your filters or search query.</p>
                                                    <Button
                                                        variant="outline"
                                                        onClick={() => router.push('/finance/journal-vouchers/new')}
                                                        className="mt-2"
                                                    >
                                                        Create Your First Voucher
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredVouchers.map((v) => (
                                            <tr
                                                key={v.id}
                                                className={`text-sm transition-colors hover:bg-black/5 cursor-pointer ${isDark ? 'text-gray-300' : 'text-gray-700'
                                                    }`}
                                                onClick={() => router.push(`/finance/journal-vouchers/${v.id}`)}
                                            >
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    {format(new Date(v.date), 'dd MMM yyyy')}
                                                </td>
                                                <td className="px-6 py-4 font-mono font-medium">
                                                    {v.reference || 'N/A'}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <Badge className={`uppercase text-[10px] ${getVoucherTypeColor(v.entryType)}`}>
                                                        {v.entryType}
                                                    </Badge>
                                                </td>
                                                <td className="px-6 py-4 max-w-xs truncate">
                                                    <div className="flex flex-col">
                                                        <span className="font-semibold">{v.description || 'No description'}</span>
                                                        <span className="text-xs text-gray-500 truncate">
                                                            {v.metadata?.entries?.length || 0} Ledger lines
                                                        </span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 text-right font-bold text-blue-500">
                                                    ₹{Number(v.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="px-6 py-4">
                                                    {v.metadata?.isVoided ? (
                                                        <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20 uppercase text-[10px]">
                                                            Voided
                                                        </Badge>
                                                    ) : (
                                                        <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 uppercase text-[10px]">
                                                            Active
                                                        </Badge>
                                                    )}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-8 w-8 text-gray-400 hover:text-white hover:bg-blue-600 transition-all"
                                                            onClick={(e) => { e.stopPropagation(); router.push(`/finance/journal-vouchers/${v.id}`); }}
                                                        >
                                                            <ChevronRight className="w-4 h-4" />
                                                        </Button>
                                                        {!v.metadata?.isVoided && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                title="Void Voucher"
                                                                className="h-8 w-8 text-gray-400 hover:text-rose-500"
                                                                onClick={(e) => { e.stopPropagation(); handleVoid(v.id); }}
                                                            >
                                                                <Trash2 className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))
                                    )}
                                </tbody>
                            </table>
                        </div>
                    </Card>
                </main>
            </div>
        </div>
    );
}
