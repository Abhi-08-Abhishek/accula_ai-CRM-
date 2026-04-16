'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Receipt, Clock, Download, Eye, ChevronLeft, ChevronRight } from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import Link from 'next/link';

export default function PortalInvoicesPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [invoices, setInvoices] = useState<any[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [statusFilter, setStatusFilter] = useState('all');

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) fetchInvoices();
    }, [isAuthenticated, page, statusFilter]);

    const fetchInvoices = async () => {
        setLoading(true);
        try {
            const res = await portalDataApi.getInvoices({
                status: statusFilter !== 'all' ? statusFilter : undefined,
                page,
                limit: 15
            });
            setInvoices(res.data.invoices || []);
            setTotal(res.data.total || 0);
            setTotalPages(res.data.totalPages || 1);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load invoices', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);
    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Paid': return isDark ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-emerald-100 text-emerald-700 border-emerald-200';
            case 'Unpaid': return isDark ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-red-100 text-red-700 border-red-200';
            case 'PartiallyPaid': return isDark ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' : 'bg-amber-100 text-amber-700 border-amber-200';
            default: return isDark ? 'bg-gray-500/20 text-gray-400 border-gray-500/30' : 'bg-gray-100 text-gray-700 border-gray-200';
        }
    };

    if (authLoading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
            </div>
        );
    }
    if (!isAuthenticated) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Invoices</h1>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-4">
                        {/* Filters */}
                        <div className={`flex items-center justify-between p-3 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex gap-2">
                                {['all', 'Unpaid', 'PartiallyPaid', 'Paid'].map(status => (
                                    <button
                                        key={status}
                                        onClick={() => { setStatusFilter(status); setPage(1); }}
                                        className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${statusFilter === status
                                            ? 'bg-blue-600 text-white'
                                            : isDark ? 'text-gray-400 hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-gray-100'
                                            }`}
                                    >
                                        {status === 'all' ? 'All' : status === 'PartiallyPaid' ? 'Partial' : status}
                                    </button>
                                ))}
                            </div>
                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{total} invoice{total !== 1 ? 's' : ''}</p>
                        </div>

                        {/* Table */}
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            {loading ? (
                                <div className="p-12 text-center">
                                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                                </div>
                            ) : invoices.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice #</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Due Date</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Paid</TableHead>
                                            <TableHead className={`text-center ${isDark ? 'text-gray-400' : ''}`}>Status</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {invoices.map(invoice => (
                                            <TableRow key={invoice.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{invoice.invoiceNumber}</TableCell>
                                                <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{formatDate(invoice.issueDate)}</TableCell>
                                                <TableCell>
                                                    <div className="flex items-center gap-1.5">
                                                        <Clock className={`w-3.5 h-3.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                        <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{invoice.dueDate ? formatDate(invoice.dueDate) : '-'}</span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(invoice.totalAmount)}</TableCell>
                                                <TableCell className={`text-right ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(invoice.paidAmount || 0)}</TableCell>
                                                <TableCell className="text-center"><Badge className={getStatusColor(invoice.status)}>{invoice.status}</Badge></TableCell>
                                                <TableCell className="text-right">
                                                    <div className="flex justify-end gap-1">
                                                        <Link href={`/portal/invoices/${invoice.id}`}>
                                                            <Button variant="ghost" size="sm" className={isDark ? 'hover:bg-[#2d3136]' : ''}><Eye className="w-4 h-4" /></Button>
                                                        </Link>
                                                        {invoice.pdfUrl && (
                                                            <a href={invoice.pdfUrl} target="_blank" rel="noopener noreferrer">
                                                                <Button variant="ghost" size="sm" className={isDark ? 'hover:bg-[#2d3136]' : ''}><Download className="w-4 h-4" /></Button>
                                                            </a>
                                                        )}
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            ) : (
                                <div className="p-12 text-center">
                                    <Receipt className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                    <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No invoices found</p>
                                </div>
                            )}

                            {totalPages > 1 && (
                                <div className={`p-4 border-t flex items-center justify-between ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Page {page} of {totalPages}</p>
                                    <div className="flex gap-2">
                                        <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className={isDark ? 'border-[#3d4148]' : ''}>
                                            <ChevronLeft className="w-4 h-4" />
                                        </Button>
                                        <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className={isDark ? 'border-[#3d4148]' : ''}>
                                            <ChevronRight className="w-4 h-4" />
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
