'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { paymentApi, vendorPaymentApi, vendorApi, purchaseOrderApi, invoiceApi } from '@/lib/api-client';
import { Loader2, CreditCard, CheckCircle, XCircle, Clock, Search, DollarSign, Users, Building2, Plus, FileText, Banknote, AlertCircle } from 'lucide-react';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';

const formatCurrency = (amount: number) => {
    return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
};

const formatDate = (date: string) => {
    return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
};

export default function PaymentsPage() {
    const { user, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();

    const [activeTab, setActiveTab] = useState('customer');
    const [loading, setLoading] = useState(true);

    // Customer payments state
    const [customerPayments, setCustomerPayments] = useState<any[]>([]);
    const [customerStats, setCustomerStats] = useState({ total: 0, pending: 0, completed: 0, failed: 0, totalAmount: 0, pendingAmount: 0 });

    // Vendor payments state
    const [vendorPayments, setVendorPayments] = useState<any[]>([]);
    const [vendorStats, setVendorStats] = useState({ total: 0, pending: 0, approved: 0, rejected: 0, totalAmount: 0, pendingAmount: 0 });

    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [selectedPayment, setSelectedPayment] = useState<any>(null);
    const [approveDialogOpen, setApproveDialogOpen] = useState(false);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [viewDialogOpen, setViewDialogOpen] = useState(false);
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [rejectReason, setRejectReason] = useState('');
    const [actionLoading, setActionLoading] = useState(false);

    // Make Payment modal state
    const [makePaymentOpen, setMakePaymentOpen] = useState(false);
    const [vendors, setVendors] = useState<any[]>([]);
    const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
    const [selectedPO, setSelectedPO] = useState<any>(null);
    const [paymentForm, setPaymentForm] = useState({
        vendorId: '',
        vendorName: '',
        amount: '',
        poAmount: 0,
        paidAmount: 0,
        method: 'Cash', // Default to Cash (manual), or BankTransfer/UPI for gateway
        referenceNumber: '',
        bankName: '',
        chequeNumber: '',
        chequeDate: '',
        paymentDate: new Date().toISOString().split('T')[0],
        purchaseOrderId: '',
        notes: ''
    });

    // Record Customer Payment modal state
    const [recordCustomerPaymentOpen, setRecordCustomerPaymentOpen] = useState(false);
    const [unpaidInvoices, setUnpaidInvoices] = useState<any[]>([]);
    const [salesOrders, setSalesOrders] = useState<any[]>([]);
    const [selectedInvoice, setSelectedInvoice] = useState<any>(null);
    const [selectedOrder, setSelectedOrder] = useState<any>(null);
    const [customerPaymentForm, setCustomerPaymentForm] = useState({
        invoiceId: '',
        salesOrderId: '',
        type: 'INVOICE_PAYMENT' as 'INVOICE_PAYMENT' | 'ADVANCE_DEPOSIT',
        amount: '',
        method: 'Cash',
        transactionId: '',
        notes: '',
        paidAt: new Date().toISOString().split('T')[0]
    });

    useEffect(() => {
        if (user) {
            fetchData();
        }
    }, [user]);

    const fetchData = async () => {
        setLoading(true);
        try {
            // Use Promise.allSettled so one failing API doesn't break others
            const [customerRes, customerStatsRes, vendorRes, vendorStatsRes, vendorsRes, posRes, invoicesRes, ordersRes] = await Promise.allSettled([
                paymentApi.getAll(),
                paymentApi.getStats(),
                vendorPaymentApi.getAll(),
                vendorPaymentApi.getStats(),
                vendorApi.getAll(),
                purchaseOrderApi.getPayable(),  // Only approved POs with outstanding balance
                invoiceApi.getAll({ status: 'Unpaid,PartiallyPaid' }),  // Unpaid invoices
                paymentApi.getPendingOrders() // New API method to fetch pending Sales Orders
            ]);

            // Extract data with fallbacks for failed requests
            setCustomerPayments(customerRes.status === 'fulfilled' ? (customerRes.value.data.payments || []) : []);
            setCustomerStats(customerStatsRes.status === 'fulfilled' ? (customerStatsRes.value.data.stats || { total: 0, pending: 0, completed: 0, failed: 0, totalAmount: 0, pendingAmount: 0 }) : { total: 0, pending: 0, completed: 0, failed: 0, totalAmount: 0, pendingAmount: 0 });
            setVendorPayments(vendorRes.status === 'fulfilled' ? (vendorRes.value.data.payments || []) : []);
            setVendorStats(vendorStatsRes.status === 'fulfilled' ? (vendorStatsRes.value.data.stats || { total: 0, pending: 0, approved: 0, rejected: 0, totalAmount: 0, pendingAmount: 0 }) : { total: 0, pending: 0, approved: 0, rejected: 0, totalAmount: 0, pendingAmount: 0 });
            setVendors(vendorsRes.status === 'fulfilled' ? (vendorsRes.value.data.vendors || []) : []);

            // Handle POs - this is critical for payments
            if (posRes.status === 'fulfilled') {
                const posData = posRes.value.data.purchaseOrders || posRes.value.data.data || [];
                setPurchaseOrders(posData);
            } else {
                setPurchaseOrders([]);
            }

            // Handle unpaid invoices for customer payment recording
            if (invoicesRes.status === 'fulfilled') {
                const invoicesData = invoicesRes.value.data.invoices || invoicesRes.value.data || [];
                setUnpaidInvoices(invoicesData.filter((inv: any) => ['Unpaid', 'PartiallyPaid', 'Overdue'].includes(inv.status)));
            } else {
                setUnpaidInvoices([]);
            }

            // Handle sales orders for advance recording
            if (ordersRes.status === 'fulfilled') {
                const ordersData = ordersRes.value.data.salesOrders || ordersRes.value.data || [];
                setSalesOrders(ordersData);
            } else {
                setSalesOrders([]);
            }
        } catch (error) {
            console.error('Failed to fetch payments:', error);
        } finally {
            setLoading(false);
        }
    };

    // Handle PO selection - auto-fill vendor and amount
    const handlePOSelect = (poId: string) => {
        const po = purchaseOrders.find(p => p.id === poId);
        if (po) {
            setSelectedPO(po);
            // Calculate paid amount from existing payments (Approved or Success)
            const paidAmount = po.vendorPayments?.filter((p: any) => ['Approved', 'Success'].includes(p.status)).reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
            const outstanding = po.totalAmount - paidAmount;
            setPaymentForm({
                ...paymentForm,
                purchaseOrderId: po.id,
                vendorId: po.vendorId,
                vendorName: po.vendor?.name || '',
                amount: outstanding.toString(),
                poAmount: po.totalAmount,
                paidAmount: paidAmount
            });
        }
    };

    // Make Payment handler (admin creates outbound payment)
    const handleMakePayment = async () => {
        if (!paymentForm.purchaseOrderId || !paymentForm.vendorId || !paymentForm.amount) {
            toast({ title: 'Error', description: 'Please select a Purchase Order and enter an amount', variant: 'destructive' });
            return;
        }
        const amount = parseFloat(paymentForm.amount);
        if (amount <= 0) {
            toast({ title: 'Error', description: 'Amount must be greater than zero', variant: 'destructive' });
            return;
        }
        const outstanding = paymentForm.poAmount - paymentForm.paidAmount;
        if (amount > outstanding) {
            toast({ title: 'Warning', description: `Payment amount exceeds outstanding balance of ${formatCurrency(outstanding)}. Proceeding anyway.`, variant: 'destructive' });
        }
        setActionLoading(true);
        try {
            const response = await vendorPaymentApi.create({
                vendorId: paymentForm.vendorId,
                amount: amount,
                method: paymentForm.method,
                referenceNumber: paymentForm.referenceNumber || undefined,
                bankName: paymentForm.bankName || undefined,
                chequeNumber: paymentForm.chequeNumber || undefined,
                chequeDate: paymentForm.chequeDate || undefined,
                paymentDate: paymentForm.paymentDate || undefined,
                purchaseOrderId: paymentForm.purchaseOrderId,
                notes: paymentForm.notes || undefined
            });

            const isManual = ['Cash', 'Cheque'].includes(paymentForm.method);

            if (isManual) {
                // Manual payment - just show success toast
                toast({
                    title: 'Payment Recorded',
                    description: `${paymentForm.method} payment of ${formatCurrency(amount)} recorded. Pending approval.`
                });
            } else {
                // Gateway payment - show payment link
                const paymentLink = response.data.paymentLink;
                if (paymentLink) {
                    // Copy to clipboard and show toast with link
                    try {
                        await navigator.clipboard.writeText(paymentLink);
                        toast({
                            title: '✅ Payment Link Created & Copied!',
                            description: `Share this link with vendor: ${paymentLink}`,
                            duration: 10000
                        });
                    } catch {
                        toast({
                            title: '✅ Payment Link Created!',
                            description: `Payment link: ${paymentLink}`,
                            duration: 10000
                        });
                    }
                    // Also open the link in a new tab for admin to see
                    window.open(paymentLink, '_blank');
                } else {
                    toast({
                        title: 'Payment Created',
                        description: `Gateway payment of ${formatCurrency(amount)} created.`
                    });
                }
            }

            setMakePaymentOpen(false);
            setSelectedPO(null);
            setPaymentForm({
                vendorId: '', vendorName: '', amount: '', poAmount: 0, paidAmount: 0,
                method: 'Cash', referenceNumber: '',
                bankName: '', chequeNumber: '', chequeDate: '',
                paymentDate: new Date().toISOString().split('T')[0],
                purchaseOrderId: '', notes: ''
            });
            fetchData();
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to create payment', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    // Handle invoice selection for customer payment
    const handleInvoiceSelect = (invoiceId: string) => {
        const invoice = unpaidInvoices.find(inv => inv.id === invoiceId);
        if (invoice) {
            setSelectedInvoice(invoice);
            setSelectedOrder(null);
            const outstanding = invoice.totalAmount - (invoice.paidAmount || 0);
            setCustomerPaymentForm({
                ...customerPaymentForm,
                invoiceId: invoice.id,
                salesOrderId: '',
                amount: outstanding.toString()
            });
        }
    };

    // Handle order selection for advance payment
    const handleOrderSelect = (orderId: string) => {
        const order = salesOrders.find(so => so.id === orderId);
        if (order) {
            setSelectedOrder(order);
            setSelectedInvoice(null);
            setCustomerPaymentForm({
                ...customerPaymentForm,
                salesOrderId: order.id,
                invoiceId: '',
                amount: '' // Let user enter the advance amount
            });
        }
    };

    // Record Customer Payment handler
    const handleRecordCustomerPayment = async () => {
        const isAdvance = customerPaymentForm.type === 'ADVANCE_DEPOSIT';
        const targetId = isAdvance ? customerPaymentForm.salesOrderId : customerPaymentForm.invoiceId;

        if (!targetId || !customerPaymentForm.amount) {
            toast({ title: 'Error', description: `Please select ${isAdvance ? 'a sales order' : 'an invoice'} and enter an amount`, variant: 'destructive' });
            return;
        }

        const amount = parseFloat(customerPaymentForm.amount);
        if (amount <= 0) {
            toast({ title: 'Error', description: 'Amount must be greater than zero', variant: 'destructive' });
            return;
        }

        setActionLoading(true);
        try {
            // Get customerId from selected entity
            const customerId = isAdvance ? selectedOrder?.customerId : selectedInvoice?.customerId;

            await paymentApi.recordManual({
                [isAdvance ? 'salesOrderId' : 'invoiceId']: targetId,
                customerId,
                type: customerPaymentForm.type,
                amount: amount,
                method: customerPaymentForm.method,
                transactionId: customerPaymentForm.transactionId || undefined,
                notes: customerPaymentForm.notes || undefined,
                paidAt: customerPaymentForm.paidAt || undefined
            });

            toast({
                title: isAdvance ? '💰 Advance Recorded' : '💵 Payment Recorded',
                description: `${customerPaymentForm.method} payment of ${formatCurrency(amount)} recorded successfully as ${isAdvance ? 'advance deposit' : 'invoice payment'}.`
            });

            setRecordCustomerPaymentOpen(false);
            setSelectedInvoice(null);
            setSelectedOrder(null);
            setCustomerPaymentForm({
                invoiceId: '',
                salesOrderId: '',
                type: 'INVOICE_PAYMENT',
                amount: '',
                method: 'Cash',
                transactionId: '',
                notes: '',
                paidAt: new Date().toISOString().split('T')[0]
            });
            fetchData();
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to record payment', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    // Customer payment actions
    const handleCustomerApprove = async () => {
        if (!selectedPayment) return;
        setActionLoading(true);
        try {
            await paymentApi.approve(selectedPayment.id);
            toast({ title: 'Payment Approved', description: `Payment of ${formatCurrency(selectedPayment.amount)} approved successfully.` });
            setApproveDialogOpen(false);
            setSelectedPayment(null);
            fetchData();
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to approve payment', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleCustomerReject = async () => {
        if (!selectedPayment) return;
        setActionLoading(true);
        try {
            await paymentApi.reject(selectedPayment.id, rejectReason);
            toast({ title: 'Payment Rejected', description: 'Payment has been rejected.' });
            setRejectDialogOpen(false);
            setSelectedPayment(null);
            setRejectReason('');
            fetchData();
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to reject payment', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    // Vendor payment actions
    const handleVendorApprove = async () => {
        if (!selectedPayment) return;
        setActionLoading(true);
        try {
            // Vendor payments are currently created as 'Success' directly by the backend.
            // Approval workflow is not implemented in vendorPaymentService/Controller yet.
            // await vendorPaymentApi.approve(selectedPayment.id);
            console.warn('Vendor payment approval not supported by backend implementation');

            toast({ title: 'Notice', description: `Vendor payments are auto-approved. Ref: ${selectedPayment.id}` });
            setApproveDialogOpen(false);
            setSelectedPayment(null);
            fetchData();
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to approve payment', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleVendorReject = async () => {
        if (!selectedPayment) return;
        setActionLoading(true);
        try {
            // await vendorPaymentApi.reject(selectedPayment.id, { reason: rejectReason });
            console.warn('Vendor payment rejection not supported by backend implementation');

            toast({ title: 'Notice', description: 'Vendor payment rejection not supported.' });
            setRejectDialogOpen(false);
            setSelectedPayment(null);
            setRejectReason('');
            fetchData();
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to reject payment', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleVendorCancel = async () => {
        if (!selectedPayment) return;
        setActionLoading(true);
        try {
            await vendorPaymentApi.cancel(selectedPayment.id, rejectReason || undefined);
            toast({ title: 'Payment Cancelled', description: 'Gateway payment has been cancelled.' });
            setDeleteDialogOpen(false);
            setSelectedPayment(null);
            setRejectReason('');
            fetchData();
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to cancel payment', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const filteredCustomerPayments = customerPayments.filter(p => {
        const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
        const matchesSearch = !search ||
            p.customer?.name?.toLowerCase().includes(search.toLowerCase()) ||
            p.invoice?.invoiceNumber?.toLowerCase().includes(search.toLowerCase());
        return matchesStatus && matchesSearch;
    });

    const filteredVendorPayments = vendorPayments.filter(p => {
        const matchesStatus = statusFilter === 'all' || p.status === statusFilter;
        const matchesSearch = !search ||
            p.vendor?.name?.toLowerCase().includes(search.toLowerCase()) ||
            p.vendorName?.toLowerCase().includes(search.toLowerCase()) ||
            p.purchaseOrder?.poNumber?.toLowerCase().includes(search.toLowerCase());
        return matchesStatus && matchesSearch;
    });

    const getStatusBadge = (status: string, isVendor = false) => {
        const styles: Record<string, string> = {
            // Payment Statuses
            Pending: 'border-amber-500 text-amber-500 bg-amber-500/10',
            Initiated: 'border-blue-500 text-blue-500 bg-blue-500/10',
            Processing: 'border-purple-500 text-purple-500 bg-purple-500/10',
            Completed: 'border-green-500 text-green-500 bg-green-500/10',
            Success: 'border-green-500 text-green-500 bg-green-500/10',
            Approved: 'border-green-500 text-green-500 bg-green-500/10',
            Captured: 'border-green-500 text-green-500 bg-green-500/10',
            Failed: 'border-red-500 text-red-500 bg-red-500/10',
            Rejected: 'border-red-500 text-red-500 bg-red-500/10',
            Cancelled: 'border-gray-500 text-gray-500 bg-gray-500/10',

            // PO P2P Statuses
            Draft: 'border-gray-500 text-gray-500 bg-gray-500/10',
            Sent: 'border-blue-500 text-blue-500 bg-blue-500/10',
            Acknowledged: 'border-indigo-500 text-indigo-500 bg-indigo-500/10',
            PartialReceived: 'border-purple-500 text-purple-500 bg-purple-500/10',
            Received: 'border-green-500 text-green-500 bg-green-500/10',
            Billed: 'border-teal-500 text-teal-500 bg-teal-500/10',
            PartialPaid: 'border-lime-600 text-lime-600 bg-lime-600/10',
            Closed: 'border-emerald-600 text-emerald-600 bg-emerald-600/10',
            Disputed: 'border-rose-600 text-rose-600 bg-rose-600/10'
        };
        return <Badge variant="outline" className={styles[status] || ''}>{status}</Badge>;
    };

    const getVendorPaymentMethod = (method: string) => {
        const methods: Record<string, string> = {
            BankTransfer: 'Bank Transfer',
            UPI: 'UPI',
            Cheque: 'Cheque',
            Cash: 'Cash',
            CreditCard: 'Credit Card',
            DebitCard: 'Debit Card',
            DD: 'Demand Draft',
            Other: 'Other'
        };
        return methods[method] || method;
    };

    if (authLoading || loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Payments</h1>
                    <div className="flex items-center gap-3">
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6 space-y-6">
                    {/* Tabs */}
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                        <TabsList className={cn("grid w-full max-w-md grid-cols-2", isDark ? 'bg-[#232629]' : '')}>
                            <TabsTrigger value="customer" className="flex items-center gap-2">
                                <Users className="w-4 h-4" />
                                Customer Payments
                                {customerStats.pending > 0 && (
                                    <Badge variant="secondary" className="ml-1 bg-amber-500 text-white text-xs px-1.5 py-0">
                                        {customerStats.pending}
                                    </Badge>
                                )}
                            </TabsTrigger>
                            <TabsTrigger value="vendor" className="flex items-center gap-2">
                                <Building2 className="w-4 h-4" />
                                Vendor Payments
                                {vendorStats.pending > 0 && (
                                    <Badge variant="secondary" className="ml-1 bg-amber-500 text-white text-xs px-1.5 py-0">
                                        {vendorStats.pending}
                                    </Badge>
                                )}
                            </TabsTrigger>
                        </TabsList>

                        {/* Customer Payments Tab */}
                        <TabsContent value="customer" className="space-y-6 mt-6">
                            {/* Header */}
                            <div className="flex items-center justify-between">
                                <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Customer Payments</h2>
                            </div>

                            {/* Stats Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                {[
                                    { label: 'Total', value: customerStats.total, icon: CreditCard, color: 'blue', subtext: formatCurrency(customerStats.totalAmount) },
                                    { label: 'Pending', value: customerStats.pending, icon: Clock, color: 'amber', subtext: formatCurrency(customerStats.pendingAmount) },
                                    { label: 'Completed', value: customerStats.completed, icon: CheckCircle, color: 'green' },
                                    { label: 'Failed', value: customerStats.failed, icon: XCircle, color: 'red' },
                                ].map((stat) => (
                                    <div key={stat.label} className={cn(
                                        "rounded-xl border p-5",
                                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                                    )}>
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-${stat.color}-500/10`}>
                                                <stat.icon className={`w-5 h-5 text-${stat.color}-500`} />
                                            </div>
                                            <div>
                                                <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{stat.label}</p>
                                                <p className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                                                {stat.subtext && <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stat.subtext}</p>}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Filters */}
                            <div className={cn(
                                "rounded-xl border p-4 flex flex-wrap gap-4 items-center",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                            )}>
                                <div className="relative flex-1 min-w-[200px]">
                                    <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                    <Input
                                        placeholder="Search by customer or invoice..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        className={cn("pl-10", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}
                                    />
                                </div>
                                <Select value={statusFilter} onValueChange={setStatusFilter}>
                                    <SelectTrigger className={cn("w-[150px]", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}>
                                        <SelectValue placeholder="Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Status</SelectItem>
                                        <SelectItem value="Pending">Pending</SelectItem>
                                        <SelectItem value="Success">Completed</SelectItem>
                                        <SelectItem value="Failed">Failed</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Customer Payments Table */}
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                            )}>
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Customer</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Amount</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredCustomerPayments.length > 0 ? filteredCustomerPayments.map((payment) => (
                                            <TableRow key={payment.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>
                                                    {payment.invoice?.invoiceNumber || '-'}
                                                </TableCell>
                                                <TableCell className={isDark ? 'text-gray-300' : ''}>
                                                    {payment.customer?.name || '-'}
                                                </TableCell>
                                                <TableCell className={`font-semibold ${isDark ? 'text-white' : ''}`}>
                                                    {formatCurrency(payment.amount)}
                                                </TableCell>
                                                <TableCell>{getStatusBadge(payment.status)}</TableCell>
                                                <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                    {formatDate(payment.initiatedAt)}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {/* Approve/Reject for pending customer-submitted payments */}
                                                    {payment.status === 'Pending' && (
                                                        <div className="flex items-center justify-end gap-2">
                                                            <Button
                                                                size="sm"
                                                                className="bg-green-600 hover:bg-green-700 h-7 px-2"
                                                                onClick={async () => {
                                                                    setActionLoading(true);
                                                                    try {
                                                                        await paymentApi.approve(payment.id);
                                                                        toast({ title: '✅ Payment Verified', description: 'Payment has been approved and invoice updated' });
                                                                        fetchData();
                                                                    } catch (err: any) {
                                                                        toast({ title: 'Error', description: err.response?.data?.message || 'Failed to approve', variant: 'destructive' });
                                                                    } finally {
                                                                        setActionLoading(false);
                                                                    }
                                                                }}
                                                                disabled={actionLoading}
                                                            >
                                                                <CheckCircle className="w-3 h-3 mr-1" />
                                                                Verify
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="outline"
                                                                className={cn("h-7 px-2", isDark ? 'border-red-500 text-red-400 hover:bg-red-500/20' : 'border-red-500 text-red-600 hover:bg-red-50')}
                                                                onClick={async () => {
                                                                    setActionLoading(true);
                                                                    try {
                                                                        await paymentApi.reject(payment.id, 'Payment not verified');
                                                                        toast({ title: 'Payment Rejected', description: 'Payment has been marked as failed' });
                                                                        fetchData();
                                                                    } catch (err: any) {
                                                                        toast({ title: 'Error', description: err.response?.data?.message || 'Failed to reject', variant: 'destructive' });
                                                                    } finally {
                                                                        setActionLoading(false);
                                                                    }
                                                                }}
                                                                disabled={actionLoading}
                                                            >
                                                                <XCircle className="w-3 h-3 mr-1" />
                                                                Reject
                                                            </Button>
                                                        </div>
                                                    )}
                                                    {(payment.status === 'Completed' || payment.status === 'Success') && (
                                                        <span className="text-sm text-green-500">Confirmed</span>
                                                    )}
                                                    {payment.status === 'Failed' && (
                                                        <span className="text-sm text-red-500">Rejected</span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        )) : (
                                            <TableRow>
                                                <TableCell colSpan={6} className="text-center py-12">
                                                    <DollarSign className={`w-12 h-12 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                                    <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No customer payments found</p>
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </TabsContent>

                        {/* Vendor Payments Tab */}
                        <TabsContent value="vendor" className="space-y-6 mt-6">
                            {/* Header with Make Payment button */}
                            <div className="flex items-center justify-between">
                                <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Vendor Payments</h2>
                                <div className="flex items-center gap-2">
                                    <a href="/payments/settings">
                                        <Button variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>
                                            Settings
                                        </Button>
                                    </a>
                                    <Button onClick={() => setMakePaymentOpen(true)} className="bg-green-600 hover:bg-green-700">
                                        <Plus className="w-4 h-4 mr-2" />
                                        Make Payment
                                    </Button>
                                </div>
                            </div>

                            {/* Stats Cards */}
                            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                                {[
                                    { label: 'Total', value: vendorStats.total, icon: CreditCard, color: 'blue', subtext: formatCurrency(vendorStats.totalAmount) },
                                    { label: 'Pending', value: vendorStats.pending, icon: Clock, color: 'amber', subtext: formatCurrency(vendorStats.pendingAmount) },
                                    { label: 'Approved', value: vendorStats.approved, icon: CheckCircle, color: 'green' },
                                    { label: 'Rejected', value: vendorStats.rejected, icon: XCircle, color: 'red' },
                                ].map((stat) => (
                                    <div key={stat.label} className={cn(
                                        "rounded-xl border p-5",
                                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                                    )}>
                                        <div className="flex items-center gap-3">
                                            <div className={`w-10 h-10 rounded-lg flex items-center justify-center bg-${stat.color}-500/10`}>
                                                <stat.icon className={`w-5 h-5 text-${stat.color}-500`} />
                                            </div>
                                            <div>
                                                <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{stat.label}</p>
                                                <p className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                                                {stat.subtext && <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stat.subtext}</p>}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Filters */}
                            <div className={cn(
                                "rounded-xl border p-4 flex flex-wrap gap-4 items-center",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                            )}>
                                <div className="relative flex-1 min-w-[200px]">
                                    <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                    <Input
                                        placeholder="Search by vendor or PO number..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        className={cn("pl-10", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}
                                    />
                                </div>
                                <Select value={statusFilter} onValueChange={setStatusFilter}>
                                    <SelectTrigger className={cn("w-[150px]", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : '')}>
                                        <SelectValue placeholder="Status" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="all">All Status</SelectItem>
                                        <SelectItem value="Pending">Pending</SelectItem>
                                        <SelectItem value="Approved">Approved</SelectItem>
                                        <SelectItem value="Rejected">Rejected</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            {/* Vendor Payments Table */}
                            <div className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                            )}>
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Vendor</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>PO Number</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Amount</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Method</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {filteredVendorPayments.length > 0 ? filteredVendorPayments.map((payment) => (
                                            <TableRow key={payment.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>
                                                    {payment.vendor?.name || payment.vendorName || '-'}
                                                </TableCell>
                                                <TableCell className={isDark ? 'text-gray-300' : ''}>
                                                    {payment.purchaseOrder?.poNumber || '-'}
                                                </TableCell>
                                                <TableCell className={`font-semibold ${isDark ? 'text-white' : ''}`}>
                                                    {formatCurrency(payment.amount)}
                                                </TableCell>
                                                <TableCell className={isDark ? 'text-gray-300' : ''}>
                                                    {getVendorPaymentMethod(payment.method)}
                                                </TableCell>
                                                <TableCell>{getStatusBadge(payment.status, true)}</TableCell>
                                                <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                    {formatDate(payment.paymentDate || payment.initiatedAt)}
                                                </TableCell>
                                                <TableCell className="text-right">
                                                    {payment.status === 'Pending' && (() => {
                                                        const isManual = ['Cash', 'Cheque'].includes(payment.method);
                                                        const paymentLink = payment.metadata?.paymentLink;

                                                        if (isManual) {
                                                            // Manual payment - Approval removed as per requirement
                                                            return (
                                                                <div className="flex gap-2 justify-end">
                                                                    <span className="text-sm text-yellow-500 flex items-center gap-1">
                                                                        <Clock className="w-3 h-3" /> Pending
                                                                    </span>
                                                                    <Button
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        className="h-7 px-2"
                                                                        onClick={() => { setSelectedPayment({ ...payment, type: 'vendor' }); setViewDialogOpen(true); }}
                                                                    >
                                                                        View
                                                                    </Button>
                                                                </div>
                                                            );
                                                        } else {
                                                            // Gateway payment - show waiting status, copy link, and cancel
                                                            return (
                                                                <div className="flex items-center justify-end gap-2">
                                                                    <span className="text-sm text-amber-500 flex items-center gap-1">
                                                                        <Clock className="w-3 h-3" /> Awaiting
                                                                    </span>
                                                                    {paymentLink && (
                                                                        <Button
                                                                            size="sm"
                                                                            variant="ghost"
                                                                            className="h-7 px-2 text-blue-500"
                                                                            onClick={async () => {
                                                                                try {
                                                                                    await navigator.clipboard.writeText(paymentLink);
                                                                                    toast({ title: 'Link Copied!', description: 'Payment link copied to clipboard' });
                                                                                } catch {
                                                                                    window.open(paymentLink, '_blank');
                                                                                }
                                                                            }}
                                                                        >
                                                                            📋 Copy
                                                                        </Button>
                                                                    )}
                                                                    <Button
                                                                        size="sm"
                                                                        variant="ghost"
                                                                        className="h-7 px-2 text-red-500 hover:text-red-700"
                                                                        onClick={() => { setSelectedPayment({ ...payment, type: 'vendor' }); setDeleteDialogOpen(true); }}
                                                                    >
                                                                        ✕ Cancel
                                                                    </Button>
                                                                </div>
                                                            );
                                                        }
                                                    })()}
                                                    {payment.status === 'Approved' && (
                                                        <span className={`text-sm ${isDark ? 'text-green-500' : 'text-green-600'}`}>Approved</span>
                                                    )}
                                                    {payment.status === 'Processing' && (
                                                        <div className="flex items-center justify-end gap-2">
                                                            <span className="text-sm text-blue-500 flex items-center gap-1">
                                                                <Loader2 className="w-3 h-3 animate-spin" /> Processing
                                                            </span>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-7 px-2"
                                                                onClick={() => { setSelectedPayment({ ...payment, type: 'vendor' }); setViewDialogOpen(true); }}
                                                            >
                                                                View
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-7 px-2 text-red-500 hover:text-red-700"
                                                                onClick={() => { setSelectedPayment({ ...payment, type: 'vendor' }); setDeleteDialogOpen(true); }}
                                                            >
                                                                Cancel
                                                            </Button>
                                                        </div>
                                                    )}
                                                    {payment.status === 'Success' && (
                                                        <div className="flex items-center justify-end gap-2">
                                                            <span className="text-sm text-green-500">Success</span>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-7 px-2"
                                                                onClick={() => { setSelectedPayment({ ...payment, type: 'vendor' }); setViewDialogOpen(true); }}
                                                            >
                                                                View
                                                            </Button>
                                                        </div>
                                                    )}
                                                    {payment.status === 'Failed' && (
                                                        <div className="flex items-center justify-end gap-2">
                                                            <span className="text-sm text-red-500" title={payment.failureReason || 'Payment failed'}>Failed</span>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-7 px-2"
                                                                onClick={() => { setSelectedPayment({ ...payment, type: 'vendor' }); setViewDialogOpen(true); }}
                                                            >
                                                                View
                                                            </Button>
                                                        </div>
                                                    )}
                                                    {payment.status === 'Rejected' && (
                                                        <span className="text-sm text-red-500">Rejected</span>
                                                    )}
                                                    {payment.status === 'Cancelled' && (
                                                        <span className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Cancelled</span>
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        )) : (
                                            <TableRow>
                                                <TableCell colSpan={7} className="text-center py-12">
                                                    <Building2 className={`w-12 h-12 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                                    <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No vendor payments found</p>
                                                </TableCell>
                                            </TableRow>
                                        )}
                                    </TableBody>
                                </Table>
                            </div>
                        </TabsContent>
                    </Tabs>
                </main>
            </div>

            {/* Approve Dialog */}
            <Dialog open={approveDialogOpen} onOpenChange={setApproveDialogOpen}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>
                            Approve {selectedPayment?.type === 'vendor' ? 'Vendor' : 'Customer'} Payment
                        </DialogTitle>
                    </DialogHeader>
                    <div className="py-4">
                        <p className={isDark ? 'text-gray-300' : ''}>
                            Confirm payment of <strong>{selectedPayment && formatCurrency(selectedPayment.amount)}</strong>
                            {selectedPayment?.type === 'vendor' ? (
                                <> from vendor <strong>{selectedPayment?.vendor?.name || selectedPayment?.vendorName}</strong></>
                            ) : (
                                <> for invoice <strong>{selectedPayment?.invoice?.invoiceNumber}</strong></>
                            )}?
                        </p>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setApproveDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button
                            onClick={selectedPayment?.type === 'vendor' ? handleVendorApprove : handleCustomerApprove}
                            disabled={actionLoading}
                            className="bg-green-600 hover:bg-green-700"
                        >
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Approve
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Reject Dialog */}
            <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>
                            Reject {selectedPayment?.type === 'vendor' ? 'Vendor' : 'Customer'} Payment
                        </DialogTitle>
                    </DialogHeader>
                    <div className="py-4 space-y-4">
                        <p className={isDark ? 'text-gray-300' : ''}>
                            Reject payment of <strong>{selectedPayment && formatCurrency(selectedPayment.amount)}</strong>?
                        </p>
                        <Input
                            placeholder="Reason for rejection (optional)"
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                        />
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRejectDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button
                            onClick={selectedPayment?.type === 'vendor' ? handleVendorReject : handleCustomerReject}
                            disabled={actionLoading}
                            variant="destructive"
                        >
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Reject
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Make Payment Dialog */}
            <Dialog open={makePaymentOpen} onOpenChange={(open) => { setMakePaymentOpen(open); if (!open) { setSelectedPO(null); setPaymentForm({ vendorId: '', vendorName: '', amount: '', poAmount: 0, paidAmount: 0, method: 'Cash', referenceNumber: '', bankName: '', chequeNumber: '', chequeDate: '', paymentDate: new Date().toISOString().split('T')[0], purchaseOrderId: '', notes: '' }); } }}>
                <DialogContent className={cn("max-w-lg max-h-[90vh] overflow-y-auto", isDark ? 'bg-[#232629] border-[#2d3136]' : '')}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>
                            <div className="flex items-center gap-2">
                                <FileText className="w-5 h-5 text-green-500" />
                                Pay for Purchase Order OR Bill
                            </div>
                        </DialogTitle>
                    </DialogHeader>
                    <div className="py-4 space-y-4">
                        {/* Purchase Order Selection */}
                        <div>
                            <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                Select Purchase Order OR Bill *
                            </label>
                            <Select value={paymentForm.purchaseOrderId} onValueChange={handlePOSelect}>
                                <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                    <SelectValue placeholder="Select a purchase order to pay" />
                                </SelectTrigger>
                                <SelectContent>
                                    {(() => {
                                        // Filter POs: Only show vendor-ACCEPTED POs with outstanding balance
                                        // Workflow: Company creates PO → Sends to vendor → Vendor accepts (Acknowledged) → Payment eligible
                                        const payablePOs = purchaseOrders.filter((po: any) => {
                                            // Only show POs where vendor has accepted (Acknowledged status)
                                            const validStatus = ['Acknowledged', 'PartialReceived', 'Received', 'ReadyForBilling', 'Billed', 'PartialPaid'].includes(po.status);
                                            if (!validStatus) return false;

                                            // Calculate outstanding balance
                                            const paidAmount = po.vendorPayments
                                                ?.filter((p: any) => ['Approved', 'Success'].includes(p.status))
                                                .reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
                                            const outstanding = po.totalAmount - paidAmount;

                                            // Only show if there's outstanding balance
                                            return outstanding > 0;
                                        });

                                        if (payablePOs.length === 0) {
                                            return <div className="p-3 text-center text-sm text-gray-500">No POs ready for payment. Vendor must accept the PO first.</div>;
                                        }

                                        return payablePOs.map((po: any) => {
                                            const paidAmount = po.vendorPayments
                                                ?.filter((p: any) => ['Approved', 'Success'].includes(p.status))
                                                .reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
                                            const outstanding = po.totalAmount - paidAmount;
                                            const paymentProgress = (paidAmount / po.totalAmount) * 100;

                                            return (
                                                <SelectItem key={po.id} value={po.id} className={isDark ? 'focus:bg-[#2d3136]' : ''}>
                                                    <div className="flex flex-col gap-1 py-1">
                                                        <div className="flex items-center justify-between gap-4">
                                                            <span className="font-medium">{po.poNumber} - {po.vendor?.name || 'Unknown Vendor'}</span>
                                                            <Badge variant="outline" className={getStatusBadge(po.status).props.className}>{po.status}</Badge>
                                                        </div>
                                                        <div className="flex items-center justify-between text-xs text-muted-foreground w-full gap-8">
                                                            <span>Amount: {formatCurrency(po.totalAmount)}</span>
                                                            <span>Outstanding: {formatCurrency(outstanding)}</span>
                                                        </div>
                                                        {/* Payment Progress Bar */}
                                                        {(paidAmount > 0 || paymentProgress > 0) && (
                                                            <div className="w-full h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full mt-1 overflow-hidden">
                                                                <div
                                                                    className={`h-full rounded-full ${po.status === 'Closed' ? 'bg-green-500' : 'bg-blue-500'}`}
                                                                    style={{ width: `${Math.min(paymentProgress, 100)}%` }}
                                                                />
                                                            </div>
                                                        )}
                                                    </div>
                                                </SelectItem>
                                            );
                                        });
                                    })()}
                                </SelectContent>
                            </Select>
                        </div>

                        {/* PO Info Card - Shows when PO is selected */}
                        {selectedPO && (
                            <div className={cn("rounded-lg border p-4 space-y-3", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-gray-50 border-gray-200')}>
                                <div className="flex items-center justify-between">
                                    <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Vendor</span>
                                    <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{paymentForm.vendorName}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>PO Amount</span>
                                    <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(paymentForm.poAmount)}</span>
                                </div>
                                <div className="flex items-center justify-between">
                                    <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Already Paid</span>
                                    <span className="font-medium text-green-500">{formatCurrency(paymentForm.paidAmount)}</span>
                                </div>
                                <div className={cn("flex items-center justify-between pt-2 border-t", isDark ? 'border-[#2d3136]' : 'border-gray-200')}>
                                    <span className={`text-sm font-medium ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Outstanding</span>
                                    <span className="font-bold text-amber-500">{formatCurrency(paymentForm.poAmount - paymentForm.paidAmount)}</span>
                                </div>
                            </div>
                        )}

                        {/* Payment Mode Info */}
                        <div className={cn("flex items-start gap-2 p-3 rounded-lg border", isDark ? 'bg-blue-500/10 border-blue-500/30' : 'bg-blue-50 border-blue-200')}>
                            <Banknote className="w-5 h-5 text-blue-500 mt-0.5 flex-shrink-0" />
                            <div>
                                <p className={`text-sm font-medium ${isDark ? 'text-blue-400' : 'text-blue-700'}`}>Payment Modes</p>
                                <p className={`text-xs ${isDark ? 'text-blue-400/70' : 'text-blue-600'}`}>
                                    <strong>Cash/Cheque:</strong> Manual payment - requires admin approval.<br />
                                    <strong>Bank Transfer/UPI:</strong> Currently Disabled (Coming Soon).
                                </p>
                            </div>
                        </div>

                        {/* Amount and Date */}
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Amount *
                                </label>
                                <Input
                                    type="number"
                                    step="any"
                                    placeholder="0.00"
                                    value={paymentForm.amount}
                                    onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                />
                            </div>
                            <div>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                    Payment Date
                                </label>
                                <Input
                                    type="date"
                                    value={paymentForm.paymentDate}
                                    onChange={(e) => setPaymentForm({ ...paymentForm, paymentDate: e.target.value })}
                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                />
                            </div>
                        </div>

                        {/* Payment Method */}
                        <div>
                            <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                Payment Method
                            </label>
                            <Select value={paymentForm.method} onValueChange={(v) => setPaymentForm({ ...paymentForm, method: v })}>
                                <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="Cash">💵 Cash (Manual - Needs Approval)</SelectItem>
                                    <SelectItem value="Cheque">📝 Cheque (Manual - Needs Approval)</SelectItem>
                                    <SelectItem value="BankTransfer" disabled>🏦 Bank Transfer (Razorpay Gateway)</SelectItem>
                                    <SelectItem value="UPI" disabled>📱 UPI (Razorpay Gateway)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Reference and Bank */}

                        {/* Validation Warning */}
                        {paymentForm.vendorId && (() => {
                            const vendor = vendors.find(v => v.id === paymentForm.vendorId);
                            if (!vendor) return null;
                            const isGatewayPayment = ['BankTransfer', 'UPI'].includes(paymentForm.method);
                            if (!isGatewayPayment) return null; // No warning for manual payments

                            const isBankMissing = paymentForm.method === 'BankTransfer' && (!vendor.accountNumber || !vendor.ifscCode);
                            const isUpiMissing = paymentForm.method === 'UPI' && !vendor.upiId;

                            if (isBankMissing || isUpiMissing) {
                                return (
                                    <div className={cn("rounded-lg border p-3 flex items-start gap-3", isDark ? "bg-amber-500/10 border-amber-500/20" : "bg-amber-50 border-amber-200")}>
                                        <AlertCircle className="w-5 h-5 text-amber-500 mt-0.5 flex-shrink-0" />
                                        <div>
                                            <p className={cn("text-sm font-medium", isDark ? "text-amber-400" : "text-amber-800")}>
                                                Missing Vendor Details
                                            </p>
                                            <p className={cn("text-xs mt-1", isDark ? "text-amber-400/80" : "text-amber-600")}>
                                                {isBankMissing
                                                    ? "Bank Account or IFSC missing. "
                                                    : "UPI ID missing. "}
                                                Gateway payment link will still be created, vendor can enter details.
                                            </p>
                                        </div>
                                    </div>
                                );
                            }
                            return null;
                        })()}

                        {/* Manual Payment Details */}
                        {['Cash', 'Cheque'].includes(paymentForm.method) && (
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Reference Number
                                    </label>
                                    <Input
                                        placeholder="UTR / Receipt ID"
                                        value={paymentForm.referenceNumber}
                                        onChange={(e) => setPaymentForm({ ...paymentForm, referenceNumber: e.target.value })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                                {paymentForm.method === 'Cheque' && (
                                    <div>
                                        <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                            Bank Name
                                        </label>
                                        <Input
                                            placeholder="Issuing Bank Name"
                                            value={paymentForm.bankName}
                                            onChange={(e) => setPaymentForm({ ...paymentForm, bankName: e.target.value })}
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                        />
                                    </div>
                                )}
                            </div>
                        )}

                        {/* Cheque fields */}
                        {paymentForm.method === 'Cheque' && (
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Cheque Number
                                    </label>
                                    <Input
                                        placeholder="Cheque #"
                                        value={paymentForm.chequeNumber}
                                        onChange={(e) => setPaymentForm({ ...paymentForm, chequeNumber: e.target.value })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                                <div>
                                    <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                        Cheque Date
                                    </label>
                                    <Input
                                        type="date"
                                        value={paymentForm.chequeDate}
                                        onChange={(e) => setPaymentForm({ ...paymentForm, chequeDate: e.target.value })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                            </div>
                        )}

                        {/* Notes */}
                        <div>
                            <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                Notes
                            </label>
                            <Input
                                placeholder="Payment notes..."
                                value={paymentForm.notes}
                                onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                                className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setMakePaymentOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button
                            onClick={handleMakePayment}
                            disabled={actionLoading || !paymentForm.purchaseOrderId || !paymentForm.amount}
                            className="bg-green-600 hover:bg-green-700"
                        >
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            <Banknote className="w-4 h-4 mr-2" />
                            {['Cash', 'Cheque'].includes(paymentForm.method) ? 'Record Payment' : 'Create Payment Link'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* View Payment Details Dialog */}
            <Dialog open={viewDialogOpen} onOpenChange={setViewDialogOpen}>
                <DialogContent className={cn("max-w-lg", isDark ? 'bg-[#232629] border-[#2d3136]' : '')}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Payment Details</DialogTitle>
                    </DialogHeader>
                    {selectedPayment && (
                        <div className="py-4 space-y-3">
                            <div className="grid grid-cols-2 gap-4">
                                <div>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Vendor</p>
                                    <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        {selectedPayment.vendor?.name || selectedPayment.vendorName || '-'}
                                    </p>
                                </div>
                                <div>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Amount</p>
                                    <p className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        {formatCurrency(selectedPayment.amount)}
                                    </p>
                                </div>
                                <div>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Status</p>
                                    {getStatusBadge(selectedPayment.status, true)}
                                </div>
                                <div>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Method</p>
                                    <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                        {getVendorPaymentMethod(selectedPayment.method)}
                                    </p>
                                </div>
                                <div>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>PO Number</p>
                                    <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                        {selectedPayment.purchaseOrder?.poNumber || '-'}
                                    </p>
                                </div>
                                <div>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Date</p>
                                    <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                        {formatDate(selectedPayment.paymentDate || selectedPayment.createdAt)}
                                    </p>
                                </div>
                            </div>
                            {selectedPayment.metadata?.razorpayPayoutId && (
                                <div className={cn("p-3 rounded-lg", isDark ? 'bg-[#1a1d21]' : 'bg-gray-50')}>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>RazorpayX Payout ID</p>
                                    <p className={`font-mono text-sm ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
                                        {selectedPayment.metadata.razorpayPayoutId}
                                    </p>
                                </div>
                            )}
                            {selectedPayment.failureReason && (
                                <div className={cn("p-3 rounded-lg border", isDark ? 'bg-red-500/10 border-red-500/30' : 'bg-red-50 border-red-200')}>
                                    <p className="text-xs text-red-500">Failure Reason</p>
                                    <p className="text-sm text-red-600">{selectedPayment.failureReason}</p>
                                </div>
                            )}
                            {selectedPayment.notes && (
                                <div>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Notes</p>
                                    <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>{selectedPayment.notes}</p>
                                </div>
                            )}
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setViewDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>
                            Close
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Cancel/Delete Payment Dialog */}
            <Dialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Cancel Payment?</DialogTitle>
                    </DialogHeader>
                    <div className="py-4">
                        <p className={isDark ? 'text-gray-300' : ''}>
                            Are you sure you want to cancel this payment of <strong>{selectedPayment && formatCurrency(selectedPayment.amount)}</strong>?
                        </p>
                        <p className={`text-sm mt-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                            Note: Processing payments may not be cancellable if already sent to RazorpayX.
                        </p>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setDeleteDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>
                            Keep Payment
                        </Button>
                        <Button
                            variant="destructive"
                            disabled={actionLoading}
                            onClick={handleVendorCancel}
                        >
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Cancel Payment
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Record Customer Payment Modal */}
            <Dialog open={recordCustomerPaymentOpen} onOpenChange={setRecordCustomerPaymentOpen}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136] max-w-lg' : 'max-w-lg'}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>
                            <div className="flex items-center gap-2">
                                <Banknote className="w-5 h-5 text-green-500" />
                                Record Customer Payment
                            </div>
                        </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className="space-y-2">
                            <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Payment Type</label>
                            <div className="flex bg-muted/50 p-1 rounded-md">
                                <button
                                    className={cn("flex-1 text-xs py-1.5 rounded transition-all",
                                        customerPaymentForm.type === 'INVOICE_PAYMENT' ? (isDark ? 'bg-[#1a1d21] text-white shadow' : 'bg-white text-gray-900 shadow') : 'text-gray-500 hover:text-gray-700')}
                                    onClick={() => setCustomerPaymentForm({ ...customerPaymentForm, type: 'INVOICE_PAYMENT', invoiceId: '', salesOrderId: '' })}
                                >
                                    Against Invoice
                                </button>
                                <button
                                    className={cn("flex-1 text-xs py-1.5 rounded transition-all",
                                        customerPaymentForm.type === 'ADVANCE_DEPOSIT' ? (isDark ? 'bg-[#1a1d21] text-white shadow' : 'bg-white text-gray-900 shadow') : 'text-gray-500 hover:text-gray-700')}
                                    onClick={() => setCustomerPaymentForm({ ...customerPaymentForm, type: 'ADVANCE_DEPOSIT', invoiceId: '', salesOrderId: '' })}
                                >
                                    Against Order (Advance)
                                </button>
                            </div>
                        </div>

                        {customerPaymentForm.type === 'INVOICE_PAYMENT' ? (
                            <div className="space-y-2">
                                <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Select Invoice *</label>
                                <Select value={customerPaymentForm.invoiceId} onValueChange={handleInvoiceSelect}>
                                    <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                        <SelectValue placeholder="Choose an invoice..." />
                                    </SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                        {unpaidInvoices.length === 0 ? (
                                            <div className="p-3 text-center text-sm text-gray-500">No unpaid invoices found</div>
                                        ) : (
                                            unpaidInvoices.map((inv: any) => (
                                                <SelectItem key={inv.id} value={inv.id}>
                                                    <div className="flex items-center justify-between gap-4 w-full">
                                                        <span className="font-medium">{inv.invoiceNumber}</span>
                                                        <span className="text-xs text-muted-foreground">
                                                            {inv.customer?.name} • {formatCurrency(inv.totalAmount - (inv.paidAmount || 0))} due
                                                        </span>
                                                    </div>
                                                </SelectItem>
                                            ))
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>
                        ) : (
                            <div className="space-y-2">
                                <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Select Sales Order *</label>
                                <Select value={customerPaymentForm.salesOrderId} onValueChange={handleOrderSelect}>
                                    <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                        <SelectValue placeholder="Choose a sales order..." />
                                    </SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                        {salesOrders.length === 0 ? (
                                            <div className="p-3 text-center text-sm text-gray-500">No pending orders found</div>
                                        ) : (
                                            salesOrders.map((order: any) => (
                                                <SelectItem key={order.id} value={order.id}>
                                                    <div className="flex items-center justify-between gap-4 w-full">
                                                        <span className="font-medium">{order.orderNumber}</span>
                                                        <span className="text-xs text-muted-foreground">
                                                            {order.customer?.name} • {formatCurrency(order.totalAmount)}
                                                        </span>
                                                    </div>
                                                </SelectItem>
                                            ))
                                        )}
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        {(selectedInvoice || selectedOrder) && (
                            <div className={cn("rounded-lg border p-3 mt-4", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-gray-50 border-gray-200')}>
                                <div className="flex justify-between text-sm mb-2">
                                    <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Total Amount</span>
                                    <span className={isDark ? 'text-white' : 'text-gray-900'}>{formatCurrency((selectedInvoice || selectedOrder).totalAmount)}</span>
                                </div>
                                {selectedInvoice && (
                                    <div className="flex justify-between text-sm font-semibold border-t pt-2 mt-2">
                                        <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>Balance Due</span>
                                        <span className="text-amber-500">{formatCurrency(selectedInvoice.totalAmount - (selectedInvoice.paidAmount || 0))}</span>
                                    </div>
                                )}
                            </div>
                        )}

                        <div className="space-y-2 pt-2">
                            <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Payment Method *</label>
                            <Select value={customerPaymentForm.method} onValueChange={(v) => setCustomerPaymentForm({ ...customerPaymentForm, method: v })}>
                                <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                    <SelectItem value="Cash">💵 Cash</SelectItem>
                                    <SelectItem value="Cheque">📝 Cheque</SelectItem>
                                    <SelectItem value="BankTransfer">🏦 Bank Transfer</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        <div className="space-y-2">
                            <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Amount (₹) *</label>
                            <Input
                                type="number"
                                step="any"
                                placeholder="Enter amount"
                                value={customerPaymentForm.amount}
                                onChange={(e) => setCustomerPaymentForm({ ...customerPaymentForm, amount: e.target.value })}
                                className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                            />
                        </div>

                        <div className="space-y-2">
                            <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>
                                {customerPaymentForm.method === 'Cheque' ? 'Cheque Number' : 'Reference / UTR'}
                            </label>
                            <Input
                                placeholder={customerPaymentForm.method === 'Cheque' ? 'Enter cheque number' : 'Transaction reference (optional)'}
                                value={customerPaymentForm.transactionId}
                                onChange={(e) => setCustomerPaymentForm({ ...customerPaymentForm, transactionId: e.target.value })}
                                className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                            />
                        </div>

                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Payment Date</label>
                                <Input
                                    type="date"
                                    value={customerPaymentForm.paidAt}
                                    onChange={(e) => setCustomerPaymentForm({ ...customerPaymentForm, paidAt: e.target.value })}
                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                />
                            </div>
                            <div className="space-y-2">
                                <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Notes</label>
                                <Input
                                    placeholder="Optional notes"
                                    value={customerPaymentForm.notes}
                                    onChange={(e) => setCustomerPaymentForm({ ...customerPaymentForm, notes: e.target.value })}
                                    className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                />
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setRecordCustomerPaymentOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button
                            onClick={handleRecordCustomerPayment}
                            disabled={actionLoading || (customerPaymentForm.type === 'INVOICE_PAYMENT' ? !customerPaymentForm.invoiceId : !customerPaymentForm.salesOrderId) || !customerPaymentForm.amount}
                            className="bg-green-600 hover:bg-green-700"
                        >
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            {customerPaymentForm.type === 'ADVANCE_DEPOSIT' ? 'Record Advance' : 'Record Payment'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
