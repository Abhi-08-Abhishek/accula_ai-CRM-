'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { CreditCard, DollarSign, FileDown } from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;

export default function PortalPaymentsPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [payments, setPayments] = useState<any[]>([]);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) fetchPayments();
    }, [isAuthenticated]);

    const fetchPayments = async () => {
        setLoading(true);
        try {
            const res = await portalDataApi.getPayments();
            setPayments(res.data?.data?.payments || res.data?.payments || []);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load payments', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);
    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const totalPaid = payments.reduce((sum, p) => sum + (p.amount || 0), 0);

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
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Payments</h1>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-4">
                        {/* Stats */}
                        <div className="grid grid-cols-2 gap-4">
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Payments</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{payments.length}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                        <CreditCard className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                    </div>
                                </div>
                            </div>
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Paid</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(totalPaid)}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-green-500/20' : 'bg-green-100'}`}>
                                        <DollarSign className={`w-5 h-5 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Table */}
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            {loading ? (
                                <div className="p-12 text-center">
                                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                                </div>
                            ) : payments.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Method</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Reference</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Receipt</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {payments.map(p => (
                                            <TableRow key={p.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{formatDate(p.paymentDate || p.createdAt)}</TableCell>
                                                <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{p.invoice?.invoiceNumber || '-'}</TableCell>
                                                <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{p.paymentMethod || p.method || '-'}</TableCell>
                                                <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{p.reference || '-'}</TableCell>
                                                <TableCell>
                                                    {p.receiptUrl ? (
                                                        <a
                                                            href={p.receiptUrl}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className={isDark ? "text-blue-400 hover:text-blue-300" : "text-blue-600 hover:text-blue-700"}
                                                            title="Download Receipt"
                                                        >
                                                            <FileDown className="w-4 h-4" />
                                                        </a>
                                                    ) : (
                                                        <span className="text-gray-400 italic text-[10px]">No receipt</span>
                                                    )}
                                                </TableCell>
                                                <TableCell className={`text-right font-semibold ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(p.amount)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            ) : (
                                <div className="p-12 text-center">
                                    <CreditCard className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                    <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No payments found</p>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
