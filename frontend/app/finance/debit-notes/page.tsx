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
    Plus, Search, Filter, Calendar, Undo2,
    ChevronRight, MoreVertical, Trash2,
    Download, RotateCcw, FileText
} from 'lucide-react';
import { debitNoteApi } from '@/lib/api-client';
import { format } from 'date-fns';

interface DebitNote {
    id: string;
    creditNumber: string;
    date: string;
    vendor: {
        name: string;
    };
    totalAmount: number;
    balanceAmount: number;
    status: string;
    reason?: string;
}

export default function DebitNotesPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [notes, setNotes] = useState<DebitNote[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');

    useEffect(() => {
        if (activeCompany) {
            loadNotes();
        }
    }, [activeCompany, statusFilter]);

    const loadNotes = async () => {
        setLoading(true);
        try {
            const params: any = {};
            if (statusFilter !== 'all') params.status = statusFilter;
            const res = await debitNoteApi.getAll(params);
            setNotes(res.data.data || []);
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to load debit notes',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleVoid = async (id: string) => {
        if (!confirm('Are you sure you want to void this debit note?')) return;

        try {
            await debitNoteApi.void(id);
            toast({
                title: 'Success',
                description: 'Debit note voided successfully',
            });
            loadNotes();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to void debit note',
                variant: 'destructive',
            });
        }
    };

    const filteredNotes = notes.filter(n =>
        n.creditNumber?.toLowerCase().includes(search.toLowerCase()) ||
        n.vendor?.name?.toLowerCase().includes(search.toLowerCase()) ||
        n.reason?.toLowerCase().includes(search.toLowerCase())
    );

    const getStatusColor = (status: string) => {
        switch (status.toLowerCase()) {
            case 'open': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
            case 'closed': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
            case 'partiallyused': return 'bg-amber-500/10 text-amber-500 border-amber-500/20';
            case 'void': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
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
                        <div className="p-2 bg-amber-600 rounded-lg">
                            <Undo2 className="w-5 h-5 text-white" />
                        </div>
                        <div>
                            <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Debit Notes
                            </h1>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                Record purchase returns and vendor credits
                            </p>
                        </div>
                    </div>
                    <Button
                        onClick={() => router.push('/finance/debit-notes/new')}
                        className="bg-amber-600 hover:bg-amber-700 text-white gap-2 font-semibold shadow-lg shadow-amber-600/20"
                    >
                        <Plus className="w-4 h-4" /> New Debit Note
                    </Button>
                </header>

                {/* Filters & Search */}
                <div className="p-6 px-8 space-y-4">
                    <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
                        <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-hide w-full md:w-auto">
                            {['all', 'Open', 'PartiallyUsed', 'Closed', 'Void'].map((status) => (
                                <button
                                    key={status}
                                    onClick={() => setStatusFilter(status)}
                                    className={`px-4 py-1.5 rounded-full text-xs font-semibold transition-all border whitespace-nowrap ${statusFilter === status
                                        ? 'bg-amber-600 border-amber-600 text-white'
                                        : isDark
                                            ? 'bg-[#23262d] border-[#2d3239] text-gray-400 hover:text-gray-200'
                                            : 'bg-white border-gray-200 text-gray-600 hover:bg-gray-50'
                                        }`}
                                >
                                    {status === 'PartiallyUsed' ? 'PARTIALLY USED' : status.toUpperCase()}
                                </button>
                            ))}
                        </div>

                        <div className="relative w-full md:w-80">
                            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                            <Input
                                placeholder="Search by number, vendor or reason..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className={`pl-10 ${isDark
                                    ? 'bg-[#23262d] border-[#2d3239] text-white focus:ring-amber-600'
                                    : 'bg-white border-gray-200 focus:ring-amber-500'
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
                                        <th className="px-6 py-4">Number</th>
                                        <th className="px-6 py-4">Vendor</th>
                                        <th className="px-6 py-4">Reason</th>
                                        <th className="px-6 py-4 text-right">Amount</th>
                                        <th className="px-6 py-4 text-right">Balance</th>
                                        <th className="px-6 py-4">Status</th>
                                        <th className="px-6 py-4 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-gray-200/5">
                                    {loading ? (
                                        [...Array(5)].map((_, i) => (
                                            <tr key={i} className="animate-pulse">
                                                <td colSpan={8} className="px-6 py-4">
                                                    <div className={`h-12 w-full rounded-lg ${isDark ? 'bg-[#23262d]' : 'bg-gray-100'}`} />
                                                </td>
                                            </tr>
                                        ))
                                    ) : filteredNotes.length === 0 ? (
                                        <tr>
                                            <td colSpan={8} className="px-6 py-20 text-center">
                                                <div className="flex flex-col items-center gap-3">
                                                    <RotateCcw className="w-10 h-10 text-gray-500" />
                                                    <h3 className={`text-lg font-semibold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>No Debit Notes Found</h3>
                                                    <p className="text-sm text-gray-500">Try adjusting your filters or search query.</p>
                                                    <Button
                                                        variant="outline"
                                                        onClick={() => router.push('/finance/debit-notes/new')}
                                                        className="mt-2"
                                                    >
                                                        Create Debit Note
                                                    </Button>
                                                </div>
                                            </td>
                                        </tr>
                                    ) : (
                                        filteredNotes.map((n) => (
                                            <tr
                                                key={n.id}
                                                className={`text-sm transition-colors hover:bg-black/5 cursor-pointer ${isDark ? 'text-gray-300' : 'text-gray-700'
                                                    }`}
                                                onClick={() => router.push(`/finance/debit-notes/${n.id}`)}
                                            >
                                                <td className="px-6 py-4 whitespace-nowrap">
                                                    {format(new Date(n.date), 'dd MMM yyyy')}
                                                </td>
                                                <td className="px-6 py-4 font-mono font-medium">
                                                    {n.creditNumber}
                                                </td>
                                                <td className="px-6 py-4">
                                                    {n.vendor?.name}
                                                </td>
                                                <td className="px-6 py-4 max-w-xs truncate italic text-gray-500">
                                                    {n.reason || '-'}
                                                </td>
                                                <td className="px-6 py-4 text-right font-bold text-amber-600">
                                                    ₹{Number(n.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="px-6 py-4 text-right font-medium">
                                                    ₹{Number(n.balanceAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <Badge className={`uppercase text-[10px] ${getStatusColor(n.status)}`}>
                                                        {n.status}
                                                    </Badge>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center justify-center gap-2">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="h-8 w-8 text-gray-400 hover:text-white hover:bg-amber-600 transition-all"
                                                            onClick={(e) => { e.stopPropagation(); router.push(`/finance/debit-notes/${n.id}`); }}
                                                        >
                                                            <ChevronRight className="w-4 h-4" />
                                                        </Button>
                                                        {n.status.toLowerCase() !== 'void' && n.status.toLowerCase() !== 'closed' && (
                                                            <Button
                                                                variant="ghost"
                                                                size="icon"
                                                                title="Void Note"
                                                                className="h-8 w-8 text-gray-400 hover:text-rose-500"
                                                                onClick={(e) => { e.stopPropagation(); handleVoid(n.id); }}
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
                </div>
            </div>
        </div>
    );
}
