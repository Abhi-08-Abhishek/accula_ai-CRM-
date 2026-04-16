'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    CreditCard, FileText, Eye, Loader2, CheckCircle, Clock, XCircle, Wallet
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';

interface CreditNote {
    id: string;
    creditNoteNumber: string;
    date: string;
    totalAmount: number;
    appliedAmount: number;
    balanceAmount: number;
    status: string;
    reason?: string;
    invoice?: { id: string; invoiceNumber: string };
    items?: any[];
}

interface Summary {
    totalCredits: number;
    totalValue: number;
    availableBalance: number;
    appliedAmount: number;
    openCredits: number;
}

const getStatusBadge = (status: string, isDark: boolean) => {
    switch (status) {
        case 'Open':
            return { icon: Clock, label: 'Open', color: isDark ? 'text-green-400 bg-green-500/20' : 'text-green-600 bg-green-100' };
        case 'Closed':
            return { icon: CheckCircle, label: 'Closed', color: isDark ? 'text-gray-400 bg-gray-500/20' : 'text-gray-600 bg-gray-100' };
        case 'Void':
            return { icon: XCircle, label: 'Void', color: isDark ? 'text-red-400 bg-red-500/20' : 'text-red-600 bg-red-100' };
        default:
            return { icon: FileText, label: status, color: isDark ? 'text-gray-400 bg-gray-500/20' : 'text-gray-600 bg-gray-100' };
    }
};

export default function PortalCreditNotesPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
    const [summary, setSummary] = useState<Summary | null>(null);
    const [selectedNote, setSelectedNote] = useState<CreditNote | null>(null);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchCreditNotes();
            fetchSummary();
        }
    }, [isAuthenticated]);

    const fetchCreditNotes = async () => {
        try {
            const res = await portalDataApi.getCreditNotes();
            setCreditNotes(res.data?.data?.creditNotes || res.data?.creditNotes || []);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load credit notes', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const fetchSummary = async () => {
        try {
            const res = await portalDataApi.getCreditSummary();
            setSummary(res.data?.data?.summary || res.data?.summary);
        } catch (err) { }
    };

    const fetchCreditNoteDetails = async (id: string) => {
        try {
            const res = await portalDataApi.getCreditNote(id);
            setSelectedNote(res.data?.data?.creditNote || res.data?.creditNote);
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load credit note', variant: 'destructive' });
        }
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    if (authLoading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }
    if (!isAuthenticated) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Credit Notes</h1>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-4">
                        {/* Summary Cards */}
                        <div className="grid grid-cols-4 gap-4">
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Credits</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{summary?.totalCredits || 0}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                        <FileText className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                    </div>
                                </div>
                            </div>
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Value</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(summary?.totalValue || 0)}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-purple-500/20' : 'bg-purple-100'}`}>
                                        <CreditCard className={`w-5 h-5 ${isDark ? 'text-purple-400' : 'text-purple-600'}`} />
                                    </div>
                                </div>
                            </div>
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Available Balance</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(summary?.availableBalance || 0)}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-green-500/20' : 'bg-green-100'}`}>
                                        <Wallet className={`w-5 h-5 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
                                    </div>
                                </div>
                            </div>
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Applied</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>{formatCurrency(summary?.appliedAmount || 0)}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-amber-500/20' : 'bg-amber-100'}`}>
                                        <CheckCircle className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Credit Notes Table */}
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            {loading ? (
                                <div className="p-12 text-center">
                                    <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                                </div>
                            ) : creditNotes.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Credit Note #</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Balance</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {creditNotes.map(note => {
                                            const status = getStatusBadge(note.status, isDark);
                                            const StatusIcon = status.icon;
                                            return (
                                                <TableRow key={note.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                    <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {note.creditNoteNumber}
                                                    </TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                        {formatDate(note.date)}
                                                    </TableCell>
                                                    <TableCell>
                                                        {note.invoice ? (
                                                            <span className="text-blue-500">{note.invoice.invoiceNumber}</span>
                                                        ) : (
                                                            <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>-</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className={cn("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium", status.color)}>
                                                            <StatusIcon className="w-3 h-3" />
                                                            {status.label}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {formatCurrency(note.totalAmount)}
                                                    </TableCell>
                                                    <TableCell className={`text-right ${note.balanceAmount > 0 ? (isDark ? 'text-green-400' : 'text-green-600') : (isDark ? 'text-gray-500' : 'text-gray-400')}`}>
                                                        {formatCurrency(note.balanceAmount)}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            onClick={() => fetchCreditNoteDetails(note.id)}
                                                            className={isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'}
                                                        >
                                                            <Eye className="w-4 h-4" />
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            ) : (
                                <div className="p-12 text-center">
                                    <CreditCard className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                    <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No credit notes</p>
                                    <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        Credit notes issued to your account will appear here.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Credit Note Detail Modal */}
                        {selectedNote && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setSelectedNote(null)}>
                                <div className={cn("w-full max-w-2xl max-h-[80vh] overflow-y-auto p-6 rounded-xl", isDark ? 'bg-[#232629]' : 'bg-white')} onClick={e => e.stopPropagation()}>
                                    <div className="flex items-center justify-between mb-4">
                                        <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            Credit Note {selectedNote.creditNoteNumber}
                                        </h2>
                                        <Button variant="ghost" size="sm" onClick={() => setSelectedNote(null)}>×</Button>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 mb-4">
                                        <div>
                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Date</p>
                                            <p className={isDark ? 'text-white' : 'text-gray-900'}>{formatDate(selectedNote.date)}</p>
                                        </div>
                                        {selectedNote.invoice && (
                                            <div>
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Reference Invoice</p>
                                                <p className="text-blue-500">{selectedNote.invoice.invoiceNumber}</p>
                                            </div>
                                        )}
                                        {selectedNote.reason && (
                                            <div className="col-span-2">
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Reason</p>
                                                <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>{selectedNote.reason}</p>
                                            </div>
                                        )}
                                    </div>

                                    {selectedNote.items && selectedNote.items.length > 0 && (
                                        <div className={`rounded-lg border overflow-hidden mb-4 ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Qty</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Rate</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {selectedNote.items.map((item: any, i: number) => (
                                                        <TableRow key={i} className={isDark ? 'border-[#2d3136]' : ''}>
                                                            <TableCell className={isDark ? 'text-gray-300' : ''}>{item.description}</TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{item.quantity}</TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{formatCurrency(item.rate)}</TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(item.amount)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    )}

                                    <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                                        <div className="flex justify-between mb-2">
                                            <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Total Amount</span>
                                            <span className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(selectedNote.totalAmount)}</span>
                                        </div>
                                        <div className="flex justify-between mb-2">
                                            <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Applied Amount</span>
                                            <span className={isDark ? 'text-amber-400' : 'text-amber-600'}>{formatCurrency(selectedNote.appliedAmount)}</span>
                                        </div>
                                        <div className="flex justify-between">
                                            <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Available Balance</span>
                                            <span className={`font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(selectedNote.balanceAmount)}</span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
