'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { FileBarChart, Calendar, TrendingUp, TrendingDown, Receipt } from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;

export default function PortalStatementPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [statement, setStatement] = useState<any>(null);
    const [fromDate, setFromDate] = useState('');
    const [toDate, setToDate] = useState('');

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            const today = new Date();
            const threeMonthsAgo = new Date();
            threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3);
            setToDate(today.toISOString().split('T')[0]);
            setFromDate(threeMonthsAgo.toISOString().split('T')[0]);
        }
    }, [isAuthenticated]);

    useEffect(() => {
        if (isAuthenticated && fromDate && toDate) fetchStatement();
    }, [isAuthenticated, fromDate, toDate]);

    const fetchStatement = async () => {
        setLoading(true);
        try {
            const res = await portalDataApi.getStatement({ from: fromDate, to: toDate });
            setStatement(res.data);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load statement', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);
    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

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
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Statement</h1>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-6">
                        {/* Date Filters */}
                        <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center gap-4">
                                <Calendar className={`w-5 h-5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                <div className="flex items-center gap-2">
                                    <Label className={isDark ? 'text-gray-400' : ''}>From</Label>
                                    <Input type="date" value={fromDate} onChange={(e) => setFromDate(e.target.value)} className={`w-40 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                </div>
                                <div className="flex items-center gap-2">
                                    <Label className={isDark ? 'text-gray-400' : ''}>To</Label>
                                    <Input type="date" value={toDate} onChange={(e) => setToDate(e.target.value)} className={`w-40 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                </div>
                            </div>
                        </div>

                        {/* Summary */}
                        {statement?.summary && (
                            <div className="grid grid-cols-3 gap-4">
                                <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Invoiced</p>
                                        <TrendingUp className="w-4 h-4 text-blue-500" />
                                    </div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(statement.summary.totalInvoiced)}</p>
                                </div>
                                <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Paid</p>
                                        <TrendingDown className="w-4 h-4 text-green-500" />
                                    </div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(statement.summary.totalPaid)}</p>
                                </div>
                                <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Balance</p>
                                        <Receipt className="w-4 h-4 text-amber-500" />
                                    </div>
                                    <p className={`text-2xl font-bold ${statement.summary.balance > 0 ? 'text-red-500' : isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(statement.summary.balance)}</p>
                                </div>
                            </div>
                        )}

                        {/* Table */}
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Account Statement</h2>
                                <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{fromDate && toDate && `${formatDate(fromDate)} - ${formatDate(toDate)}`}</p>
                            </div>

                            {loading ? (
                                <div className="p-12 text-center">
                                    <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                                </div>
                            ) : (
                                <>
                                    {statement?.invoices?.length > 0 && (
                                        <div className="p-4">
                                            <h3 className={`text-sm font-medium mb-3 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Invoices</h3>
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice #</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Due Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Balance</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {statement.invoices.map((inv: any) => (
                                                        <TableRow key={inv.id} className={isDark ? 'border-[#2d3136]' : ''}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{inv.invoiceNumber}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(inv.issueDate)}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{inv.dueDate ? formatDate(inv.dueDate) : '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{inv.status}</TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(inv.totalAmount)}</TableCell>
                                                            <TableCell className={`text-right ${(inv.totalAmount - (inv.paidAmount || 0)) > 0 ? 'text-red-500' : isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(inv.totalAmount - (inv.paidAmount || 0))}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    )}

                                    {statement?.payments?.length > 0 && (
                                        <div className={`p-4 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                            <h3 className={`text-sm font-medium mb-3 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Payments</h3>
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Method</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Reference</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {statement.payments.map((p: any) => (
                                                        <TableRow key={p.id} className={isDark ? 'border-[#2d3136]' : ''}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(p.paymentDate)}</TableCell>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{p.invoice?.invoiceNumber || '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{p.paymentMethod || '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{p.reference || '-'}</TableCell>
                                                            <TableCell className={`text-right font-semibold ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(p.amount)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        </div>
                                    )}

                                    {(!statement?.invoices?.length && !statement?.payments?.length) && (
                                        <div className="p-12 text-center">
                                            <FileBarChart className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                            <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No transactions in this period</p>
                                        </div>
                                    )}
                                </>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
