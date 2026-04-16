'use client';

import { useEffect, useState, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { VendorNotificationBell } from '@/components/vendor-portal/VendorNotificationBell';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import {
    TrendingUp, IndianRupee, Eye, Upload, Ban, FileText, Building2, Download, Plus,
    Loader2, Clock, CheckCircle, CreditCard, X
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
    paymentType?: string;
    paymentDate: string;
    initiatedAt: string;
    approvedAt?: string;
    rejectedAt?: string;
    notes?: string;
    receiptUrl?: string;
    purchaseOrder?: {
        id: string;
        poNumber: string;
    };
}

interface PaymentStats {
    pending: { count: number; amount: number };
    approved: { count: number; amount: number };
    rejected: { count: number; amount: number };
    total: { count: number; amount: number };
}

interface PurchaseOrder {
    id: string;
    poNumber: string;
    totalAmount: number;
}

const PAYMENT_METHODS = [
    { value: 'BankTransfer', label: 'Bank Transfer' },
    { value: 'Cheque', label: 'Cheque' },
    { value: 'UPI', label: 'UPI' },
    { value: 'Cash', label: 'Cash' },
    { value: 'Other', label: 'Other' },
];

const STATUS_TABS = [
    { value: 'all', label: 'All Payments' },
    { value: 'Pending', label: 'Pending' },
    { value: 'Approved', label: 'Approved' },
    { value: 'Rejected', label: 'Rejected' },
];

export default function VendorPortalPaymentsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();
    const fileInputRef = useRef<HTMLInputElement>(null);

    const [loading, setLoading] = useState(true);
    const [payments, setPayments] = useState<VendorPayment[]>([]);
    const [stats, setStats] = useState<PaymentStats | null>(null);
    const [activeStatus, setActiveStatus] = useState('all');
    const [showRecordModal, setShowRecordModal] = useState(false);
    const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [uploadingId, setUploadingId] = useState<string | null>(null);

    // Form state
    const [formData, setFormData] = useState({
        amount: '',
        method: 'BankTransfer',
        referenceNumber: '',
        bankName: '',
        chequeNumber: '',
        chequeDate: '',
        paymentDate: new Date().toISOString().split('T')[0],
        purchaseOrderId: '',
        notes: ''
    });

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchData();
        }
    }, [isAuthenticated, activeStatus]);

    const fetchData = async () => {
        try {
            const params = activeStatus !== 'all' ? { status: activeStatus } : {};
            const [paymentsRes, statsRes, posRes] = await Promise.all([
                vendorPortalDataApi.getPayments(params),
                vendorPortalDataApi.getPaymentStats(),
                vendorPortalDataApi.getPurchaseOrders({ limit: 100 })
            ]);

            setPayments(paymentsRes.data.payments || []);
            setStats(statsRes.data.stats || null);
            setPurchaseOrders(posRes.data.purchaseOrders || []);
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load payments', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleRecordPayment = async () => {
        if (!formData.amount || parseFloat(formData.amount) <= 0) {
            toast({ title: 'Error', description: 'Please enter a valid amount', variant: 'destructive' });
            return;
        }

        setSubmitting(true);
        try {
            await vendorPortalDataApi.recordPayment({
                amount: parseFloat(formData.amount),
                method: formData.method,
                referenceNumber: formData.referenceNumber || undefined,
                bankName: formData.bankName || undefined,
                chequeNumber: formData.chequeNumber || undefined,
                chequeDate: formData.chequeDate || undefined,
                paymentDate: formData.paymentDate || undefined,
                purchaseOrderId: formData.purchaseOrderId || undefined,
                notes: formData.notes || undefined,
            });

            toast({ title: 'Success', description: 'Payment recorded and submitted for approval' });
            setShowRecordModal(false);
            resetForm();
            fetchData();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to record payment',
                variant: 'destructive'
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleUploadReceipt = async (paymentId: string, file: File) => {
        setUploadingId(paymentId);
        try {
            await vendorPortalDataApi.uploadPaymentReceipt(paymentId, file);
            toast({ title: 'Success', description: 'Receipt uploaded successfully' });
            fetchData();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to upload receipt',
                variant: 'destructive'
            });
        } finally {
            setUploadingId(null);
        }
    };

    const handleCancelPayment = async (id: string) => {
        if (!confirm('Are you sure you want to cancel this payment?')) return;

        try {
            await vendorPortalDataApi.cancelPayment(id);
            toast({ title: 'Success', description: 'Payment cancelled' });
            fetchData();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to cancel payment',
                variant: 'destructive'
            });
        }
    };

    const resetForm = () => {
        setFormData({
            amount: '',
            method: 'BankTransfer',
            referenceNumber: '',
            bankName: '',
            chequeNumber: '',
            chequeDate: '',
            paymentDate: new Date().toISOString().split('T')[0],
            purchaseOrderId: '',
            notes: ''
        });
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);

    const formatDate = (date?: string) => {
        if (!date) return '-';
        return new Date(date).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric'
        });
    };

    const getStatusBadge = (status: string) => {
        const styles: Record<string, string> = {
            Pending: isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700',
            Approved: isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700',
            Rejected: isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700',
            Cancelled: isDark ? 'bg-gray-500/20 text-gray-400' : 'bg-gray-100 text-gray-600',
        };
        return styles[status] || styles.Pending;
    };

    const getMethodLabel = (method: string) => {
        return PAYMENT_METHODS.find(m => m.value === method)?.label || method;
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
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Payments</h1>
                    <div className="flex items-center gap-3">
                        {/* <Button onClick={() => setShowRecordModal(true)} className="bg-emerald-600 hover:bg-emerald-700">
                            <Plus className="w-4 h-4 mr-2" />
                            Record Payment
                        </Button> */}
                        <VendorNotificationBell />
                        <ThemeToggle />
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                        </div>
                    ) : (
                        <div className="max-w-6xl mx-auto space-y-6">
                            {/* Stats Cards */}
                            {stats && (
                                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                    <div className={cn("p-5 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                        <div className="flex items-center justify-between mb-3">
                                            <div className={cn("p-2.5 rounded-xl", isDark ? 'bg-amber-500/20' : 'bg-amber-100')}>
                                                <Clock className="w-5 h-5 text-amber-500" />
                                            </div>
                                            <span className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                {stats.pending.count} payments
                                            </span>
                                        </div>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>
                                            {formatCurrency(stats.pending.amount)}
                                        </p>
                                        <p className={`text-xs font-medium mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            Pending Approval
                                        </p>
                                    </div>

                                    <div className={cn("p-5 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                        <div className="flex items-center justify-between mb-3">
                                            <div className={cn("p-2.5 rounded-xl", isDark ? 'bg-green-500/20' : 'bg-green-100')}>
                                                <CheckCircle className="w-5 h-5 text-green-500" />
                                            </div>
                                            <span className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                {stats.approved.count} payments
                                            </span>
                                        </div>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>
                                            {formatCurrency(stats.approved.amount)}
                                        </p>
                                        <p className={`text-xs font-medium mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            Approved
                                        </p>
                                    </div>

                                    <div className={cn("p-5 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                        <div className="flex items-center justify-between mb-3">
                                            <div className={cn("p-2.5 rounded-xl", isDark ? 'bg-red-500/20' : 'bg-red-100')}>
                                                <Ban className="w-5 h-5 text-red-500" />
                                            </div>
                                            <span className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                {stats.rejected.count} payments
                                            </span>
                                        </div>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-red-400' : 'text-red-600'}`}>
                                            {formatCurrency(stats.rejected.amount)}
                                        </p>
                                        <p className={`text-xs font-medium mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            Rejected
                                        </p>
                                    </div>

                                    <div className={cn("p-5 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                        <div className="flex items-center justify-between mb-3">
                                            <div className={cn("p-2.5 rounded-xl", isDark ? 'bg-blue-500/20' : 'bg-blue-100')}>
                                                <TrendingUp className="w-5 h-5 text-blue-500" />
                                            </div>
                                            <span className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                {stats.total.count} total
                                            </span>
                                        </div>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {formatCurrency(stats.total.amount)}
                                        </p>
                                        <p className={`text-xs font-medium mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            Total Recorded
                                        </p>
                                    </div>
                                </div>
                            )}

                            {/* Status Tabs */}
                            <div className={cn("flex gap-1 p-1 rounded-lg w-fit", isDark ? 'bg-[#232629]' : 'bg-gray-100')}>
                                {STATUS_TABS.map(tab => (
                                    <button
                                        key={tab.value}
                                        onClick={() => setActiveStatus(tab.value)}
                                        className={cn(
                                            "px-4 py-2 text-sm font-medium rounded-md transition-colors",
                                            activeStatus === tab.value
                                                ? isDark ? 'bg-[#3d4148] text-white' : 'bg-white text-gray-900 shadow-sm'
                                                : isDark ? 'text-gray-400 hover:text-white' : 'text-gray-600 hover:text-gray-900'
                                        )}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Payments Table */}
                            <div className={cn("rounded-xl border overflow-hidden", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                {payments.length > 0 ? (
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                                    <th className="px-6 py-3 font-medium">Date</th>
                                                    <th className="px-6 py-3 font-medium">Reference</th>
                                                    <th className="px-6 py-3 font-medium">Method</th>
                                                    <th className="px-6 py-3 font-medium">PO</th>
                                                    <th className="px-6 py-3 font-medium text-right">Amount</th>
                                                    <th className="px-6 py-3 font-medium">Status</th>
                                                    <th className="px-6 py-3 font-medium">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {payments.map((payment) => (
                                                    <tr
                                                        key={payment.id}
                                                        className={cn(
                                                            "border-b transition-colors",
                                                            isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-50 hover:bg-gray-50'
                                                        )}
                                                    >
                                                        <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                            {formatDate(payment.paymentDate)}
                                                        </td>
                                                        <td className={`px-6 py-4 text-sm font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                                            {payment.referenceNumber || '-'}
                                                        </td>
                                                        <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                            {getMethodLabel(payment.method)}
                                                        </td>
                                                        <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                            {payment.purchaseOrder?.poNumber || '-'}
                                                        </td>
                                                        <td className={`px-6 py-4 text-sm text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                            {formatCurrency(payment.amount)}
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <span className={cn(
                                                                "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
                                                                getStatusBadge(payment.status)
                                                            )}>
                                                                {payment.status}
                                                            </span>
                                                        </td>
                                                        <td className="px-6 py-4">
                                                            <div className="flex items-center gap-2">
                                                                <button
                                                                    onClick={() => router.push(`/vendor-portal/payments/${payment.id}`)}
                                                                    className={cn("p-1.5 rounded-lg transition-colors", isDark ? 'hover:bg-[#3d4148]' : 'hover:bg-gray-100')}
                                                                    title="View Details"
                                                                >
                                                                    <Eye className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                                </button>
                                                                {payment.status === 'Pending' && !payment.receiptUrl && (
                                                                    <>
                                                                        <input
                                                                            type="file"
                                                                            ref={fileInputRef}
                                                                            className="hidden"
                                                                            accept=".pdf,.jpg,.jpeg,.png"
                                                                            onChange={(e) => {
                                                                                if (e.target.files?.[0]) {
                                                                                    handleUploadReceipt(payment.id, e.target.files[0]);
                                                                                }
                                                                            }}
                                                                        />
                                                                        <button
                                                                            onClick={() => {
                                                                                fileInputRef.current?.click();
                                                                            }}
                                                                            disabled={uploadingId === payment.id}
                                                                            className={cn("p-1.5 rounded-lg transition-colors", isDark ? 'hover:bg-[#3d4148]' : 'hover:bg-gray-100')}
                                                                            title="Upload Receipt"
                                                                        >
                                                                            {uploadingId === payment.id ? (
                                                                                <Loader2 className="w-4 h-4 animate-spin text-emerald-500" />
                                                                            ) : (
                                                                                <Upload className={`w-4 h-4 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`} />
                                                                            )}
                                                                        </button>
                                                                    </>
                                                                )}
                                                                {payment.status === 'Pending' && (
                                                                    <button
                                                                        onClick={() => handleCancelPayment(payment.id)}
                                                                        className={cn("p-1.5 rounded-lg transition-colors", isDark ? 'hover:bg-red-500/20' : 'hover:bg-red-100')}
                                                                        title="Cancel Payment"
                                                                    >
                                                                        <Ban className="w-4 h-4 text-red-500" />
                                                                    </button>
                                                                )}
                                                                {payment.receiptUrl && (
                                                                    <a
                                                                        href={payment.receiptUrl}
                                                                        target="_blank"
                                                                        rel="noopener noreferrer"
                                                                        className={cn("p-1.5 rounded-lg transition-colors", isDark ? 'hover:bg-[#3d4148]' : 'hover:bg-gray-100')}
                                                                        title="Download Advice"
                                                                    >
                                                                        <Download className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                ) : (
                                    <div className="p-12 text-center">
                                        <div className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                                            <CreditCard className={`w-8 h-8 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        </div>
                                        <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                            No payments found
                                        </p>
                                        <p className={`text-sm mt-1 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                            Record a payment to get started
                                        </p>
                                        <Button onClick={() => setShowRecordModal(true)} className="mt-4 bg-emerald-600 hover:bg-emerald-700">
                                            <Plus className="w-4 h-4 mr-2" />
                                            Record Payment
                                        </Button>
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </main>
            </div>

            {/* Record Payment Modal */}
            {showRecordModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className={cn("w-full max-w-lg rounded-xl p-6 shadow-xl max-h-[90vh] overflow-y-auto", isDark ? 'bg-[#232629]' : 'bg-white')}>
                        <div className="flex items-center justify-between mb-6">
                            <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Record Payment
                            </h2>
                            <button onClick={() => { setShowRecordModal(false); resetForm(); }}>
                                <X className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Amount *
                                    </label>
                                    <Input
                                        type="number"
                                        step="any"
                                        min="0.01"
                                        value={formData.amount}
                                        onChange={(e) => setFormData({ ...formData, amount: e.target.value })}
                                        placeholder="0.00"
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Payment Date
                                    </label>
                                    <Input
                                        type="date"
                                        value={formData.paymentDate}
                                        onChange={(e) => setFormData({ ...formData, paymentDate: e.target.value })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Payment Method
                                </label>
                                <select
                                    value={formData.method}
                                    onChange={(e) => setFormData({ ...formData, method: e.target.value })}
                                    className={cn(
                                        "w-full px-3 py-2 rounded-lg border text-sm",
                                        isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-white border-gray-200 text-gray-900'
                                    )}
                                >
                                    {PAYMENT_METHODS.map(m => (
                                        <option key={m.value} value={m.value}>{m.label}</option>
                                    ))}
                                </select>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Reference Number
                                    </label>
                                    <Input
                                        value={formData.referenceNumber}
                                        onChange={(e) => setFormData({ ...formData, referenceNumber: e.target.value })}
                                        placeholder="UTR / Transaction ID"
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Bank Name
                                    </label>
                                    <Input
                                        value={formData.bankName}
                                        onChange={(e) => setFormData({ ...formData, bankName: e.target.value })}
                                        placeholder="HDFC, ICICI, etc."
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                            </div>

                            {formData.method === 'Cheque' && (
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                            Cheque Number
                                        </label>
                                        <Input
                                            value={formData.chequeNumber}
                                            onChange={(e) => setFormData({ ...formData, chequeNumber: e.target.value })}
                                            placeholder="Cheque #"
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                        />
                                    </div>
                                    <div>
                                        <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                            Cheque Date
                                        </label>
                                        <Input
                                            type="date"
                                            value={formData.chequeDate}
                                            onChange={(e) => setFormData({ ...formData, chequeDate: e.target.value })}
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                        />
                                    </div>
                                </div>
                            )}

                            <div>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Link to Purchase Order
                                </label>
                                <select
                                    value={formData.purchaseOrderId}
                                    onChange={(e) => setFormData({ ...formData, purchaseOrderId: e.target.value })}
                                    className={cn(
                                        "w-full px-3 py-2 rounded-lg border text-sm",
                                        isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-white border-gray-200 text-gray-900'
                                    )}
                                >
                                    <option value="">None (General Payment)</option>
                                    {purchaseOrders.map(po => (
                                        <option key={po.id} value={po.id}>
                                            {po.poNumber} - {formatCurrency(po.totalAmount)}
                                        </option>
                                    ))}
                                </select>
                            </div>

                            <div>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Notes
                                </label>
                                <textarea
                                    value={formData.notes}
                                    onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                    rows={3}
                                    placeholder="Any additional notes..."
                                    className={cn(
                                        "w-full px-3 py-2 rounded-lg border text-sm resize-none",
                                        isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white placeholder:text-gray-600' : ''
                                    )}
                                />
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6">
                            <Button variant="outline" onClick={() => { setShowRecordModal(false); resetForm(); }} className="flex-1">
                                Cancel
                            </Button>
                            <Button onClick={handleRecordPayment} disabled={submitting} className="flex-1 bg-emerald-600 hover:bg-emerald-700">
                                {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <CreditCard className="w-4 h-4 mr-2" />}
                                Record Payment
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
