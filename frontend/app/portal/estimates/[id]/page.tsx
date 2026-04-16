'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import {
    ArrowLeft, Printer, Clock, CheckCircle, XCircle, FileText, Building2, Loader2, Calendar
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';
import Link from 'next/link';

interface EstimateItem {
    id: string;
    description: string;
    quantity: number;
    rate: number;
    taxRate?: number;
    amount: number;
}

interface Estimate {
    id: string;
    estimateNumber: string;
    date: string;
    expiryDate?: string;
    status: string;
    subtotal: number;
    taxAmount: number;
    totalAmount: number;
    notes?: string;
    terms?: string;
    items: EstimateItem[];
    company: {
        name: string;
        email?: string;
        phone?: string;
        gstin?: string;
        addressLine1?: string;
        city?: string;
        state?: string;
        zipcode?: string;
        logoUrl?: string;
    };
}

const getStatusBadge = (status: string, isDark: boolean) => {
    switch (status) {
        case 'Accepted':
            return { color: isDark ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-emerald-100 text-emerald-700 border-emerald-200' };
        case 'Sent':
            return { color: isDark ? 'bg-blue-500/20 text-blue-400 border-blue-500/30' : 'bg-blue-100 text-blue-700 border-blue-200' };
        case 'Declined':
            return { color: isDark ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-red-100 text-red-700 border-red-200' };
        case 'Expired':
            return { color: isDark ? 'bg-gray-500/20 text-gray-400 border-gray-500/30' : 'bg-gray-100 text-gray-600 border-gray-200' };
        default:
            return { color: isDark ? 'bg-gray-500/20 text-gray-400 border-gray-500/30' : 'bg-gray-100 text-gray-700 border-gray-200' };
    }
};

export default function PortalEstimateDetailPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [estimate, setEstimate] = useState<Estimate | null>(null);

    const estimateId = params?.id as string;

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated && estimateId) fetchEstimate();
    }, [isAuthenticated, estimateId]);

    const fetchEstimate = async () => {
        try {
            const res = await portalDataApi.getEstimate(estimateId);
            setEstimate(res.data.estimate);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else if (err.response?.status === 404) {
                toast({ title: 'Error', description: 'Estimate not found', variant: 'destructive' });
                router.push('/portal/estimates');
            } else {
                toast({ title: 'Error', description: 'Failed to load estimate', variant: 'destructive' });
            }
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const handlePrint = () => window.print();

    const isExpired = estimate?.expiryDate && new Date(estimate.expiryDate) < new Date() && estimate.status === 'Sent';

    if (authLoading || loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }
    if (!isAuthenticated || !estimate) return null;

    return (
        <div className={`flex h-screen print:h-auto ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden print:overflow-visible print:h-auto">
                <header className={`h-14 px-6 flex items-center justify-between border-b print:hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-3">
                        <Link href="/portal/estimates">
                            <Button variant="ghost" size="sm" className={isDark ? 'text-gray-400 hover:text-white' : ''}>
                                <ArrowLeft className="w-4 h-4 mr-1" />
                                Back
                            </Button>
                        </Link>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Estimate {estimate.estimateNumber}
                        </h1>
                        <Badge variant="outline" className={getStatusBadge(isExpired ? 'Expired' : estimate.status, isDark).color}>
                            {isExpired ? 'Expired' : estimate.status}
                        </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button variant="outline" size="sm" onClick={handlePrint} className={isDark ? 'border-[#3d4148]' : ''}>
                            <Printer className="w-4 h-4 mr-1" />
                            Print
                        </Button>
                        <ThemeToggle />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6 print:p-0">
                    <div className="max-w-4xl mx-auto">
                        <div className={cn("p-6 rounded-xl border print:border-none print:shadow-none", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    {estimate.company?.logoUrl ? (
                                        <img src={estimate.company.logoUrl} alt={estimate.company.name} className="h-12 mb-2" />
                                    ) : (
                                        <div className={cn("p-3 rounded-lg inline-flex mb-2", isDark ? 'bg-blue-500/20' : 'bg-blue-100')}>
                                            <Building2 className={`w-6 h-6 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                        </div>
                                    )}
                                    <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{estimate.company?.name}</h2>
                                    {estimate.company?.addressLine1 && (
                                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                            {estimate.company.addressLine1}, {estimate.company.city}, {estimate.company.state} {estimate.company.zipcode}
                                        </p>
                                    )}
                                </div>
                                <div className="text-right">
                                    <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>ESTIMATE</h3>
                                    <p className={`text-lg font-mono ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>{estimate.estimateNumber}</p>
                                    <div className="mt-2 space-y-1">
                                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                            <Calendar className="w-3 h-3 inline mr-1" />
                                            Date: {formatDate(estimate.date)}
                                        </p>
                                        {estimate.expiryDate && (
                                            <p className={`text-sm ${isExpired ? 'text-red-500' : (isDark ? 'text-gray-400' : 'text-gray-500')}`}>
                                                <Clock className="w-3 h-3 inline mr-1" />
                                                Expires: {formatDate(estimate.expiryDate)}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Line Items */}
                            <div className={cn("rounded-lg border overflow-hidden mb-4", isDark ? 'border-[#2d3136]' : 'border-gray-200')}>
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136] bg-[#2d3136]/50' : 'bg-gray-50'}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Qty</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Rate</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {estimate.items?.map((item, i) => (
                                            <TableRow key={item.id || i} className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{item.description}</TableCell>
                                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{item.quantity}</TableCell>
                                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{formatCurrency(item.rate)}</TableCell>
                                                <TableCell className={`text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(item.amount)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Totals */}
                            <div className="flex justify-end">
                                <div className="w-64 space-y-2">
                                    <div className="flex justify-between">
                                        <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Subtotal</span>
                                        <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{formatCurrency(estimate.subtotal)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Tax</span>
                                        <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{formatCurrency(estimate.taxAmount)}</span>
                                    </div>
                                    <div className={cn("flex justify-between pt-2 border-t", isDark ? 'border-[#2d3136]' : 'border-gray-200')}>
                                        <span className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Total</span>
                                        <span className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(estimate.totalAmount)}</span>
                                    </div>
                                </div>
                            </div>

                            {estimate.notes && (
                                <div className={cn("mt-6 p-4 rounded-lg", isDark ? 'bg-[#2d3136]' : 'bg-gray-50')}>
                                    <p className={`text-xs uppercase mb-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Notes</p>
                                    <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{estimate.notes}</p>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
