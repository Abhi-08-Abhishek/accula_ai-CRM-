'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Receipt, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';

interface Transaction {
    id: string;
    transactionType: string;
    referenceNumber?: string;
    date: string;
    totalAmount: number;
    status: string;
}

export default function VendorPortalTransactionsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [transactions, setTransactions] = useState<Transaction[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);
    const [selectedTransaction, setSelectedTransaction] = useState<Transaction | null>(null);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/vendor-portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) fetchTransactions();
    }, [isAuthenticated, page]);

    const fetchTransactions = async () => {
        setLoading(true);
        try {
            const response = await vendorPortalDataApi.getTransactions({ page, limit: 15 });
            setTransactions(response.data.transactions);
            setTotalPages(response.data.totalPages);
            setTotal(response.data.total);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load transactions', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Paid': return isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700';
            case 'Pending': return isDark ? 'bg-yellow-500/20 text-yellow-400' : 'bg-yellow-100 text-yellow-700';
            case 'Partial': return isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700';
            default: return isDark ? 'bg-gray-500/20 text-gray-400' : 'bg-gray-100 text-gray-700';
        }
    };

    if (authLoading || !isAuthenticated) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <VendorPortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Transactions</h1>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto">
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>All Transactions</h2>
                                <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{total} transactions total</p>
                            </div>

                            {loading ? (
                                <div className="flex items-center justify-center py-20">
                                    <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                                </div>
                            ) : transactions.length ? (
                                <>
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                                    <th className="px-6 py-3 font-medium">Reference</th>
                                                    <th className="px-6 py-3 font-medium">Date</th>
                                                    <th className="px-6 py-3 font-medium">Type</th>
                                                    <th className="px-6 py-3 font-medium text-right">Amount</th>
                                                    <th className="px-6 py-3 font-medium">Status</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {transactions.map((tx) => (
                                                    <tr
                                                        key={tx.id}
                                                        onClick={() => setSelectedTransaction(tx)}
                                                        className={`border-b transition-colors cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-50 hover:bg-gray-50'}`}
                                                    >
                                                        <td className={`px-6 py-4 text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{tx.referenceNumber || '-'}</td>
                                                        <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>{formatDate(tx.date)}</td>
                                                        <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{tx.transactionType.replace('_', ' ')}</td>
                                                        <td className={`px-6 py-4 text-sm text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(tx.totalAmount)}</td>
                                                        <td className="px-6 py-4">
                                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(tx.status)}`}>{tx.status}</span>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {totalPages > 1 && (
                                        <div className={`flex items-center justify-between px-6 py-4 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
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
                                </>
                            ) : (
                                <div className="p-12 text-center">
                                    <Receipt className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                                    <p className={isDark ? 'text-gray-500' : 'text-gray-500'}>No transactions yet</p>
                                </div>
                            )}
                        </div>
                    </div>
                </main>

                {/* Transaction Details Sheet/Dialog */}
                {selectedTransaction && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm" onClick={() => setSelectedTransaction(null)}>
                        <div className={`w-full max-w-lg rounded-xl p-6 shadow-xl ${isDark ? 'bg-[#232629]' : 'bg-white'}`} onClick={e => e.stopPropagation()}>
                            <div className="flex items-center justify-between mb-6">
                                <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    Transaction Details
                                </h2>
                                <button onClick={() => setSelectedTransaction(null)}>
                                    <ChevronLeft className={`w-5 h-5 rotate-180 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                </button>
                            </div>

                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Reference</label>
                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{selectedTransaction?.referenceNumber || '-'}</p>
                                    </div>
                                    <div>
                                        <label className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Date</label>
                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{selectedTransaction?.date ? formatDate(selectedTransaction.date) : '-'}</p>
                                    </div>
                                    <div>
                                        <label className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Type</label>
                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{selectedTransaction?.transactionType?.replace('_', ' ') || '-'}</p>
                                    </div>
                                    <div>
                                        <label className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Status</label>
                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {selectedTransaction?.status || '-'}
                                        </p>
                                    </div>
                                </div>

                                <div className={`p-4 rounded-lg flex justify-between items-center ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                                    <span className={`font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Total Amount</span>
                                    <span className={`text-xl font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                        {selectedTransaction?.totalAmount ? formatCurrency(selectedTransaction.totalAmount) : '-'}
                                    </span>
                                </div>
                            </div>

                            <div className="mt-6 flex justify-end">
                                <Button onClick={() => setSelectedTransaction(null)}>Close</Button>
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </div>
    );
}
