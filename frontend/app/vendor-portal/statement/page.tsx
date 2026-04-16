'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { FileSpreadsheet, Calendar, TrendingUp, TrendingDown, Loader2, Download } from 'lucide-react';
import { Button } from '@/components/ui/button';

interface StatementData {
    vendor: { id: string; name: string; vendorCode: string; };
    period: { from?: string; to?: string };
    transactions: Array<{ id: string; transactionType: string; referenceNumber?: string; date: string; totalAmount: number; description?: string; }>;
    summary: { totalDebits: number; totalCredits: number; balance: number; };
}

export default function VendorPortalStatementPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [downloading, setDownloading] = useState(false);
    const [statement, setStatement] = useState<StatementData | null>(null);
    const [dateRange, setDateRange] = useState({
        from: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        to: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/vendor-portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) fetchStatement();
    }, [isAuthenticated, dateRange]);

    const fetchStatement = async () => {
        setLoading(true);
        try {
            const response = await vendorPortalDataApi.getStatement(dateRange);
            setStatement(response.data);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load statement', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleDownload = async () => {
        setDownloading(true);
        try {
            const response = await vendorPortalDataApi.downloadStatement(dateRange);
            const url = window.URL.createObjectURL(new Blob([response.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Statement_${dateRange.from}_to_${dateRange.to}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            toast({ title: 'Success', description: 'Statement downloaded successfully' });
        } catch (err: any) {
            console.error('Download error:', err);
            toast({ title: 'Error', description: 'Failed to download statement', variant: 'destructive' });
        } finally {
            setDownloading(false);
        }
    };

    const formatCurrency = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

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
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Statement</h1>
                        {statement && (
                            <Button
                                variant="outline"
                                size="sm"
                                onClick={handleDownload}
                                disabled={downloading}
                                className={`gap-2 h-8 ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-gray-300' : ''}`}
                            >
                                {downloading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                                Export PDF
                            </Button>
                        )}
                    </div>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-6">
                        {/* Date Filter */}
                        <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex flex-wrap items-center gap-4">
                                <Calendar className={`w-5 h-5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                <div className="flex items-center gap-2">
                                    <Label className={isDark ? 'text-gray-400' : ''}>From</Label>
                                    <Input type="date" value={dateRange.from} onChange={(e) => setDateRange(d => ({ ...d, from: e.target.value }))} className={`w-40 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                </div>
                                <div className="flex items-center gap-2">
                                    <Label className={isDark ? 'text-gray-400' : ''}>To</Label>
                                    <Input type="date" value={dateRange.to} onChange={(e) => setDateRange(d => ({ ...d, to: e.target.value }))} className={`w-40 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                </div>
                            </div>
                        </div>

                        {/* Summary Cards */}
                        {statement && (
                            <div className="grid grid-cols-3 gap-4">
                                <div className={`p-5 rounded-xl border ${isDark ? 'bg-red-500/10 border-red-500/30' : 'bg-red-50 border-red-100'}`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <p className={`text-xs uppercase ${isDark ? 'text-red-400' : 'text-red-600'}`}>Total Debits</p>
                                        <TrendingUp className="w-4 h-4 text-red-500" />
                                    </div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-red-400' : 'text-red-700'}`}>{formatCurrency(statement.summary.totalDebits)}</p>
                                </div>
                                <div className={`p-5 rounded-xl border ${isDark ? 'bg-green-500/10 border-green-500/30' : 'bg-green-50 border-green-100'}`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <p className={`text-xs uppercase ${isDark ? 'text-green-400' : 'text-green-600'}`}>Total Credits</p>
                                        <TrendingDown className="w-4 h-4 text-green-500" />
                                    </div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-green-400' : 'text-green-700'}`}>{formatCurrency(statement.summary.totalCredits)}</p>
                                </div>
                                <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-gray-50 border-gray-100'}`}>
                                    <div className="flex items-center justify-between mb-2">
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Balance</p>
                                        <FileSpreadsheet className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                    </div>
                                    <p className={`text-2xl font-bold ${statement.summary.balance > 0 ? 'text-red-500' : isDark ? 'text-green-400' : 'text-green-700'}`}>{formatCurrency(statement.summary.balance)}</p>
                                </div>
                            </div>
                        )}

                        {/* Statement Table */}
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Account Statement</h2>
                                <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                    {dateRange.from && dateRange.to && `${formatDate(dateRange.from)} - ${formatDate(dateRange.to)}`}
                                </p>
                            </div>

                            {loading ? (
                                <div className="flex items-center justify-center py-20">
                                    <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                                </div>
                            ) : statement?.transactions?.length ? (
                                <div className="overflow-x-auto">
                                    <table className="w-full">
                                        <thead>
                                            <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                                <th className="px-6 py-3 font-medium">Date</th>
                                                <th className="px-6 py-3 font-medium">Type</th>
                                                <th className="px-6 py-3 font-medium">Reference</th>
                                                <th className="px-6 py-3 font-medium">Description</th>
                                                <th className="px-6 py-3 font-medium text-right">Amount</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {statement.transactions.map((tx) => {
                                                const isDebit = ['Purchase', 'Debit_Note'].includes(tx.transactionType);
                                                return (
                                                    <tr key={tx.id} className={`border-b transition-colors ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-50 hover:bg-gray-50'}`}>
                                                        <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>{formatDate(tx.date)}</td>
                                                        <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{tx.transactionType.replace('_', ' ')}</td>
                                                        <td className={`px-6 py-4 text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{tx.referenceNumber || '-'}</td>
                                                        <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{tx.description || '-'}</td>
                                                        <td className={`px-6 py-4 text-sm font-medium text-right ${isDebit ? (isDark ? 'text-red-400' : 'text-red-600') : (isDark ? 'text-green-400' : 'text-green-600')}`}>
                                                            {isDebit ? '+' : '-'}{formatCurrency(tx.totalAmount)}
                                                        </td>
                                                    </tr>
                                                );
                                            })}
                                        </tbody>
                                    </table>
                                </div>
                            ) : (
                                <div className="p-12 text-center">
                                    <FileSpreadsheet className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                                    <p className={isDark ? 'text-gray-500' : 'text-gray-500'}>No transactions in this period</p>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
