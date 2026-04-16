'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import {
    FileText, CheckCircle, XCircle, Clock, AlertTriangle, Loader2, Eye
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';

interface Estimate {
    id: string;
    estimateNumber: string;
    status: string;
    totalAmount: number;
    date: string;
    expiryDate?: string;
    items?: any[];
}

const getStatusBadge = (status: string, isDark: boolean) => {
    switch (status?.toLowerCase()) {
        case 'accepted':
            return { icon: CheckCircle, label: 'Accepted', color: isDark ? 'text-green-400 bg-green-500/20' : 'text-green-600 bg-green-100' };
        case 'declined':
            return { icon: XCircle, label: 'Declined', color: isDark ? 'text-red-400 bg-red-500/20' : 'text-red-600 bg-red-100' };
        case 'expired':
            return { icon: AlertTriangle, label: 'Expired', color: isDark ? 'text-gray-400 bg-gray-500/20' : 'text-gray-600 bg-gray-100' };
        case 'sent':
        default:
            return { icon: Clock, label: 'Pending', color: isDark ? 'text-amber-400 bg-amber-500/20' : 'text-amber-600 bg-amber-100' };
    }
};

export default function PortalEstimatesPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [estimates, setEstimates] = useState<Estimate[]>([]);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) fetchEstimates();
    }, [isAuthenticated]);

    const fetchEstimates = async () => {
        try {
            const res = await portalDataApi.getEstimates();
            setEstimates(res.data.estimates || []);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load estimates', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const isExpired = (expiryDate?: string) => {
        if (!expiryDate) return false;
        return new Date(expiryDate) < new Date();
    };

    // Stats
    const totalEstimates = estimates.length;
    const pendingEstimates = estimates.filter(e => e.status?.toLowerCase() === 'sent' && !isExpired(e.expiryDate)).length;
    const totalValue = estimates.reduce((sum, e) => sum + (e.totalAmount || 0), 0);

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
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Estimates</h1>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-4">
                        {/* Stats Cards */}
                        <div className="grid grid-cols-3 gap-4">
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Estimates</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{totalEstimates}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                        <FileText className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                    </div>
                                </div>
                            </div>
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Pending Review</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>{pendingEstimates}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-amber-500/20' : 'bg-amber-100'}`}>
                                        <Clock className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
                                    </div>
                                </div>
                            </div>
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Value</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(totalValue)}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-green-500/20' : 'bg-green-100'}`}>
                                        <FileText className={`w-5 h-5 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Estimates Table */}
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            {loading ? (
                                <div className="p-12 text-center">
                                    <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                                </div>
                            ) : estimates.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Estimate #</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Expiry</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {estimates.map(estimate => {
                                            const effectiveStatus = isExpired(estimate.expiryDate) && estimate.status?.toLowerCase() === 'sent'
                                                ? 'expired'
                                                : estimate.status;
                                            const status = getStatusBadge(effectiveStatus, isDark);
                                            const StatusIcon = status.icon;
                                            return (
                                                <TableRow key={estimate.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                    <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {estimate.estimateNumber}
                                                    </TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                        {formatDate(estimate.date)}
                                                    </TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                        {estimate.expiryDate ? formatDate(estimate.expiryDate) : '-'}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className={cn("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium", status.color)}>
                                                            <StatusIcon className="w-3 h-3" />
                                                            {status.label}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {formatCurrency(estimate.totalAmount)}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            className={isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'}
                                                            onClick={() => router.push(`/portal/estimates/${estimate.id}`)}
                                                        >
                                                            <Eye className="w-4 h-4 mr-1" />
                                                            View
                                                        </Button>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            ) : (
                                <div className="p-12 text-center">
                                    <FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                    <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No estimates yet</p>
                                    <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        Estimates sent to you will appear here.
                                    </p>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
