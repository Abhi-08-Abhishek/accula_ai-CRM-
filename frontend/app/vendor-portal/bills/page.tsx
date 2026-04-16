'use client';

import { useEffect, useState } from 'react';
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
    FileText, Loader2, Plus, X, Upload, Calendar, DollarSign,
    Clock, CheckCircle, XCircle, Eye, Trash2, AlertCircle, RefreshCw, Search, IndianRupee
} from 'lucide-react';
import { cn } from '@/lib/utils';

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
    };
    submittedAt: string;
}

// Auto-generated bills from company that need vendor acknowledgement
interface AwaitingBill {
    id: string;
    referenceNumber: string;
    date: string;
    dueDate?: string;
    totalAmount: number;
    status: string;
    description?: string;
    poStatus?: string;
    poNumber?: string;
}

interface PurchaseOrder {
    id: string;
    poNumber: string;
    totalAmount: number;
}

export default function VendorPortalBillsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [bills, setBills] = useState<BillSubmission[]>([]);
    const [awaitingBills, setAwaitingBills] = useState<AwaitingBill[]>([]);
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
    const [submitting, setSubmitting] = useState(false);
    const [activeTab, setActiveTab] = useState<'awaiting' | 'submissions'>('awaiting');
    const [search, setSearch] = useState('');
    const [refreshing, setRefreshing] = useState(false);

    // Generate bill number automatically
    const generateBillNumber = () => {
        const year = new Date().getFullYear();
        const randomNum = Math.floor(1000 + Math.random() * 9000);
        const existingCount = bills.length + 1;
        return `VB-${year}-${String(existingCount).padStart(4, '0')}`;
    };

    // Form state
    const [formData, setFormData] = useState({
        billNumber: '',
        billDate: new Date().toISOString().split('T')[0],
        dueDate: '',
        totalAmount: '',
        purchaseOrderId: '',
        notes: ''
    });
    const [attachments, setAttachments] = useState<File[]>([]);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchAllData();
        }
    }, [isAuthenticated]);

    const fetchAllData = async (showRefreshToast = false) => {
        if (showRefreshToast) setRefreshing(true);
        else setLoading(true);
        await Promise.all([fetchBills(), fetchAwaitingBills(), fetchPurchaseOrders()]);
        setLoading(false);
        setRefreshing(false);
        if (showRefreshToast) {
            toast({ title: 'Refreshed', description: 'Data updated successfully' });
        }
    };

    const fetchBills = async () => {
        try {
            const response = await vendorPortalDataApi.getBillSubmissions({ limit: 50 });
            setBills(response.data.data?.bills || []);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load submissions', variant: 'destructive' });
        }
    };

    const fetchAwaitingBills = async () => {
        try {
            const response = await vendorPortalDataApi.getAwaitingBills();
            setAwaitingBills(response.data.bills || []);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load awaiting bills', variant: 'destructive' });
        }
    };

    const fetchPurchaseOrders = async () => {
        try {
            const response = await vendorPortalDataApi.getPurchaseOrders({ limit: 100 });
            setPurchaseOrders(response.data.purchaseOrders || []);
        } catch (err: any) {
            // Silent fail for POs - not critical
        }
    };

    // Filtered data based on search
    const filteredBills = bills.filter(b =>
        b.billNumber?.toLowerCase().includes(search.toLowerCase()) ||
        b.purchaseOrder?.poNumber?.toLowerCase().includes(search.toLowerCase())
    );

    const filteredAwaitingBills = awaitingBills.filter(b =>
        b.referenceNumber?.toLowerCase().includes(search.toLowerCase()) ||
        b.description?.toLowerCase().includes(search.toLowerCase())
    );

    // Stats computation
    const stats = {
        awaitingCount: awaitingBills.length,
        submissionsCount: bills.length,
        pendingAmount: bills.filter(b => b.status === 'Pending').reduce((sum, b) => sum + (b.totalAmount || 0), 0),
        approvedCount: bills.filter(b => b.status === 'Approved' || b.status === 'Converted').length,
    };

    const handleAcknowledgeBill = async (billId: string) => {
        try {
            await vendorPortalDataApi.acknowledgeBill(billId);
            toast({ title: 'Success', description: 'Bill acknowledged successfully' });
            fetchAwaitingBills(); // Refresh the list
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to acknowledge bill',
                variant: 'destructive'
            });
        }
    };

    const handleSubmitBill = async () => {
        if (!formData.billNumber || !formData.billDate || !formData.totalAmount) {
            toast({ title: 'Error', description: 'Please fill in required fields', variant: 'destructive' });
            return;
        }

        setSubmitting(true);
        try {
            const fd = new FormData();
            fd.append('billNumber', formData.billNumber);
            fd.append('billDate', formData.billDate);
            if (formData.dueDate) fd.append('dueDate', formData.dueDate);
            fd.append('totalAmount', formData.totalAmount);
            if (formData.purchaseOrderId) fd.append('purchaseOrderId', formData.purchaseOrderId);
            if (formData.notes) fd.append('notes', formData.notes);

            attachments.forEach(file => {
                fd.append('attachments', file);
            });

            await vendorPortalDataApi.submitBill(fd);
            toast({ title: 'Success', description: 'Bill submitted for approval' });
            setShowCreateModal(false);
            setFormData({
                billNumber: '',
                billDate: new Date().toISOString().split('T')[0],
                dueDate: '',
                totalAmount: '',
                purchaseOrderId: '',
                notes: ''
            });
            setAttachments([]);
            fetchBills();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to submit bill',
                variant: 'destructive'
            });
        } finally {
            setSubmitting(false);
        }
    };

    const handleDeleteBill = async (id: string) => {
        if (!confirm('Are you sure you want to delete this bill?')) return;
        try {
            await vendorPortalDataApi.deleteBillSubmission(id);
            toast({ title: 'Success', description: 'Bill deleted' });
            fetchBills();
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to delete bill', variant: 'destructive' });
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
            AwaitingApproval: isDark ? 'bg-orange-500/20 text-orange-400' : 'bg-orange-100 text-orange-700',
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

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <VendorPortalSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-3">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Bills</h1>
                        {stats.awaitingCount > 0 && (
                            <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-orange-500 text-white animate-pulse">
                                {stats.awaitingCount} Awaiting
                            </span>
                        )}
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => fetchAllData(true)}
                            disabled={refreshing}
                            className={isDark ? 'hover:bg-[#2d3136]' : ''}
                        >
                            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                        </Button>
                        <Button onClick={() => {
                            setFormData(prev => ({ ...prev, billNumber: generateBillNumber() }));
                            setShowCreateModal(true);
                        }} className="bg-emerald-600 hover:bg-emerald-700">
                            <Plus className="w-4 h-4 mr-2" />
                            Submit Bill
                        </Button>
                        <VendorNotificationBell />
                        <ThemeToggle />
                    </div>
                </header>

                {/* Tabs + Search */}
                <div className={`px-6 pt-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                    <div className="flex items-center justify-between">
                        <div className="flex gap-4">
                            <button
                                onClick={() => setActiveTab('awaiting')}
                                className={cn(
                                    "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
                                    activeTab === 'awaiting'
                                        ? isDark ? 'border-orange-500 text-orange-400' : 'border-orange-500 text-orange-600'
                                        : isDark ? 'border-transparent text-gray-500 hover:text-gray-300' : 'border-transparent text-gray-500 hover:text-gray-700'
                                )}
                            >
                                <AlertCircle className="w-4 h-4 inline mr-2" />
                                Awaiting Your Action {awaitingBills.length > 0 && <span className="ml-1 px-1.5 py-0.5 rounded-full text-xs bg-orange-500 text-white">{awaitingBills.length}</span>}
                            </button>
                            <button
                                onClick={() => setActiveTab('submissions')}
                                className={cn(
                                    "px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors",
                                    activeTab === 'submissions'
                                        ? isDark ? 'border-emerald-500 text-emerald-400' : 'border-emerald-500 text-emerald-600'
                                        : isDark ? 'border-transparent text-gray-500 hover:text-gray-300' : 'border-transparent text-gray-500 hover:text-gray-700'
                                )}
                            >
                                <FileText className="w-4 h-4 inline mr-2" />
                                My Submissions ({bills.length})
                            </button>
                        </div>
                        {/* Search */}
                        <div className="relative">
                            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                            <Input
                                placeholder="Search bills..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className={cn("pl-9 w-64 h-9", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}
                            />
                        </div>
                    </div>
                </div>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                        </div>
                    ) : activeTab === 'awaiting' ? (
                        /* Awaiting Bills Section */
                        filteredAwaitingBills.length > 0 ? (
                            <div className="max-w-5xl mx-auto">
                                <div className={cn(
                                    "rounded-xl border overflow-hidden mb-4",
                                    isDark ? 'bg-orange-500/10 border-orange-500/30' : 'bg-orange-50 border-orange-200'
                                )}>
                                    <div className="px-4 py-3 flex items-center gap-2">
                                        <AlertCircle className={cn("w-5 h-5", isDark ? 'text-orange-400' : 'text-orange-600')} />
                                        <p className={cn("text-sm", isDark ? 'text-orange-300' : 'text-orange-700')}>
                                            These bills were created by the company and require your acknowledgement.
                                        </p>
                                    </div>
                                </div>
                                <div className={cn(
                                    "rounded-xl border overflow-hidden",
                                    isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                )}>
                                    <table className="w-full">
                                        <thead>
                                            <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                                <th className="px-6 py-3 font-medium">Bill #</th>
                                                <th className="px-6 py-3 font-medium">Date</th>
                                                <th className="px-6 py-3 font-medium">Description</th>
                                                <th className="px-6 py-3 font-medium text-right">Amount</th>
                                                <th className="px-6 py-3 font-medium">Status</th>
                                                <th className="px-6 py-3 font-medium text-right">Actions</th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {filteredAwaitingBills.map((bill) => (
                                                <tr
                                                    key={bill.id}
                                                    className={cn(
                                                        "border-b transition-colors",
                                                        isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-50 hover:bg-gray-50'
                                                    )}
                                                >
                                                    <td className={`px-6 py-4 text-sm font-medium ${isDark ? 'text-orange-400' : 'text-orange-600'}`}>
                                                        {bill.referenceNumber}
                                                    </td>
                                                    <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                        {formatDate(bill.date)}
                                                    </td>
                                                    <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                        {bill.description || '-'}
                                                    </td>
                                                    <td className={`px-6 py-4 text-sm text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {formatCurrency(bill.totalAmount)}
                                                    </td>
                                                    <td className="px-6 py-4">
                                                        <span className={cn(
                                                            "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
                                                            getStatusBadge(bill.status)
                                                        )}>
                                                            Awaiting Approval
                                                        </span>
                                                    </td>
                                                    <td className="px-6 py-4 text-right">
                                                        {(() => {
                                                            const canAcknowledge = !bill.poStatus || ['Received', 'PartialReceived', 'Billed', 'PartialPaid', 'Closed', 'ReadyForBilling'].includes(bill.poStatus);
                                                            return (
                                                                <Button
                                                                    size="sm"
                                                                    disabled={!canAcknowledge}
                                                                    title={!canAcknowledge ? "Goods must be received before acknowledging" : "Acknowledge Bill"}
                                                                    onClick={() => handleAcknowledgeBill(bill.id)}
                                                                    className={cn(
                                                                        canAcknowledge ? "bg-emerald-600 hover:bg-emerald-700" : "bg-gray-400 cursor-not-allowed opacity-70"
                                                                    )}
                                                                >
                                                                    {canAcknowledge ? (
                                                                        <>
                                                                            <CheckCircle className="w-4 h-4 mr-1" />
                                                                            Acknowledge
                                                                        </>
                                                                    ) : (
                                                                        <>
                                                                            <Clock className="w-4 h-4 mr-1" />
                                                                            {bill.poStatus === 'Sent' || bill.poStatus === 'Acknowledged' ? 'Wait for GRN' : 'Pending'}
                                                                        </>
                                                                    )}
                                                                </Button>
                                                            );
                                                        })()}
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center justify-center py-20">
                                <div className={cn(
                                    "w-20 h-20 rounded-2xl flex items-center justify-center mb-4",
                                    isDark ? 'bg-[#232629]' : 'bg-gray-100'
                                )}>
                                    <CheckCircle className={`w-10 h-10 ${isDark ? 'text-emerald-600' : 'text-emerald-400'}`} />
                                </div>
                                <p className={`font-medium mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                    No bills awaiting your action
                                </p>
                                <p className={`text-sm ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                    You're all caught up!
                                </p>
                            </div>
                        )
                    ) : filteredBills.length > 0 ? (
                        /* Bill Submissions Section */
                        <div className="max-w-5xl mx-auto">
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                            )}>
                                <table className="w-full">
                                    <thead>
                                        <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                            <th className="px-6 py-3 font-medium">Bill #</th>
                                            <th className="px-6 py-3 font-medium">Date</th>
                                            <th className="px-6 py-3 font-medium">PO Ref</th>
                                            <th className="px-6 py-3 font-medium text-right">Amount</th>
                                            <th className="px-6 py-3 font-medium">Status</th>
                                            <th className="px-6 py-3 font-medium"></th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {filteredBills.map((bill) => (
                                            <tr
                                                key={bill.id}
                                                className={cn(
                                                    "border-b transition-colors",
                                                    isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-50 hover:bg-gray-50'
                                                )}
                                            >
                                                <td className={`px-6 py-4 text-sm font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                                    {bill.billNumber}
                                                </td>
                                                <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>
                                                    {formatDate(bill.billDate)}
                                                </td>
                                                <td className={`px-6 py-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                    {bill.purchaseOrder?.poNumber || '-'}
                                                </td>
                                                <td className={`px-6 py-4 text-sm text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                    {formatCurrency(bill.totalAmount)}
                                                </td>
                                                <td className="px-6 py-4">
                                                    <span className={cn(
                                                        "inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium",
                                                        getStatusBadge(bill.status)
                                                    )}>
                                                        {bill.status}
                                                    </span>
                                                </td>
                                                <td className="px-6 py-4">
                                                    <div className="flex items-center gap-2">
                                                        <button
                                                            onClick={() => router.push(`/vendor-portal/bills/${bill.id}`)}
                                                            className={cn(
                                                                "p-1.5 rounded-lg transition-colors",
                                                                isDark ? 'hover:bg-[#3d4148]' : 'hover:bg-gray-100'
                                                            )}
                                                        >
                                                            <Eye className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                                        </button>
                                                        {bill.status === 'Pending' && (
                                                            <button
                                                                onClick={() => handleDeleteBill(bill.id)}
                                                                className={cn(
                                                                    "p-1.5 rounded-lg transition-colors",
                                                                    isDark ? 'hover:bg-red-500/20' : 'hover:bg-red-100'
                                                                )}
                                                            >
                                                                <Trash2 className="w-4 h-4 text-red-500" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center py-20">
                            <div className={cn(
                                "w-20 h-20 rounded-2xl flex items-center justify-center mb-4",
                                isDark ? 'bg-[#232629]' : 'bg-gray-100'
                            )}>
                                <FileText className={`w-10 h-10 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            </div>
                            <p className={`font-medium mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                No bill submissions yet
                            </p>
                            <p className={`text-sm mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                Submit bills for approval to get paid faster
                            </p>
                            <Button onClick={() => {
                                setFormData(prev => ({ ...prev, billNumber: generateBillNumber() }));
                                setShowCreateModal(true);
                            }} className="bg-emerald-600 hover:bg-emerald-700">
                                <Plus className="w-4 h-4 mr-2" />
                                Submit Your First Bill
                            </Button>
                        </div>
                    )}
                </main>
            </div>

            {/* Create Modal */}
            {showCreateModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
                    <div className={cn(
                        "w-full max-w-lg rounded-xl p-6 shadow-xl",
                        isDark ? 'bg-[#232629]' : 'bg-white'
                    )}>
                        <div className="flex items-center justify-between mb-6">
                            <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Submit Bill for Approval
                            </h2>
                            <button onClick={() => setShowCreateModal(false)}>
                                <X className={`w-5 h-5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                            </button>
                        </div>

                        <div className="space-y-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Bill Number *
                                    </label>
                                    <Input
                                        value={formData.billNumber}
                                        onChange={(e) => setFormData({ ...formData, billNumber: e.target.value })}
                                        placeholder="INV-001"
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Total Amount *
                                    </label>
                                    <Input
                                        type="number"
                                        step="any"
                                        min="0.01"
                                        value={formData.totalAmount}
                                        onChange={(e) => setFormData({ ...formData, totalAmount: e.target.value })}
                                        placeholder="0.00"
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Bill Date *
                                    </label>
                                    <Input
                                        type="date"
                                        value={formData.billDate}
                                        onChange={(e) => setFormData({ ...formData, billDate: e.target.value })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Due Date
                                    </label>
                                    <Input
                                        type="date"
                                        value={formData.dueDate}
                                        onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                            </div>

                            <div>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Link to Purchase Order
                                </label>
                                <select
                                    value={formData.purchaseOrderId}
                                    onChange={(e) => {
                                        const poId = e.target.value;
                                        const selectedPo = purchaseOrders.find(po => po.id === poId);

                                        // Auto-populate amount and due date
                                        const updates: any = { purchaseOrderId: poId };
                                        if (selectedPo && (!formData.totalAmount || formData.totalAmount === '0')) {
                                            updates.totalAmount = selectedPo.totalAmount.toString();
                                        }

                                        // Set default due date to 30 days from bill date if not set
                                        if (!formData.dueDate && formData.billDate) {
                                            const d = new Date(formData.billDate);
                                            d.setDate(d.getDate() + 30);
                                            updates.dueDate = d.toISOString().split('T')[0];
                                        }

                                        setFormData(prev => ({ ...prev, ...updates }));
                                    }}
                                    className={cn(
                                        "w-full px-3 py-2 rounded-lg border text-sm",
                                        isDark
                                            ? 'bg-[#1a1d21] border-[#2d3136] text-white'
                                            : 'bg-white border-gray-200 text-gray-900'
                                    )}
                                >
                                    <option value="">None</option>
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
                                        isDark
                                            ? 'bg-[#1a1d21] border-[#2d3136] text-white placeholder:text-gray-600'
                                            : 'bg-white border-gray-200 text-gray-900 placeholder:text-gray-400'
                                    )}
                                />
                            </div>

                            <div>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Attachments
                                </label>
                                <input
                                    type="file"
                                    multiple
                                    accept=".pdf,.jpg,.jpeg,.png"
                                    onChange={(e) => {
                                        if (e.target.files) {
                                            setAttachments(Array.from(e.target.files));
                                        }
                                    }}
                                    className={cn(
                                        "w-full px-3 py-2 rounded-lg border text-sm",
                                        isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : ''
                                    )}
                                />
                                {attachments.length > 0 && (
                                    <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        {attachments.length} file(s) selected
                                    </p>
                                )}
                            </div>
                        </div>

                        <div className="flex gap-3 mt-6">
                            <Button
                                variant="outline"
                                onClick={() => setShowCreateModal(false)}
                                className="flex-1"
                            >
                                Cancel
                            </Button>
                            <Button
                                onClick={handleSubmitBill}
                                disabled={submitting}
                                className="flex-1 bg-emerald-600 hover:bg-emerald-700"
                            >
                                {submitting ? (
                                    <Loader2 className="w-4 h-4 animate-spin mr-2" />
                                ) : (
                                    <Upload className="w-4 h-4 mr-2" />
                                )}
                                Submit Bill
                            </Button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
