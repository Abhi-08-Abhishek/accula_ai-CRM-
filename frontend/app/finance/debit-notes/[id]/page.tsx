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
    ArrowLeft, Undo2, Calendar, User, FileText,
    Trash2, Loader2, Package, Tag, Receipt
} from 'lucide-react';
import { debitNoteApi } from '@/lib/api-client';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface DebitNote {
    id: string;
    creditNumber: string;
    date: string;
    referenceNumber?: string;
    reason?: string;
    notes?: string;
    totalAmount: number;
    subTotal: number;
    taxAmount: number;
    balanceAmount: number;
    status: string;
    vendor: {
        name: string;
        email?: string;
        phone?: string;
    };
    bill?: {
        billNumber: string;
        date: string;
    };
    items: Array<{
        id: string;
        description: string;
        quantity: number;
        rate: number;
        taxRate: number;
        total: number;
    }>;
}

export default function DebitNoteDetailPage() {
    const { id } = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [note, setNote] = useState<DebitNote | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        if (id) {
            loadNote();
        }
    }, [id]);

    const loadNote = async () => {
        setLoading(true);
        try {
            const res = await debitNoteApi.getById(id as string);
            setNote(res.data.data);
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to load debit note details',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    const handleVoid = async () => {
        if (!confirm('Are you sure you want to void this debit note?')) return;

        try {
            await debitNoteApi.void(id as string);
            toast({
                title: 'Success',
                description: 'Debit note voided successfully',
            });
            loadNote();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to void debit note',
                variant: 'destructive',
            });
        }
    };

    const handleDownload = async () => {
        try {
            toast({
                title: 'Preparing PDF',
                description: 'Generating your debit note PDF...',
            });

            const res = await debitNoteApi.download(id as string);
            if (res.data.success && res.data.downloadUrl) {
                window.open(res.data.downloadUrl, '_blank');
            } else {
                throw new Error('Failed to get download URL');
            }
        } catch (err: any) {
            toast({
                title: 'Download Failed',
                description: err.response?.data?.message || 'Could not generate PDF. Please try again.',
                variant: 'destructive',
            });
        }
    };

    if (loading) {
        return (
            <div className={`flex h-screen items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
            </div>
        );
    }

    if (!note) {
        return (
            <div className={`flex h-screen items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                <div className="text-center">
                    <Undo2 className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <h2 className="text-xl font-bold">Debit Note Not Found</h2>
                    <Button variant="link" onClick={() => router.push('/finance/debit-notes')}>Back to List</Button>
                </div>
            </div>
        );
    }

    const getStatusColor = (status: string) => {
        switch (status.toLowerCase()) {
            case 'open': return 'bg-blue-500/10 text-blue-500 border-blue-500/20';
            case 'closed': return 'bg-emerald-500/10 text-emerald-500 border-emerald-500/20';
            case 'void': return 'bg-rose-500/10 text-rose-500 border-rose-500/20';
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
                        <Button variant="ghost" size="icon" onClick={() => router.push('/finance/debit-notes')} className="rounded-full">
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    Debit Note {note.creditNumber}
                                </h1>
                                <Badge className={`uppercase text-[10px] ${getStatusColor(note.status)}`}>
                                    {note.status}
                                </Badge>
                            </div>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                Purchase Return issued on {format(new Date(note.date), 'dd MMM yyyy')}
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        {note.status.toLowerCase() === 'open' && (
                            <Button
                                variant="outline"
                                className="text-rose-500 hover:text-rose-600 hover:bg-rose-50 gap-2 border-rose-200"
                                onClick={handleVoid}
                            >
                                <Trash2 className="w-4 h-4" />
                                Void Note
                            </Button>
                        )}
                        <Button
                            className="bg-amber-600 hover:bg-amber-700 text-white gap-2 shadow-lg shadow-amber-600/20"
                            onClick={handleDownload}
                        >
                            <FileText className="w-4 h-4" />
                            Print / PDF
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="max-w-4xl mx-auto space-y-6"
                    >
                        {/* Summary Section */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <Card className={`p-4 border-none shadow-md flex items-center gap-4 ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                                <div className="p-3 bg-amber-100 rounded-full dark:bg-amber-900/30">
                                    <User className="w-5 h-5 text-amber-600" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Vendor</p>
                                    <p className="font-bold text-sm truncate">{note.vendor.name}</p>
                                </div>
                            </Card>

                            <Card className={`p-4 border-none shadow-md flex items-center gap-4 ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                                <div className="p-3 bg-blue-100 rounded-full dark:bg-blue-900/30">
                                    <Receipt className="w-5 h-5 text-blue-600" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Ref / Bill</p>
                                    <p className="font-bold text-sm truncate">
                                        {note.bill ? note.bill.billNumber : (note.referenceNumber || 'N/A')}
                                    </p>
                                </div>
                            </Card>

                            <Card className={`p-4 border-none shadow-md flex items-center gap-4 ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                                <div className="p-3 bg-emerald-100 rounded-full dark:bg-emerald-900/30">
                                    <Tag className="w-5 h-5 text-emerald-600" />
                                </div>
                                <div>
                                    <p className="text-xs text-gray-500 uppercase font-semibold tracking-wider">Balance</p>
                                    <p className="font-bold text-sm text-emerald-600">
                                        ₹{Number(note.balanceAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                    </p>
                                </div>
                            </Card>
                        </div>

                        {/* Main Content */}
                        <Card className={`border-none shadow-xl overflow-hidden ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                            <div className="p-8">
                                <div className="flex justify-between mb-8 border-b pb-8 dark:border-[#2d3239]">
                                    <div className="space-y-1">
                                        <h3 className="text-lg font-bold">Return Details</h3>
                                        <p className="text-sm text-gray-500 italic">
                                            Reason: {note.reason || 'No specific reason provided'}
                                        </p>
                                    </div>
                                    <div className="text-right space-y-1">
                                        <p className="text-xs text-gray-500 uppercase tracking-widest">Debit Note #</p>
                                        <p className="font-mono text-lg font-bold">{note.creditNumber}</p>
                                    </div>
                                </div>

                                <table className="w-full text-left mb-8">
                                    <thead>
                                        <tr className="text-xs font-bold uppercase tracking-widest text-gray-400 border-b dark:border-[#2d3239]">
                                            <th className="py-4">Item & Description</th>
                                            <th className="py-4 text-center">Quantity</th>
                                            <th className="py-4 text-right">Rate</th>
                                            <th className="py-4 text-right">Tax %</th>
                                            <th className="py-4 text-right">Total</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-gray-100 dark:divide-[#2d3239]">
                                        {note.items.map((item, i) => (
                                            <tr key={i} className="text-sm">
                                                <td className="py-4">
                                                    <p className="font-semibold">{item.description}</p>
                                                </td>
                                                <td className="py-4 text-center">{item.quantity}</td>
                                                <td className="py-4 text-right">₹{Number(item.rate).toLocaleString()}</td>
                                                <td className="py-4 text-right">{item.taxRate}%</td>
                                                <td className="py-4 text-right font-medium">₹{Number(item.total).toLocaleString()}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>

                                <div className="flex justify-end">
                                    <div className="w-full md:w-64 space-y-3">
                                        <div className="flex justify-between text-sm">
                                            <span className="text-gray-500">Subtotal</span>
                                            <span className="font-medium">₹{Number(note.subTotal).toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between text-sm">
                                            <span className="text-gray-500">Tax Amount</span>
                                            <span className="font-medium">₹{Number(note.taxAmount).toLocaleString()}</span>
                                        </div>
                                        <div className="flex justify-between items-center pt-3 border-t dark:border-[#2d3239]">
                                            <span className="font-bold text-gray-900 dark:text-white uppercase tracking-widest text-xs">Total</span>
                                            <span className="text-xl font-black text-amber-600">
                                                ₹{Number(note.totalAmount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            {note.notes && (
                                <div className={`px-8 py-4 border-t ${isDark ? 'bg-black/10 border-[#2d3239]' : 'bg-gray-50'}`}>
                                    <p className="text-xs text-gray-500 font-bold uppercase mb-1">Notes</p>
                                    <p className="text-sm italic">{note.notes}</p>
                                </div>
                            )}
                        </Card>
                    </motion.div>
                </main>
            </div>
        </div>
    );
}
