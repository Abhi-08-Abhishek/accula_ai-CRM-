'use client';

import { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
    ArrowLeft, Calendar, FileText,
    Trash2, Loader2, Hash, Info, CheckCircle2, XCircle
} from 'lucide-react';
import { journalApi } from '@/lib/api-client';
import { format } from 'date-fns';
import { motion } from 'framer-motion';

interface JournalEntryLine {
    accountCode: string;
    accountName?: string;
    debit: number;
    credit: number;
    description: string;
}

interface JournalVoucher {
    id: string;
    reference: string;
    date: string;
    description: string;
    amount: number;
    entryType: string;
    metadata?: {
        isVoided?: boolean;
        entries?: JournalEntryLine[];
    };
}

export default function JournalVoucherDetailPage() {
    const { id } = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [voucher, setVoucher] = useState<JournalVoucher | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (id) {
            loadVoucher();
        }
    }, [id]);

    const loadVoucher = async () => {
        setLoading(true);
        try {
            const res = await journalApi.getVoucher(id as string);
            setVoucher(res.data.data);
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to load journal voucher details',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleVoid = async () => {
        if (!confirm('Are you sure you want to void this voucher? This will create a reversal entry in the GL.')) return;

        try {
            await journalApi.voidVoucher(id as string);
            toast({
                title: 'Success',
                description: 'Voucher voided successfully',
            });
            loadVoucher();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to void voucher',
                variant: 'destructive',
            });
        }
    };

    if (loading) {
        return (
            <div className={`flex h-screen items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!voucher) {
        return (
            <div className={`flex h-screen items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                <div className="text-center">
                    <XCircle className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <h2 className="text-xl font-bold">Voucher Not Found</h2>
                    <Button variant="link" onClick={() => router.push('/finance/journal-vouchers')}>Back to List</Button>
                </div>
            </div>
        );
    }

    const isVoided = voucher.metadata?.isVoided;
    const entries = voucher.metadata?.entries || [];

    const totalDebit = entries.reduce((sum, e) => sum + (Number(e.debit) || 0), 0);
    const totalCredit = entries.reduce((sum, e) => sum + (Number(e.credit) || 0), 0);

    const getTypeColor = (type: string) => {
        switch (type.toLowerCase()) {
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
                <header className={`h-16 px-8 flex items-center justify-between border-b ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'
                    }`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="icon" onClick={() => router.push('/finance/journal-vouchers')} className="rounded-full">
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    {voucher.reference ? `Voucher ${voucher.reference}` : `Voucher #${voucher.id.slice(-6).toUpperCase()}`}
                                </h1>
                                <Badge className={`uppercase text-[10px] ${getTypeColor(voucher.entryType)}`}>
                                    {voucher.entryType}
                                </Badge>
                                {isVoided && (
                                    <Badge className="bg-rose-500/10 text-rose-500 border-rose-500/20 uppercase text-[10px]">
                                        Voided
                                    </Badge>
                                )}
                            </div>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                Recorded on {format(new Date(voucher.date), 'dd MMM yyyy')}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        {!isVoided && (
                            <Button
                                variant="outline"
                                className="text-rose-500 hover:text-rose-600 hover:bg-rose-50 gap-2 border-rose-200"
                                onClick={handleVoid}
                            >
                                <Trash2 className="w-4 h-4" />
                                Void Voucher
                            </Button>
                        )}
                        <Button
                            className="bg-blue-600 hover:bg-blue-700 text-white gap-2 shadow-lg shadow-blue-600/20"
                            onClick={() => window.print()}
                        >
                            <FileText className="w-4 h-4" />
                            Print Voucher
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="max-w-5xl mx-auto space-y-6"
                    >
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <Card className={`p-4 border-none shadow-md flex items-center gap-4 ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                                <div className="p-3 bg-blue-100 rounded-full dark:bg-blue-900/30">
                                    <Hash className="w-5 h-5 text-blue-600" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Reference</p>
                                    <p className="font-bold text-sm truncate">{voucher.reference || 'Auto-generated'}</p>
                                </div>
                            </Card>

                            <Card className={`p-4 border-none shadow-md flex items-center gap-4 ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                                <div className="p-3 bg-purple-100 rounded-full dark:bg-purple-900/30">
                                    <Calendar className="w-5 h-5 text-purple-600" />
                                </div>
                                {voucher.date && (
                                    <div>
                                        <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Date</p>
                                        <p className="font-bold text-sm truncate">{format(new Date(voucher.date), 'dd MMMM yyyy')}</p>
                                    </div>
                                )}
                            </Card>

                            <Card className={`p-4 border-none shadow-md flex items-center gap-4 ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                                <div className="p-3 bg-emerald-100 rounded-full dark:bg-emerald-900/30">
                                    <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Total Amount</p>
                                    <p className="font-bold text-sm text-emerald-600 font-mono">
                                        ₹{Number(voucher.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </p>
                                </div>
                            </Card>
                        </div>

                        {/* Description Box */}
                        {(voucher.description || entries[0]?.description) && (
                            <Card className={`p-6 border-none shadow-md ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                                <div className="flex items-start gap-3">
                                    <Info className="w-5 h-5 text-gray-400 mt-0.5" />
                                    <div>
                                        <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider mb-1">Narration / Description</p>
                                        <p className="text-sm font-medium leading-relaxed italic text-gray-600 dark:text-gray-400">
                                            "{voucher.description || entries[0]?.description}"
                                        </p>
                                    </div>
                                </div>
                            </Card>
                        )}

                        {/* Entry Table */}
                        <Card className={`border-none shadow-xl overflow-hidden ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left">
                                    <thead>
                                        <tr className={`text-[10px] font-bold uppercase tracking-widest border-b ${isDark ? 'bg-[#1a1d21] text-gray-500 border-[#2d3239]' : 'bg-gray-50 text-gray-500 border-gray-200'
                                            }`}>
                                            <th className="px-6 py-4 w-12 text-center">#</th>
                                            <th className="px-6 py-4 w-1/3">Account Title</th>
                                            <th className="px-6 py-4">Line Description</th>
                                            <th className="px-6 py-4 w-32 text-right">Debit (₹)</th>
                                            <th className="px-6 py-4 w-32 text-right">Credit (₹)</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-200/5">
                                        {entries.map((entry, i) => (
                                            <tr key={i} className="text-sm hover:bg-black/5 transition-colors">
                                                <td className="px-6 py-4 text-center text-xs font-mono text-gray-500">
                                                    {i + 1}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex flex-col">
                                                        <span className="font-bold">{entry.accountName || 'Unnamed Account'}</span>
                                                        <span className="text-[10px] text-gray-500 font-mono">{entry.accountCode}</span>
                                                    </div>
                                                </td>
                                                <td className="px-6 py-4 italic text-gray-500">
                                                    {entry.description || '-'}
                                                </td>
                                                <td className={`px-6 py-4 text-right font-mono font-medium ${entry.debit > 0 ? 'text-emerald-500' : 'text-gray-400 opacity-20'}`}>
                                                    {entry.debit > 0 ? Number(entry.debit).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
                                                </td>
                                                <td className={`px-6 py-4 text-right font-mono font-medium ${entry.credit > 0 ? 'text-rose-500' : 'text-gray-400 opacity-20'}`}>
                                                    {entry.credit > 0 ? Number(entry.credit).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '0.00'}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                    <tfoot>
                                        <tr className={`${isDark ? 'bg-black/20' : 'bg-gray-50'} border-t dark:border-[#2d3239]`}>
                                            <td colSpan={3} className="px-6 py-4 text-right font-bold uppercase tracking-widest text-[10px] text-gray-500">
                                                Totals
                                            </td>
                                            <td className="px-6 py-4 text-right font-black font-mono text-emerald-500 text-lg">
                                                ₹{totalDebit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                            <td className="px-6 py-4 text-right font-black font-mono text-rose-500 text-lg">
                                                ₹{totalCredit.toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                        </Card>
                    </motion.div>
                </main>
            </div>
        </div>
    );
}
