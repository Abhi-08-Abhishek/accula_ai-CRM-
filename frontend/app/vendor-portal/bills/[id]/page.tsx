'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import Link from 'next/link';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { VendorNotificationBell } from '@/components/vendor-portal/VendorNotificationBell';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    ArrowLeft, Calendar, FileText, Download, Loader2,
    Trash2, DollarSign, Clock, CheckCircle, XCircle
} from 'lucide-react';
import { cn } from '@/lib/utils';

// Types (should ideally be shared)
interface Attachment {
    fileName: string;
    fileUrl: string;
    fileType: string;
}

interface BillSubmission {
    id: string;
    billNumber: string;
    billDate: string;
    dueDate?: string;
    totalAmount: number;
    status: string;
    notes?: string;
    purchaseOrder?: {
        id: string;
        poNumber: string;
        date: string;
    };
    submittedAt: string;
    attachments?: Attachment[];
}

export default function BillDetailPage() {
    const router = useRouter();
    const params = useParams();
    const { id } = params;
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [bill, setBill] = useState<BillSubmission | null>(null);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated && id) {
            fetchBillDetails(id as string);
        }
    }, [isAuthenticated, id]);

    const fetchBillDetails = async (billId: string) => {
        try {
            const response = await vendorPortalDataApi.getBillDetails(billId);
            if (response.data.success) {
                setBill(response.data.data.bill);
            }
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to load bill details',
                variant: 'destructive'
            });
            // Redirect back to list on error if needed, but keeping it visible for now
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!bill || !confirm('Are you sure you want to delete this bill submission?')) return;

        try {
            await vendorPortalDataApi.deleteBillSubmission(bill.id);
            toast({ title: 'Success', description: 'Bill deleted successfully' });
            router.push('/vendor-portal/bills');
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to delete bill',
                variant: 'destructive'
            });
        }
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

    const getStatusBadge = (status: string) => {
        const styles = {
            Pending: isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700',
            InReview: isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700',
            Approved: isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700',
            Rejected: isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700',
            Converted: isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-700',
        };
        return styles[status as keyof typeof styles] || styles.Pending;
    };

    if (authLoading || !isAuthenticated) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
        );
    }

    if (loading) {
        return (
            <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <VendorPortalSidebar />
                <div className="flex-1 flex items-center justify-center">
                    <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                </div>
            </div>
        );
    }

    if (!bill) {
        return (
            <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <VendorPortalSidebar />
                <div className="flex-1 flex flex-col items-center justify-center p-6">
                    <h2 className={`text-xl font-semibold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>Bill Not Found</h2>
                    <p className={`mb-6 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>The bill submission you are looking for does not exist.</p>
                    <Button variant="outline" onClick={() => router.push('/vendor-portal/bills')}>
                        Go Back
                    </Button>
                </div>
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <VendorPortalSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Link
                            href="/vendor-portal/bills"
                            className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-[#3d4148] text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <div>
                            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                {bill.billNumber}
                            </h1>
                        </div>
                        <span className={cn(
                            "px-2.5 py-0.5 rounded-full text-xs font-medium ml-2",
                            getStatusBadge(bill.status)
                        )}>
                            {bill.status}
                        </span>
                    </div>
                    <div className="flex items-center gap-3">
                        {bill.status === 'Pending' && (
                            <Button
                                variant="destructive"
                                size="sm"
                                onClick={handleDelete}
                                className="bg-red-600 hover:bg-red-700"
                            >
                                <Trash2 className="w-4 h-4 mr-2" />
                                Delete Submission
                            </Button>
                        )}
                        <VendorNotificationBell />
                        <ThemeToggle />
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-4xl mx-auto space-y-6">

                        {/* Summary Card */}
                        <div className={cn(
                            "rounded-xl border p-6",
                            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                        )}>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
                                <div>
                                    <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Bill Date</p>
                                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        {formatDate(bill.billDate)}
                                    </p>
                                </div>
                                <div>
                                    <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Due Date</p>
                                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        {bill.dueDate ? formatDate(bill.dueDate) : '-'}
                                    </p>
                                </div>
                                <div>
                                    <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Amount</p>
                                    <p className={`font-medium text-lg ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                        {formatCurrency(bill.totalAmount)}
                                    </p>
                                </div>
                                <div>
                                    <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>PO Reference</p>
                                    {bill.purchaseOrder ? (
                                        <Link
                                            href={`/vendor-portal/purchase-orders/${bill.purchaseOrder.id}`}
                                            className={`font-medium hover:underline ${isDark ? 'text-blue-400' : 'text-blue-600'}`}
                                        >
                                            {bill.purchaseOrder.poNumber}
                                        </Link>
                                    ) : (
                                        <p className={`font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>-</p>
                                    )}
                                </div>
                            </div>

                            {/* Notes */}
                            {bill.notes && (
                                <div className={`mt-6 pt-6 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                    <p className={`text-sm mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Notes</p>
                                    <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        {bill.notes}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Attachments */}
                        {bill.attachments && bill.attachments.length > 0 && (
                            <div className={cn(
                                "rounded-xl border p-6",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <h3 className={`text-lg font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    Attachments
                                </h3>
                                <div className="space-y-3">
                                    {bill.attachments.map((file, index) => (
                                        <div
                                            key={index}
                                            className={cn(
                                                "flex items-center justify-between p-3 rounded-lg border",
                                                isDark ? 'border-[#2d3136] bg-[#1a1d21]' : 'border-gray-100 bg-gray-50'
                                            )}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div className={`p-2 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-white'}`}>
                                                    <FileText className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                                </div>
                                                <div>
                                                    <p className={`font-medium text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {file.fileName || `Attachment ${index + 1}`}
                                                    </p>
                                                    <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                        {file.fileType}
                                                    </p>
                                                </div>
                                            </div>
                                            <a
                                                href={`${process.env.NEXT_PUBLIC_API_URL}${file.fileUrl}`}
                                                target="_blank"
                                                rel="noreferrer"
                                                className={cn(
                                                    "p-2 rounded-lg transition-colors",
                                                    isDark ? 'hover:bg-[#2d3136] text-gray-400' : 'hover:bg-gray-200 text-gray-500'
                                                )}
                                            >
                                                <Download className="w-4 h-4" />
                                            </a>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
