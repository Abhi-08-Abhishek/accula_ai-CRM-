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
    ArrowLeft, Calendar, FileText, Download, Loader2, Ban,
    CreditCard, Building2, Clock, CheckCircle, XCircle, Upload
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface VendorPayment {
    id: string;
    amount: number;
    currency: string;
    status: string;
    method: string;
    referenceNumber?: string;
    bankName?: string;
    chequeNumber?: string;
    chequeDate?: string;
    paymentType?: string;
    paymentDate: string;
    initiatedAt: string;
    approvedAt?: string;
    rejectedAt?: string;
    notes?: string;
    receiptUrl?: string;
    vendorName?: string;
    vendorEmail?: string;
    purchaseOrder?: {
        id: string;
        poNumber: string;
        totalAmount: number;
        status: string;
        date: string;
    };
}

const PAYMENT_METHODS: Record<string, string> = {
    BankTransfer: 'Bank Transfer',
    Cheque: 'Cheque',
    UPI: 'UPI',
    Cash: 'Cash',
    Other: 'Other',
};

export default function PaymentDetailPage() {
    const router = useRouter();
    const params = useParams();
    const { id } = params;
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [payment, setPayment] = useState<VendorPayment | null>(null);
    const [uploading, setUploading] = useState(false);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated && id) {
            fetchPaymentDetails(id as string);
        }
    }, [isAuthenticated, id]);

    const fetchPaymentDetails = async (paymentId: string) => {
        try {
            const response = await vendorPortalDataApi.getPaymentDetails(paymentId);
            if (response.data.success) {
                setPayment(response.data.payment);
            }
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load payment details', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleUploadReceipt = async (file: File) => {
        if (!payment) return;
        setUploading(true);
        try {
            await vendorPortalDataApi.uploadPaymentReceipt(payment.id, file);
            toast({ title: 'Success', description: 'Receipt uploaded successfully' });
            fetchPaymentDetails(payment.id);
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to upload receipt',
                variant: 'destructive'
            });
        } finally {
            setUploading(false);
        }
    };

    const handleCancel = async () => {
        if (!payment || !confirm('Are you sure you want to cancel this payment?')) return;

        try {
            await vendorPortalDataApi.cancelPayment(payment.id);
            toast({ title: 'Success', description: 'Payment cancelled' });
            router.push('/vendor-portal/payments');
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to cancel payment',
                variant: 'destructive'
            });
        }
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

    const formatDate = (date?: string) => {
        if (!date) return '-';
        return new Date(date).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric'
        });
    };

    const formatDateTime = (date?: string) => {
        if (!date) return '-';
        return new Date(date).toLocaleString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric',
            hour: '2-digit', minute: '2-digit'
        });
    };

    const getStatusBadge = (status: string) => {
        const styles: Record<string, { bg: string; text: string; icon: React.ReactNode }> = {
            Pending: {
                bg: isDark ? 'bg-amber-500/20' : 'bg-amber-100',
                text: isDark ? 'text-amber-400' : 'text-amber-700',
                icon: <Clock className="w-4 h-4" />
            },
            Approved: {
                bg: isDark ? 'bg-green-500/20' : 'bg-green-100',
                text: isDark ? 'text-green-400' : 'text-green-700',
                icon: <CheckCircle className="w-4 h-4" />
            },
            Rejected: {
                bg: isDark ? 'bg-red-500/20' : 'bg-red-100',
                text: isDark ? 'text-red-400' : 'text-red-700',
                icon: <XCircle className="w-4 h-4" />
            },
            Cancelled: {
                bg: isDark ? 'bg-gray-500/20' : 'bg-gray-100',
                text: isDark ? 'text-gray-400' : 'text-gray-600',
                icon: <Ban className="w-4 h-4" />
            },
        };
        return styles[status] || styles.Pending;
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

    if (!payment) {
        return (
            <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <VendorPortalSidebar />
                <div className="flex-1 flex flex-col items-center justify-center p-6">
                    <h2 className={`text-xl font-semibold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>Payment Not Found</h2>
                    <p className={`mb-6 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>The payment you are looking for does not exist.</p>
                    <Button variant="outline" onClick={() => router.push('/vendor-portal/payments')}>
                        Go Back
                    </Button>
                </div>
            </div>
        );
    }

    const statusStyle = getStatusBadge(payment.status);

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <VendorPortalSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Link
                            href="/vendor-portal/payments"
                            className={`p-2 rounded-lg transition-colors ${isDark ? 'hover:bg-[#3d4148] text-gray-400' : 'hover:bg-gray-100 text-gray-500'}`}
                        >
                            <ArrowLeft className="w-5 h-5" />
                        </Link>
                        <div>
                            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Payment Details
                            </h1>
                        </div>
                        <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium ml-2", statusStyle.bg, statusStyle.text)}>
                            {statusStyle.icon}
                            {payment.status}
                        </span>
                    </div>
                    <div className="flex items-center gap-3">
                        {payment.status === 'Pending' && (
                            <Button variant="destructive" size="sm" onClick={handleCancel} className="bg-red-600 hover:bg-red-700">
                                <Ban className="w-4 h-4 mr-2" />
                                Cancel Payment
                            </Button>
                        )}
                        <VendorNotificationBell />
                        <ThemeToggle />
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-4xl mx-auto space-y-6">

                        {/* Amount Card */}
                        <div className={cn("rounded-xl border p-6 text-center", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                            <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Payment Amount</p>
                            <p className={`text-4xl font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                {formatCurrency(payment.amount)}
                            </p>
                            <p className={`text-sm mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                {PAYMENT_METHODS[payment.method] || payment.method} • {formatDate(payment.paymentDate)}
                            </p>
                        </div>

                        {/* Details Grid */}
                        <div className={cn("rounded-xl border p-6", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                            <h3 className={`text-lg font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Payment Information
                            </h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                <div>
                                    <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Reference Number</p>
                                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        {payment.referenceNumber || '-'}
                                    </p>
                                </div>
                                <div>
                                    <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Bank Name</p>
                                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        {payment.bankName || '-'}
                                    </p>
                                </div>
                                {payment.chequeNumber && (
                                    <>
                                        <div>
                                            <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Cheque Number</p>
                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                {payment.chequeNumber}
                                            </p>
                                        </div>
                                        <div>
                                            <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Cheque Date</p>
                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                {formatDate(payment.chequeDate)}
                                            </p>
                                        </div>
                                    </>
                                )}
                                <div>
                                    <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Initiated At</p>
                                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        {formatDateTime(payment.initiatedAt)}
                                    </p>
                                </div>
                                {payment.approvedAt && (
                                    <div>
                                        <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Approved At</p>
                                        <p className={`font-medium text-green-500`}>
                                            {formatDateTime(payment.approvedAt)}
                                        </p>
                                    </div>
                                )}
                                {payment.rejectedAt && (
                                    <div>
                                        <p className={`text-sm mb-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Rejected At</p>
                                        <p className={`font-medium text-red-500`}>
                                            {formatDateTime(payment.rejectedAt)}
                                        </p>
                                    </div>
                                )}
                            </div>

                            {payment.notes && (
                                <div className={`mt-6 pt-6 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                    <p className={`text-sm mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Notes</p>
                                    <p className={`text-sm whitespace-pre-wrap ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        {payment.notes}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Purchase Order */}
                        {payment.purchaseOrder && (
                            <div className={cn("rounded-xl border p-6", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                <h3 className={`text-lg font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    Linked Purchase Order
                                </h3>
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2.5 rounded-lg ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                            <FileText className="w-5 h-5 text-blue-500" />
                                        </div>
                                        <div>
                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                {payment.purchaseOrder.poNumber}
                                            </p>
                                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                {formatCurrency(payment.purchaseOrder.totalAmount)} • {payment.purchaseOrder.status}
                                            </p>
                                        </div>
                                    </div>
                                    <Link href={`/vendor-portal/purchase-orders/${payment.purchaseOrder.id}`}>
                                        <Button variant="outline" size="sm">View PO</Button>
                                    </Link>
                                </div>
                            </div>
                        )}

                        {/* Receipt */}
                        <div className={cn("rounded-xl border p-6", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                            <h3 className={`text-lg font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Payment Receipt
                            </h3>
                            {payment.receiptUrl ? (
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-2.5 rounded-lg ${isDark ? 'bg-emerald-500/20' : 'bg-emerald-100'}`}>
                                            <FileText className="w-5 h-5 text-emerald-500" />
                                        </div>
                                        <div>
                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                Receipt Uploaded
                                            </p>
                                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                Click to download
                                            </p>
                                        </div>
                                    </div>
                                    <a href={payment.receiptUrl} target="_blank" rel="noreferrer">
                                        <Button variant="outline" size="sm">
                                            <Download className="w-4 h-4 mr-2" />
                                            Download
                                        </Button>
                                    </a>
                                </div>
                            ) : payment.status === 'Pending' ? (
                                <div className="text-center py-4">
                                    <p className={`text-sm mb-3 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                        No receipt uploaded yet. Upload a receipt to expedite approval.
                                    </p>
                                    <label className="cursor-pointer">
                                        <input
                                            type="file"
                                            className="hidden"
                                            accept=".pdf,.jpg,.jpeg,.png"
                                            onChange={(e) => {
                                                if (e.target.files?.[0]) {
                                                    handleUploadReceipt(e.target.files[0]);
                                                }
                                            }}
                                        />
                                        <Button disabled={uploading} className="bg-emerald-600 hover:bg-emerald-700">
                                            {uploading ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Upload className="w-4 h-4 mr-2" />}
                                            Upload Receipt
                                        </Button>
                                    </label>
                                </div>
                            ) : (
                                <p className={`text-sm text-center ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                    No receipt was uploaded for this payment.
                                </p>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
