'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { vendorApi, vendorPortalApi, vendorBillSubmissionApi, billApi, purchaseOrderApi, expenseApi, mediaApi } from '@/lib/api-client';
import { Plus, Search, Users, Phone, Mail, Edit, Trash2, Building2, Download, RefreshCcw, Key, TrendingUp, Camera, Loader2, User, ArrowLeft, MapPin, FileText, CreditCard, BarChart3, RefreshCw, ToggleLeft, Eye, EyeOff, FileSignature, FolderOpen, ClipboardList, Receipt, Send, WalletCards, Calendar, Filter, MessageCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { Switch } from '@/components/ui/switch';

interface Vendor {
    id: string;
    vendorCode: string;
    name: string;
    email?: string;
    phone?: string;
    gstin?: string;
    addressLine1?: string;
    city?: string;
    state?: string;
    zipcode?: string;
    country?: string;
    profileImageUrl?: string;
    whatsappEnabled?: boolean;
}

interface Summary {
    totalPurchases: number;
    totalPayments: number;
    outstanding: number;
    totalTransactions: number;
    lastTransaction: string | null;
}

export default function VendorDetailPage() {
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [vendor, setVendor] = useState<any>(null);
    const [summary, setSummary] = useState<any>(null);
    const [transactions, setTransactions] = useState<any[]>([]);
    const [payments, setPayments] = useState<any[]>([]);
    const [statement, setStatement] = useState<any[]>([]);
    const [contracts, setContracts] = useState<any[]>([]);
    const [documents, setDocuments] = useState<any[]>([]);
    const [billSubmissions, setBillSubmissions] = useState<any[]>([]);
    const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
    const [expenses, setExpenses] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState('overview');
    const [avatarError, setAvatarError] = useState(false);
    const [uploading, setUploading] = useState(false);

    // Statement filters
    const [statementFromDate, setStatementFromDate] = useState('');
    const [statementToDate, setStatementToDate] = useState('');
    const [statementLoading, setStatementLoading] = useState(false);
    const [statementDownloading, setStatementDownloading] = useState(false);

    // Portal Access
    const [portalAccess, setPortalAccess] = useState<any>(null);
    const [portalDialogOpen, setPortalDialogOpen] = useState(false);
    const [portalForm, setPortalForm] = useState({ email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [portalLoading, setPortalLoading] = useState(false);

    // Payment Dialog
    const [paymentOpen, setPaymentOpen] = useState(false);
    const [selectedBill, setSelectedBill] = useState<any>(null);
    const [paymentForm, setPaymentForm] = useState({ amount: '', date: new Date().toISOString().split('T')[0], mode: 'Bank Transfer', reference: '', notes: '' });

    const vendorId = params.id as string;

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee, router]);

    useEffect(() => {
        if ((user || employee) && activeCompany && vendorId) {
            fetchVendorData();
            setAvatarError(false);
        }
    }, [user, employee, activeCompany, vendorId]);

    const fetchVendorData = async () => {
        setLoading(true);
        try {
            const [summaryRes, transactionsRes, paymentsRes, statementRes] = await Promise.all([
                vendorApi.getSummary(vendorId),
                vendorApi.getTransactions(vendorId),
                vendorApi.getPayments(vendorId),
                vendorApi.getStatement(vendorId)
            ]);
            setVendor(summaryRes.data.vendor);
            setSummary(summaryRes.data.summary);
            setTransactions(transactionsRes.data.transactions || []);
            setPayments(paymentsRes.data.payments || []);
            setStatement(statementRes.data.statement || []);

            // Fetch vendor contracts and documents (if available)
            try {
                const contractsRes = await vendorApi.getContracts?.(vendorId);
                setContracts(contractsRes?.data?.contracts || []);
            } catch { setContracts([]); }
            try {
                const docsRes = await vendorApi.getDocuments?.(vendorId);
                setDocuments(docsRes?.data?.documents || []);
            } catch { setDocuments([]); }

            try {
                const billsRes = await vendorBillSubmissionApi.getAll({ vendorId });
                setBillSubmissions(billsRes.data.data?.submissions || []);
            } catch { setBillSubmissions([]); }

            // Fetch purchase orders and expenses for this vendor
            try {
                const poRes = await purchaseOrderApi.getAll({ vendorId });
                setPurchaseOrders(poRes.data?.purchaseOrders || []);
            } catch { setPurchaseOrders([]); }
            try {
                const expRes = await expenseApi.getAll({ vendorId });
                setExpenses(expRes.data?.expenses || []);
            } catch { setExpenses([]); }
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load vendor', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            toast({ title: 'Invalid file', description: 'Please select an image file', variant: 'destructive' });
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast({ title: 'File too large', description: 'Image must be less than 5MB', variant: 'destructive' });
            return;
        }

        setUploading(true);
        try {
            await mediaApi.uploadVendorImage(vendorId as string, file);
            toast({ title: 'Success', description: 'Profile picture updated' });
            fetchVendorData(); // Refresh vendor data to show new image
        } catch (err: any) {
            toast({ title: 'Upload Failed', description: err.response?.data?.message || 'Error uploading image', variant: 'destructive' });
        } finally {
            setUploading(false);
            e.target.value = '';
        }
    };

    // Fetch portal access for this vendor
    const fetchPortalAccess = async () => {
        try {
            const res = await vendorPortalApi.getAllAccesses();
            const access = res.data?.portalAccesses?.find((pa: any) => pa.vendor?.id === vendorId);
            setPortalAccess(access || null);
        } catch (err) {
            console.error('Failed to fetch portal access', err);
        }
    };

    // Refresh statement with date filter
    const refreshStatement = async () => {
        setStatementLoading(true);
        try {
            const params: any = {};
            if (statementFromDate) params.from = statementFromDate;
            if (statementToDate) params.to = statementToDate;
            const res = await vendorApi.getStatement(vendorId, params);
            setStatement(res.data.statement || []);
            toast({ title: 'Statement refreshed', description: 'Statement data updated with date filter' });
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to refresh statement', variant: 'destructive' });
        } finally {
            setStatementLoading(false);
        }
    };

    const handleDownloadStatement = async () => {
        setStatementDownloading(true);
        try {
            const params: any = {};
            if (statementFromDate) params.from = statementFromDate;
            if (statementToDate) params.to = statementToDate;

            const res = await vendorApi.downloadStatement(vendorId, params);

            // If the response is not a PDF (e.g., a JSON error returned as a blob)
            if (res.data.type === 'application/json') {
                const text = await res.data.text();
                const errorData = JSON.parse(text);
                throw new Error(errorData.message || 'Failed to download statement');
            }

            const url = window.URL.createObjectURL(new Blob([res.data]));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `Statement_${vendor.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            toast({ title: 'Success', description: 'Statement PDF downloaded' });
        } catch (err: any) {
            console.error('Download error:', err);

            let errorMessage = 'Failed to download statement';

            // Handle axios error with blob data
            if (err.response?.data instanceof Blob && err.response.data.type === 'application/json') {
                const text = await err.response.data.text();
                try {
                    const errorData = JSON.parse(text);
                    errorMessage = errorData.message || errorMessage;
                } catch (e) {
                    console.error('Failed to parse error blob', e);
                }
            } else if (err.response?.data?.message) {
                errorMessage = err.response.data.message;
            } else if (err.message) {
                errorMessage = err.message;
            }

            toast({
                title: 'Download Error',
                description: errorMessage,
                variant: 'destructive'
            });
        } finally {
            setStatementDownloading(false);
        }
    };

    const handleEmailStatement = async () => {
        if (!vendor.email) {
            toast({ title: 'Error', description: 'Vendor does not have an email address', variant: 'destructive' });
            return;
        }

        setStatementDownloading(true); // Reuse downloading state for simplicity or add setStatementEmailing
        try {
            const params: any = {};
            if (statementFromDate) params.from = statementFromDate;
            if (statementToDate) params.to = statementToDate;
            await vendorApi.emailStatement(vendorId, params);
            toast({ title: 'Success', description: `Statement emailed to ${vendor.email}` });
        } catch (err: any) {
            toast({ title: 'Email Error', description: err.response?.data?.message || 'Failed to email statement', variant: 'destructive' });
        } finally {
            setStatementDownloading(false);
        }
    };

    useEffect(() => {
        if ((user || employee) && activeCompany && vendorId) {
            fetchPortalAccess();
        }
    }, [user, employee, activeCompany, vendorId]);

    const handleCreatePortalAccess = async () => {
        if (!portalForm.email || !portalForm.password) {
            toast({ title: 'Error', description: 'Email and password required', variant: 'destructive' });
            return;
        }
        setPortalLoading(true);
        try {
            await vendorPortalApi.createAccess({
                vendorId,
                email: portalForm.email,
                password: portalForm.password
            });
            toast({ title: 'Success', description: 'Portal access created' });
            setPortalDialogOpen(false);
            setPortalForm({ email: '', password: '' });
            fetchPortalAccess();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally {
            setPortalLoading(false);
        }
    };

    const handleTogglePortalAccess = async () => {
        if (!portalAccess) return;
        try {
            await vendorPortalApi.toggleAccess(portalAccess.id);
            toast({ title: portalAccess.isActive ? 'Portal access disabled' : 'Portal access enabled' });
            fetchPortalAccess();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleDeletePortalAccess = async () => {
        if (!portalAccess || !confirm('Delete portal access? Vendor will no longer be able to log in.')) return;
        try {
            await vendorPortalApi.deleteAccess(portalAccess.id);
            toast({ title: 'Portal access deleted' });
            setPortalAccess(null);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const [updatingWhatsApp, setUpdatingWhatsApp] = useState(false);

    const handleToggleWhatsApp = async (checked: boolean) => {
        setUpdatingWhatsApp(true);
        try {
            const res = await vendorApi.update(vendorId, { whatsappEnabled: checked });
            if (res.data.success) {
                setVendor(res.data.vendor);
                toast({ title: 'Success', description: `WhatsApp notifications ${checked ? 'enabled' : 'disabled'}` });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to update WhatsApp settings', variant: 'destructive' });
        } finally {
            setUpdatingWhatsApp(false);
        }
    };

    const handleApproveBill = async (billId: string) => {
        if (!confirm('Approve this bill? This will create a Bill transaction.')) return;
        try {
            await vendorBillSubmissionApi.approve(billId);
            toast({ title: 'Bill approved', description: 'Bill created successfully' });
            fetchVendorData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to approve', variant: 'destructive' });
        }
    };

    const handleRejectBill = async (billId: string) => {
        const reason = prompt('Enter rejection reason:');
        if (!reason) return;
        try {
            await vendorBillSubmissionApi.reject(billId, reason);
            toast({ title: 'Bill rejected' });
            fetchVendorData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to reject', variant: 'destructive' });
        }
    };



    const handleRecordPayment = async () => {
        if (!selectedBill || !paymentForm.amount) return;
        try {
            await billApi.recordPayment(selectedBill.id, {
                amount: parseFloat(paymentForm.amount),
                paymentDate: paymentForm.date,
                paymentMethod: paymentForm.mode,
                reference: paymentForm.reference,
                notes: paymentForm.notes
            });
            toast({ title: 'Success', description: 'Payment recorded successfully' });
            setPaymentOpen(false);
            setPaymentForm({ amount: '', date: new Date().toISOString().split('T')[0], mode: 'Bank Transfer', reference: '', notes: '' });
            fetchVendorData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to record payment', variant: 'destructive' });
        }
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const formatCurrency = (amount: number) => `₹${(amount || 0).toLocaleString('en-IN')}`;

    if (authLoading || loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-purple-600 border-t-transparent mx-auto"></div>
            </div>
        );
    }
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.push('/vendors')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{vendor?.name || 'Vendor'}</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchVendorData} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}><RefreshCw className="w-4 h-4 mr-1.5" />Refresh</Button>
                        <ThemeToggle /><CompanySwitcher />
                        {/* <Button size="sm" onClick={() => router.push(`/bills/new?vendor=${vendorId}`)} className="bg-purple-600 hover:bg-purple-700"><Plus className="h-4 w-4 mr-1.5" />New Bill</Button> */}
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select a company</p></div>
                    ) : vendor ? (
                        <div className="max-w-6xl mx-auto space-y-6">
                            {/* Vendor Info Card */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center gap-4">
                                    <div
                                        className={`relative w-24 h-24 rounded-2xl flex items-center justify-center text-3xl font-bold overflow-hidden border-4 group cursor-pointer ${isDark ? 'bg-purple-500/10 text-purple-400 border-[#2d3136]' : 'bg-purple-50 text-purple-600 border-white shadow-sm'}`}
                                        onClick={() => !uploading && document.getElementById('avatar-upload')?.click()}
                                    >
                                        {uploading ? (
                                            <Loader2 className="w-8 h-8 animate-spin" />
                                        ) : vendor.profileImageUrl && !avatarError ? (
                                            <img
                                                src={vendor.profileImageUrl}
                                                alt={vendor.name}
                                                className="w-full h-full object-cover transition-transform group-hover:scale-110"
                                                onError={() => setAvatarError(true)}
                                            />
                                        ) : (
                                            vendor.name?.charAt(0).toUpperCase()
                                        )}
                                        <div className={`absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity ${uploading ? 'hidden' : ''}`}>
                                            <Camera className="w-8 h-8 text-white" />
                                        </div>
                                    </div>
                                    <input
                                        id="avatar-upload"
                                        type="file"
                                        className="hidden"
                                        accept="image/*"
                                        onChange={handleImageUpload}
                                        disabled={uploading}
                                    />
                                    <div>
                                        <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{vendor.name}</h2>
                                        <div className="flex items-center gap-4 mt-1 text-sm">
                                            <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{vendor.vendorCode}</Badge>
                                            {vendor.phone && <span className={`flex items-center gap-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}><Phone className="w-3 h-3" />{vendor.phone}</span>}
                                            {vendor.email && <span className={`flex items-center gap-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}><Mail className="w-3 h-3" />{vendor.email}</span>}
                                            {vendor.gstin && <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>GSTIN: {vendor.gstin}</Badge>}
                                        </div>
                                        {(vendor.city || vendor.state) && (
                                            <p className={`flex items-center gap-1 mt-1 text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}><MapPin className="w-3 h-3" />{[vendor.addressLine1, vendor.city, vendor.state, vendor.zipcode, vendor.country].filter(Boolean).join(', ')}</p>
                                        )}
                                    </div>
                                </div>
                            </motion.div>

                            {/* Stats Cards */}
                            {
                                summary && (
                                    <div className="grid grid-cols-4 gap-4">
                                        {[
                                            { label: 'Outstanding', value: formatCurrency(summary.outstanding), color: summary.outstanding > 0 ? 'red' : 'green', icon: BarChart3 },
                                            { label: 'Total Purchases', value: formatCurrency(summary.totalPurchases), color: 'purple', icon: FileText },
                                            { label: 'Total Paid', value: formatCurrency(summary.totalPayments), color: 'green', icon: CreditCard },
                                            { label: 'Transactions', value: summary.totalTransactions, color: 'blue', icon: FileText }
                                        ].map((stat, i) => (
                                            <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.1 }}>
                                                <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                                    <div className="flex items-center justify-between mb-2">
                                                        <span className={`text-xs font-medium uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stat.label}</span>
                                                        <div className={`p-1.5 rounded-lg bg-${stat.color}-500/20`}><stat.icon className={`w-4 h-4 text-${stat.color}-500`} /></div>
                                                    </div>
                                                    <p className={`text-2xl font-bold ${stat.color === 'red' && summary.outstanding > 0 ? 'text-red-500' : isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                                                </div>
                                            </motion.div>
                                        ))}
                                    </div>
                                )
                            }

                            {/* Quick Actions Bar */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={`rounded-xl border p-4 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h4 className={`text-xs font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Quick Actions</h4>
                                <div className="flex flex-wrap gap-2">
                                    {/* <Button size="sm" onClick={() => router.push(`/bills/new?vendor=${vendorId}`)} className="bg-purple-600 hover:bg-purple-700">
                                        <Plus className="w-3.5 h-3.5 mr-1.5" />Bill
                                    </Button> */}
                                    <Button size="sm" variant="outline" onClick={() => router.push(`/purchase-orders/new?vendor=${vendorId}`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                                        <ClipboardList className="w-3.5 h-3.5 mr-1.5" />Purchase Order
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => router.push(`/expenses/new?vendor=${vendorId}`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                                        <Receipt className="w-3.5 h-3.5 mr-1.5" />Expense
                                    </Button>
                                    {/* <Button size="sm" variant="outline" onClick={() => { if (transactions.length > 0) { setSelectedBill(transactions[0]); setPaymentOpen(true); } }} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                                        <CreditCard className="w-3.5 h-3.5 mr-1.5" />Record Payment
                                    </Button> */}
                                    <Button size="sm" variant="outline" className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                                        <Send className="w-3.5 h-3.5 mr-1.5" />Send Statement
                                    </Button>
                                </div>
                            </motion.div>

                            {/* Tabs */}
                            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
                                <TabsList className={`flex-wrap h-auto gap-1 ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                                    <TabsTrigger value="overview" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Overview</TabsTrigger>
                                    <TabsTrigger value="transactions" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Transactions ({transactions.length})</TabsTrigger>
                                    <TabsTrigger value="bills" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Bill Submissions ({billSubmissions.length})</TabsTrigger>
                                    <TabsTrigger value="purchase-orders" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Purchase Orders ({purchaseOrders.length})</TabsTrigger>
                                    <TabsTrigger value="expenses" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Expenses ({expenses.length})</TabsTrigger>
                                    <TabsTrigger value="payments" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Payments ({payments.length})</TabsTrigger>
                                    <TabsTrigger value="statement" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Statement</TabsTrigger>
                                    <TabsTrigger value="portal" className={`gap-1.5 ${isDark ? 'data-[state=active]:bg-[#232629]' : ''}`}>
                                        <Key className="w-3.5 h-3.5" /> Portal
                                    </TabsTrigger>
                                </TabsList>


                                {/* Overview Tab */}
                                <TabsContent value="overview" className="space-y-4">
                                    <div className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Recent Transactions</h3>
                                        {transactions.slice(0, 5).length > 0 ? (
                                            <Table>
                                                <TableHeader><TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Type</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Reference</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                </TableRow></TableHeader>
                                                <TableBody>
                                                    {transactions.slice(0, 5).map((t) => (
                                                        <TableRow key={t.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(t.createdAt || t.date)}</TableCell>
                                                            <TableCell><Badge variant="outline">{t.transactionType}</Badge></TableCell>
                                                            <TableCell className={isDark ? 'text-white' : ''}>{t.referenceNumber || '-'}</TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(t.totalAmount || t.amount)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No transactions yet</p>}
                                    </div>
                                </TabsContent>

                                {/* Transactions Tab */}
                                <TabsContent value="transactions">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {transactions.length > 0 ? (
                                            <Table>
                                                <TableHeader><TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Type</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Reference</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Action</TableHead>
                                                </TableRow></TableHeader>
                                                <TableBody>
                                                    {transactions.map((t) => (
                                                        <TableRow key={t.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(t.date || t.createdAt)}</TableCell>
                                                            <TableCell><Badge variant="outline">{t.transactionType || t.type}</Badge></TableCell>
                                                            <TableCell className={isDark ? 'text-white' : ''}>{t.referenceNumber || t.reference || '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{t.description || '-'}</TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className={
                                                                    t.status === 'Paid' ? 'border-green-500 text-green-500' :
                                                                        t.status === 'Partial' ? 'border-blue-500 text-blue-500' :
                                                                            'border-yellow-500 text-yellow-500'
                                                                }>{t.status || 'Pending'}</Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right font-medium ${isDark ? 'text-white' : ''}`}>{formatCurrency(t.totalAmount || t.amount)}</TableCell>
                                                            {/* <TableCell className="text-right">
                                                                {(t.transactionType === 'Purchase' || t.type === 'Purchase') && t.status !== 'Paid' && (
                                                                    <Button size="sm" onClick={() => { setSelectedBill(t); setPaymentForm(prev => ({ ...prev, amount: (t.balanceAmount || t.amount).toString() })); setPaymentOpen(true); }} className="h-8 bg-purple-600 hover:bg-purple-700">
                                                                        Pay
                                                                    </Button>
                                                                )}
                                                            </TableCell> */}
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No transactions</p></div>}
                                    </div>
                                </TabsContent>

                                {/* Bill Submissions Tab */}
                                <TabsContent value="bills">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {billSubmissions.length > 0 ? (
                                            <Table>
                                                <TableHeader><TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Bill #</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Amount</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                                </TableRow></TableHeader>
                                                <TableBody>
                                                    {billSubmissions.map((bill) => (
                                                        <TableRow key={bill.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(bill.billDate)}</TableCell>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{bill.billNumber}</TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className={
                                                                    bill.status === 'Approved' ? 'border-green-500 text-green-500' :
                                                                        bill.status === 'Rejected' ? 'border-red-500 text-red-500' :
                                                                            'border-yellow-500 text-yellow-500'
                                                                }>{bill.status}</Badge>
                                                            </TableCell>
                                                            <TableCell className={isDark ? 'text-white' : ''}>{formatCurrency(bill.totalAmount)}</TableCell>
                                                            <TableCell className="text-right">
                                                                {bill.status === 'Pending' && (
                                                                    <div className="flex justify-end gap-2">
                                                                        <Button size="sm" variant="outline" onClick={() => handleRejectBill(bill.id)} className="h-8 text-red-500 border-red-200 hover:bg-red-50">Reject</Button>
                                                                        <Button size="sm" onClick={() => handleApproveBill(bill.id)} className="h-8 bg-green-600 hover:bg-green-700">Approve</Button>
                                                                    </div>
                                                                )}
                                                                {bill.status === 'Approved' && bill.convertedBillId && (
                                                                    <span className="text-xs text-green-500">Converted</span>
                                                                )}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No bill submissions</p></div>}
                                    </div>
                                </TabsContent>

                                {/* Payments Tab */}
                                <TabsContent value="payments">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {payments.length > 0 ? (
                                            <Table>
                                                <TableHeader><TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Reference</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                                </TableRow></TableHeader>
                                                <TableBody>
                                                    {payments.map((p) => (
                                                        <TableRow key={p.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(p.createdAt)}</TableCell>
                                                            <TableCell className={isDark ? 'text-white' : ''}>{p.reference || '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{p.description || '-'}</TableCell>
                                                            <TableCell className={`text-right font-medium ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(p.amount)}</TableCell>
                                                            <TableCell className="text-right">
                                                                {p.payments && p.payments.length > 0 && p.payments[0].receiptUrl && (
                                                                    <Button size="sm" variant="ghost" className="h-8 w-8 p-0" asChild>
                                                                        <a href={p.payments[0].receiptUrl} target="_blank" rel="noopener noreferrer">
                                                                            <Download className="h-4 w-4" />
                                                                        </a>
                                                                    </Button>
                                                                )}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><CreditCard className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No payments</p></div>}
                                    </div>
                                </TabsContent>

                                {/* Statement Tab */}
                                <TabsContent value="statement" className="space-y-4">
                                    {/* Date Filter Bar */}
                                    <div className={`rounded-xl border p-4 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <div className="flex flex-wrap items-center gap-3">
                                            <div className="flex items-center gap-2">
                                                <Calendar className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                <span className={`text-sm font-medium ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Date Range:</span>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Input type="date" value={statementFromDate} onChange={(e) => setStatementFromDate(e.target.value)} className={`h-8 w-36 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''}`} placeholder="From" />
                                                <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>to</span>
                                                <Input type="date" value={statementToDate} onChange={(e) => setStatementToDate(e.target.value)} className={`h-8 w-36 text-sm ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : ''}`} placeholder="To" />
                                            </div>
                                            <Button size="sm" onClick={refreshStatement} disabled={statementLoading} className="bg-purple-600 hover:bg-purple-700">
                                                {statementLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Filter className="w-4 h-4 mr-1.5" />}
                                                Apply
                                            </Button>
                                            <div className="flex-1" />
                                            <div className="flex gap-2">
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={handleDownloadStatement}
                                                    disabled={statementDownloading || statement.length === 0}
                                                    className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}
                                                >
                                                    {statementDownloading ? <Loader2 className="w-4 h-4 animate-spin mr-1.5" /> : <Download className="w-4 h-4 mr-1.5" />}
                                                    Download PDF
                                                </Button>
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    onClick={handleEmailStatement}
                                                    disabled={statementDownloading || statement.length === 0}
                                                    className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}
                                                >
                                                    <Send className="w-4 h-4 mr-1.5" />Email Statement
                                                </Button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Statement Table */}
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {statement.length > 0 ? (
                                            <Table>
                                                <TableHeader><TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Debit</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Credit</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Balance</TableHead>
                                                </TableRow></TableHeader>
                                                <TableBody>
                                                    {statement.map((txn, i) => (
                                                        <TableRow key={i} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(txn.date)}</TableCell>
                                                            <TableCell className={isDark ? 'text-white' : ''}>{txn.description}</TableCell>
                                                            <TableCell className={`text-right ${txn.debit > 0 ? isDark ? 'text-green-400' : 'text-green-600' : ''}`}>{txn.debit > 0 ? formatCurrency(txn.debit) : '-'}</TableCell>
                                                            <TableCell className={`text-right ${txn.credit > 0 ? isDark ? 'text-red-400' : 'text-red-600' : ''}`}>{txn.credit > 0 ? formatCurrency(txn.credit) : '-'}</TableCell>
                                                            <TableCell className={`text-right font-medium ${txn.balance > 0 ? 'text-red-500' : isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(txn.balance)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><BarChart3 className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No transactions for selected period</p></div>}
                                    </div>
                                </TabsContent>

                                {/* Purchase Orders Tab */}
                                <TabsContent value="purchase-orders">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {purchaseOrders.length > 0 ? (
                                            <Table>
                                                <TableHeader><TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>PO #</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Expected Delivery</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                                </TableRow></TableHeader>
                                                <TableBody>
                                                    {purchaseOrders.map((po) => (
                                                        <TableRow key={po.id} className={`${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`}>
                                                            <TableCell className={`font-medium cursor-pointer ${isDark ? 'text-white' : ''}`} onClick={() => router.push(`/purchase-orders/${po.id}`)}>{po.poNumber || '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(po.orderDate || po.createdAt)}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{po.expectedDate ? formatDate(po.expectedDate) : '-'}</TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className={po.status === 'received' || po.status === 'converted' ? 'border-green-500 text-green-500' : po.status === 'sent' ? 'border-blue-500 text-blue-500' : isDark ? 'border-[#3d4148]' : ''}>
                                                                    {po.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(po.total || po.totalAmount)}</TableCell>
                                                            <TableCell className="text-right">
                                                                <div className="flex items-center justify-end gap-1">
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className={`h-8 px-2 ${isDark ? 'hover:bg-[#3d4148]' : ''}`}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            router.push(`/purchase-orders/${po.id}`);
                                                                        }}
                                                                        title="View"
                                                                    >
                                                                        <Eye className="w-4 h-4" />
                                                                    </Button>
                                                                    {(po.status === 'draft' || po.status === 'Draft') && (
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="sm"
                                                                            className={`h-8 px-2 ${isDark ? 'hover:bg-[#3d4148]' : ''}`}
                                                                            onClick={(e) => {
                                                                                e.stopPropagation();
                                                                                router.push(`/purchase-orders/edit/${po.id}`);
                                                                            }}
                                                                            title="Edit"
                                                                        >
                                                                            <FileSignature className="w-4 h-4" />
                                                                        </Button>
                                                                    )}
                                                                    {/* Send to Vendor */}
                                                                    {(po.status === 'draft' || po.status === 'Draft' || po.status === 'Approved' || po.status === 'approved') && (
                                                                        <Button
                                                                            variant="ghost"
                                                                            size="sm"
                                                                            className="h-8 px-2 text-blue-500 hover:bg-blue-500/10"
                                                                            onClick={async (e) => {
                                                                                e.stopPropagation();
                                                                                if (!window.confirm('Send this PO to the vendor portal?')) return;
                                                                                try {
                                                                                    await purchaseOrderApi.send(po.id);
                                                                                    toast({ title: 'Success', description: 'PO sent to vendor! Status changed to Sent.' });
                                                                                    fetchVendorData();
                                                                                } catch (err: any) {
                                                                                    toast({ title: 'Error', description: err?.response?.data?.message || 'Failed to send PO', variant: 'destructive' });
                                                                                }
                                                                            }}
                                                                            title="Send to Vendor"
                                                                        >
                                                                            <Send className="w-4 h-4" />
                                                                        </Button>
                                                                    )}

                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className={`h-8 px-2 text-red-600 hover:text-red-700 hover:bg-red-50 ${isDark ? 'hover:bg-red-900/20' : ''}`}
                                                                        onClick={async (e) => {
                                                                            e.stopPropagation();
                                                                            if (!window.confirm("Delete this purchase order?")) return;
                                                                            try {
                                                                                await purchaseOrderApi.delete(po.id);
                                                                                toast({ title: "Deleted", description: "Purchase order deleted successfully" });
                                                                                setPurchaseOrders(prev => prev.filter(p => p.id !== po.id));
                                                                            } catch (err: any) {
                                                                                toast({ title: "Error", description: err?.response?.data?.message || "Failed to delete", variant: "destructive" });
                                                                            }
                                                                        }}
                                                                        title="Delete"
                                                                    >
                                                                        <Trash2 className="w-4 h-4" />
                                                                    </Button>
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><ClipboardList className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No purchase orders</p><Button size="sm" className="mt-3 bg-purple-600 hover:bg-purple-700" onClick={() => router.push(`/purchase-orders/new?vendor=${vendorId}`)}><Plus className="w-4 h-4 mr-1.5" />Create Purchase Order</Button></div>}
                                    </div>
                                </TabsContent>

                                {/* Expenses Tab */}
                                <TabsContent value="expenses">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {expenses.length > 0 ? (
                                            <Table>
                                                <TableHeader><TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Category</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                </TableRow></TableHeader>
                                                <TableBody>
                                                    {expenses.map((exp) => (
                                                        <TableRow key={exp.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`} onClick={() => router.push(`/expenses/${exp.id}`)}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(exp.expenseDate || exp.createdAt)}</TableCell>
                                                            <TableCell className={isDark ? 'text-white' : ''}>{exp.category?.name || exp.categoryName || '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{exp.description || exp.notes || '-'}</TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className={exp.status === 'approved' ? 'border-green-500 text-green-500' : exp.status === 'pending' ? 'border-yellow-500 text-yellow-500' : isDark ? 'border-[#3d4148]' : ''}>
                                                                    {exp.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(exp.amount || exp.totalAmount)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><Receipt className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No expenses</p><Button size="sm" className="mt-3 bg-purple-600 hover:bg-purple-700" onClick={() => router.push(`/expenses/new?vendor=${vendorId}`)}><Plus className="w-4 h-4 mr-1.5" />Create Expense</Button></div>}
                                    </div>
                                </TabsContent>

                                {/* Portal Access Tab */}
                                <TabsContent value="portal">
                                    <div className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <div className="flex items-center justify-between mb-6">
                                            <div>
                                                <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Vendor Portal Access</h3>
                                                <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                    Allow this vendor to log in and view their purchase orders, transactions, and statements
                                                </p>
                                            </div>
                                            {!portalAccess && (
                                                <Button size="sm" onClick={() => { setPortalForm({ email: vendor?.email || '', password: '' }); setPortalDialogOpen(true); }} className="bg-emerald-600 hover:bg-emerald-700">
                                                    <Key className="w-4 h-4 mr-1.5" /> Enable Portal
                                                </Button>
                                            )}
                                        </div>

                                        {portalAccess ? (
                                            <div className="space-y-4">
                                                <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-3">
                                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${portalAccess.isActive ? 'bg-green-500/20' : 'bg-gray-500/20'}`}>
                                                                <Key className={`w-5 h-5 ${portalAccess.isActive ? 'text-green-500' : 'text-gray-500'}`} />
                                                            </div>
                                                            <div>
                                                                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{portalAccess.email}</p>
                                                                <div className="flex items-center gap-2 mt-0.5">
                                                                    <Badge className={portalAccess.isActive ? 'bg-green-500' : isDark ? 'bg-gray-600' : 'bg-gray-400'}>
                                                                        {portalAccess.isActive ? 'Active' : 'Disabled'}
                                                                    </Badge>
                                                                    {portalAccess.lastLoginAt && (
                                                                        <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                            Last login: {new Date(portalAccess.lastLoginAt).toLocaleDateString()}
                                                                        </span>
                                                                    )}
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <div className="flex gap-2">
                                                            <Button variant="outline" size="sm" onClick={handleTogglePortalAccess} className={isDark ? 'border-[#3d4148]' : ''}>
                                                                <ToggleLeft className="w-4 h-4 mr-1" />
                                                                {portalAccess.isActive ? 'Disable' : 'Enable'}
                                                            </Button>
                                                            <Button variant="outline" size="sm" onClick={handleDeletePortalAccess} className={`${isDark ? 'border-red-500/50 text-red-400 hover:bg-red-500/10' : 'border-red-200 text-red-600 hover:bg-red-50'}`}>
                                                                <Trash2 className="w-4 h-4" />
                                                            </Button>
                                                        </div>
                                                    </div>
                                                </div>

                                                <div className={`p-4 rounded-lg border ${isDark ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-emerald-200 bg-emerald-50'}`}>
                                                    <p className={`text-sm ${isDark ? 'text-emerald-300' : 'text-emerald-700'}`}>
                                                        <strong>Portal URL:</strong> {typeof window !== 'undefined' ? window.location.origin : ''}/vendor-portal/login
                                                    </p>
                                                    <p className={`text-xs mt-1 ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                                        Vendor will need the Company ID: <code className="px-1 py-0.5 rounded bg-emerald-200/20">{activeCompany?.id}</code>
                                                    </p>
                                                </div>

                                                <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                    <p>• Vendor can view their purchase orders, transactions, and statements</p>
                                                    <p>• Total logins: {portalAccess.loginCount || 0}</p>
                                                </div>

                                                <div className={`mt-8 pt-8 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                                    <h3 className={`font-semibold mb-6 flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        <MessageCircle className="w-5 h-5 text-green-500" />
                                                        Communication Preferences
                                                    </h3>

                                                    <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                                                        <div className="flex items-center justify-between">
                                                            <div>
                                                                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>WhatsApp Notifications</p>
                                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                    Receive Purchase Orders and payment confirmations via WhatsApp
                                                                </p>
                                                            </div>
                                                            <div className="flex items-center gap-2">
                                                                {updatingWhatsApp && <Loader2 className="w-4 h-4 animate-spin text-green-500" />}
                                                                <Switch
                                                                    checked={vendor?.whatsappEnabled || false}
                                                                    onCheckedChange={handleToggleWhatsApp}
                                                                    disabled={updatingWhatsApp}
                                                                />
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="text-center py-8">
                                                <Key className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Portal access not enabled</p>
                                                <p className={`text-sm mt-1 mb-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    Enable portal access to let this vendor view their purchase orders online
                                                </p>
                                                <Button onClick={() => { setPortalForm({ email: vendor?.email || '', password: '' }); setPortalDialogOpen(true); }} className="bg-emerald-600 hover:bg-emerald-700">
                                                    <Key className="w-4 h-4 mr-1.5" /> Enable Portal Access
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </TabsContent>
                            </Tabs>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center h-full"><User className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Vendor not found</p></div>
                    )}
                </main>
            </div>
            <ChatWidget />

            {/* Portal Access Dialog */}
            <Dialog open={portalDialogOpen} onOpenChange={setPortalDialogOpen}>
                <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Enable Portal Access</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Login Email *</Label>
                            <Input
                                type="email"
                                value={portalForm.email}
                                onChange={(e) => setPortalForm({ ...portalForm, email: e.target.value })}
                                placeholder="vendor@example.com"
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Password *</Label>
                            <div className="relative">
                                <Input
                                    type={showPassword ? 'text' : 'password'}
                                    value={portalForm.password}
                                    onChange={(e) => setPortalForm({ ...portalForm, password: e.target.value })}
                                    placeholder="Create a password"
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className={`absolute right-3 top-1/2 -translate-y-1/2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}
                                >
                                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                                </button>
                            </div>
                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                Share this password with the vendor securely
                            </p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setPortalDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>
                            Cancel
                        </Button>
                        <Button onClick={handleCreatePortalAccess} disabled={portalLoading} className="bg-emerald-600 hover:bg-emerald-700">
                            {portalLoading ? 'Creating...' : 'Create Access'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
            {/* Payment Dialog */}
            <Dialog open={paymentOpen} onOpenChange={setPaymentOpen}>
                <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Record Payment</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Date</Label>
                                <Input type="date" value={paymentForm.date} onChange={(e) => setPaymentForm({ ...paymentForm, date: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Amount</Label>
                                <Input type="number" step="any" value={paymentForm.amount} onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                            </div>
                        </div>
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Payment Mode</Label>
                            <select value={paymentForm.mode} onChange={(e) => setPaymentForm({ ...paymentForm, mode: e.target.value })} className={`w-full h-10 px-3 rounded-md border ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'border-gray-200'}`}>
                                <option disabled>Bank Transfer</option>
                                <option>Cash</option>
                                <option disabled>Cheque</option>
                                <option disabled>UPI</option>
                                <option disabled>Card</option>
                            </select>
                        </div>
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Reference #</Label>
                            <Input value={paymentForm.reference} onChange={(e) => setPaymentForm({ ...paymentForm, reference: e.target.value })} placeholder="e.g. UTR123456" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                        </div>
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Notes</Label>
                            <Input value={paymentForm.notes} onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })} placeholder="Optional notes" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setPaymentOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button onClick={handleRecordPayment} className="bg-purple-600 hover:bg-purple-700">Record Payment</Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
