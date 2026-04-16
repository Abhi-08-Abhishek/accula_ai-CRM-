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
import { customerApi, customerPortalApi, contractApi, estimateApi, creditNoteApi, recurringInvoiceApi, salesOrderApi, invoiceApi, mediaApi } from '@/lib/api-client';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, User, Phone, Mail, MapPin, Building2, FileText, CreditCard, BarChart3, Plus, RefreshCw, Key, ToggleLeft, Trash2, Eye, EyeOff, FileSignature, FolderOpen, Download, Clock, CheckCircle, Send, Wallet, Loader2, FileCheck, FileMinus, Repeat, ShoppingBag, ExternalLink, Calendar, Filter, Globe, Users, Edit, Search, Camera, MessageCircle } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Switch } from '@/components/ui/switch';

interface Customer {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    gstin?: string;
    address?: string;
    city?: string;
    state?: string;
    pincode?: string;
    country?: string;
    preferredLanguage?: string;
    profileImageUrl?: string;
    whatsappEnabled?: boolean;
}

interface Summary {
    totalInvoiced: number;
    totalPaid: number;
    outstanding: number;
    unpaidInvoices: number;
    totalInvoices: number;
    totalPayments: number;
    lastTransaction: string | null;
}

export default function CustomerDetailPage() {
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [customer, setCustomer] = useState<Customer | null>(null);
    const [summary, setSummary] = useState<Summary | null>(null);
    const [invoices, setInvoices] = useState<any[]>([]);
    const [payments, setPayments] = useState<any[]>([]);
    const [statement, setStatement] = useState<any[]>([]);
    const [contracts, setContracts] = useState<any[]>([]);
    const [documents, setDocuments] = useState<any[]>([]);
    const [estimates, setEstimates] = useState<any[]>([]);
    const [creditNotes, setCreditNotes] = useState<any[]>([]);
    const [recurringInvoices, setRecurringInvoices] = useState<any[]>([]);
    const [salesOrders, setSalesOrders] = useState<any[]>([]);
    const [activeTab, setActiveTab] = useState('overview');
    const [avatarError, setAvatarError] = useState(false);
    const [uploading, setUploading] = useState(false);
    const fileInputRef = (globalThis as any).useRef?.() || { current: null }; // Use ref for file input

    // Statement filters
    const [statementFromDate, setStatementFromDate] = useState('');
    const [statementToDate, setStatementToDate] = useState('');
    const [statementLoading, setStatementLoading] = useState(false);
    const [statementDownloading, setStatementDownloading] = useState(false);
    const [statementEmailing, setStatementEmailing] = useState(false);

    // Portal Access
    const [portalAccess, setPortalAccess] = useState<any>(null);
    const [portalDialogOpen, setPortalDialogOpen] = useState(false);
    const [portalForm, setPortalForm] = useState({ email: '', password: '' });
    const [showPassword, setShowPassword] = useState(false);
    const [portalLoading, setPortalLoading] = useState(false);

    const customerId = params.id as string;

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany && customerId) {
            fetchCustomerData();
            setAvatarError(false);
        }
    }, [user, employee, activeCompany, customerId]);

    const fetchCustomerData = async () => {
        setLoading(true);
        try {
            const [summaryRes, invoicesRes, paymentsRes, statementRes, contractsRes, estimatesRes, creditNotesRes, recurringRes, salesOrdersRes] = await Promise.all([
                customerApi.getSummary(customerId),
                customerApi.getInvoices(customerId),
                customerApi.getPayments(customerId),
                customerApi.getStatement(customerId),
                contractApi.getAll({ customerId }),
                estimateApi.getAll({ customerId }).catch(() => ({ data: { estimates: [] } })),
                creditNoteApi.getAll({ customerId }).catch(() => ({ data: { creditNotes: [] } })),
                recurringInvoiceApi.getAll({ customerId }).catch(() => ({ data: { recurringInvoices: [] } })),
                salesOrderApi.getAll({ customerId }).catch(() => ({ data: { salesOrders: [] } }))
            ]);

            setCustomer(summaryRes.data.customer);
            setSummary(summaryRes.data.summary);
            setInvoices(invoicesRes.data.invoices || []);
            setPayments(paymentsRes.data.payments || []);
            setStatement(statementRes.data.statement || []);
            setContracts(contractsRes.data.contracts || []);
            setEstimates(estimatesRes.data?.estimates || []);
            setCreditNotes(creditNotesRes.data?.creditNotes || []);
            setRecurringInvoices(recurringRes.data?.recurringInvoices || []);
            setSalesOrders(salesOrdersRes.data?.data || salesOrdersRes.data?.salesOrders || []);

            // Fetch customer documents (admin view)
            try {
                const docsRes = await customerApi.getDocuments?.(customerId);
                setDocuments(docsRes?.data?.documents || []);
            } catch { setDocuments([]); }
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load customer', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    // Fetch portal access for this customer
    const fetchPortalAccess = async () => {
        try {
            const res = await customerPortalApi.getAllAccesses();
            const access = res.data?.portalAccesses?.find((pa: any) => pa.customer?.id === customerId);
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
            const res = await customerApi.getStatement(customerId, params);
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

            const response = await customerApi.downloadStatement(customerId, params);

            // Check if backend returned JSON error instead of PDF blob
            if (response.data instanceof Blob && response.data.type === 'application/json') {
                const reader = new FileReader();
                reader.onload = () => {
                    try {
                        const errorData = JSON.parse(reader.result as string);
                        toast({
                            title: 'Download Failed',
                            description: errorData.message || 'Server error',
                            variant: 'destructive'
                        });
                    } catch (e) {
                        toast({
                            title: 'Download Failed',
                            description: 'Could not parse error message',
                            variant: 'destructive'
                        });
                    }
                };
                reader.readAsText(response.data);
                return;
            }

            const blob = new Blob([response.data], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            const fileName = `Statement_${customer?.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;
            link.setAttribute('download', fileName);
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
            toast({ title: 'Success', description: 'Statement PDF downloaded' });
        } catch (err: any) {
            console.error('Download error:', err);
            // If it's an axios error with blob, try to parse it
            if (err.response?.data instanceof Blob && err.response.data.type === 'application/json') {
                const reader = new FileReader();
                reader.onload = () => {
                    try {
                        const errorData = JSON.parse(reader.result as string);
                        toast({
                            title: 'Download Failed',
                            description: errorData.message || 'Failed to download statement',
                            variant: 'destructive'
                        });
                    } catch (e) {
                        toast({ title: 'Error', description: 'Failed to download statement', variant: 'destructive' });
                    }
                };
                reader.readAsText(err.response.data);
            } else {
                toast({
                    title: 'Error',
                    description: err.response?.data?.message || 'Failed to download statement',
                    variant: 'destructive'
                });
            }
        } finally {
            setStatementDownloading(false);
        }
    };

    const handleEmailStatement = async () => {
        if (!customer?.email) {
            toast({ title: 'Error', description: 'Customer does not have an email address', variant: 'destructive' });
            return;
        }
        setStatementEmailing(true);
        try {
            const params: any = {};
            if (statementFromDate) params.from = statementFromDate;
            if (statementToDate) params.to = statementToDate;
            await customerApi.emailStatement(customerId, params);
            toast({ title: 'Success', description: `Statement emailed to ${customer.email}` });
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to email statement',
                variant: 'destructive'
            });
        } finally {
            setStatementEmailing(false);
        }
    };

    const [paymentToggleLoading, setPaymentToggleLoading] = useState(false);
    const [updatingLanguage, setUpdatingLanguage] = useState(false);

    const handleTogglePaymentPermission = async () => {
        if (!portalAccess) return;
        setPaymentToggleLoading(true);
        try {
            const res = await customerPortalApi.togglePaymentPermission(portalAccess.id);
            if (res.data.success) {
                setPortalAccess({ ...portalAccess, allowOnlinePayments: !portalAccess.allowOnlinePayments });
                toast({ title: 'Success', description: `Online payments ${!portalAccess.allowOnlinePayments ? 'enabled' : 'disabled'} for this customer` });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to toggle payment permission', variant: 'destructive' });
        } finally {
            setPaymentToggleLoading(false);
        }
    };

    const [updatingWhatsApp, setUpdatingWhatsApp] = useState(false);

    const handleToggleWhatsApp = async (checked: boolean) => {
        setUpdatingWhatsApp(true);
        try {
            const res = await customerApi.update(customerId, { whatsappEnabled: checked });
            if (res.data.success) {
                setCustomer(res.data.customer);
                toast({ title: 'Success', description: `WhatsApp notifications ${checked ? 'enabled' : 'disabled'}` });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to update WhatsApp settings', variant: 'destructive' });
        } finally {
            setUpdatingWhatsApp(false);
        }
    };

    const handleUpdateLanguage = async (val: string) => {
        setUpdatingLanguage(true);
        try {
            const res = await customerApi.update(customerId, { preferredLanguage: val });
            if (res.data.success) {
                setCustomer(res.data.customer);
                toast({ title: 'Success', description: 'Customer language updated' });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to update customer language', variant: 'destructive' });
        } finally {
            setUpdatingLanguage(false);
        }
    };

    const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        // Validate file type
        if (!file.type.startsWith('image/')) {
            toast({ title: 'Invalid file', description: 'Please select an image file', variant: 'destructive' });
            return;
        }

        // Validate size (max 5MB)
        if (file.size > 5 * 1024 * 1024) {
            toast({ title: 'File too large', description: 'Image must be less than 5MB', variant: 'destructive' });
            return;
        }

        setUploading(true);
        try {
            await mediaApi.uploadCustomerImage(customerId as string, file);
            toast({ title: 'Success', description: 'Profile picture updated' });
            fetchCustomerData(); // Refresh to show new image
        } catch (err: any) {
            toast({ title: 'Upload Failed', description: err.response?.data?.message || 'Error uploading image', variant: 'destructive' });
        } finally {
            setUploading(false);
            // Reset input
            e.target.value = '';
        }
    };

    useEffect(() => {
        if ((user || employee) && activeCompany && customerId) {
            fetchPortalAccess();
        }
    }, [user, employee, activeCompany, customerId]);

    const handleCreatePortalAccess = async () => {
        if (!portalForm.email || !portalForm.password) {
            toast({ title: 'Error', description: 'Email and password required', variant: 'destructive' });
            return;
        }
        setPortalLoading(true);
        try {
            await customerPortalApi.createAccess({
                customerId,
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
            await customerPortalApi.toggleAccess(portalAccess.id);
            toast({ title: portalAccess.isActive ? 'Portal access disabled' : 'Portal access enabled' });
            fetchPortalAccess();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleDeletePortalAccess = async () => {
        if (!portalAccess || !confirm('Delete portal access? Customer will no longer be able to log in.')) return;
        try {
            await customerPortalApi.deleteAccess(portalAccess.id);
            toast({ title: 'Portal access deleted' });
            setPortalAccess(null);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const formatCurrency = (amount: number) => `₹${(amount || 0).toLocaleString('en-IN')}`;

    const handleDeleteInvoice = async (id: string) => {
        if (!confirm('Are you sure you want to delete this invoice?')) return;
        try {
            await invoiceApi.delete(id);
            toast({ title: 'Invoice deleted successfully' });
            fetchCustomerData();
        } catch (err: any) {
            console.error('Failed to delete invoice', err);
            toast({ title: 'Error', description: 'Failed to delete invoice', variant: 'destructive' });
        }
    };

    const handleSendEmail = async (id: string, invoiceNumber: string) => {
        try {
            await invoiceApi.send(id);
            toast({ title: 'Email Sent', description: `Invoice ${invoiceNumber} has been sent to the customer.` });
        } catch (err: any) {
            console.error('Failed to send email', err);
            toast({ title: 'Error', description: 'Failed to send email. Please try again.', variant: 'destructive' });
        }
    };

    if (authLoading || loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="text-center">
                    <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                    <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading...</p>
                </div>
            </div>
        );
    }

    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.push('/customers')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-2" />Back
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{customer?.name || 'Customer'}</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchCustomerData} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <RefreshCw className="w-4 h-4 mr-1.5" />Refresh
                        </Button>
                        <ThemeToggle /><CompanySwitcher />
                        <Button size="sm" className="bg-blue-600 hover:bg-blue-700" onClick={() => router.push(`/invoices/new?customer=${customerId}`)}>
                            <Plus className="h-4 w-4 mr-1.5" />New Invoice
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full">
                            <div className="text-center">
                                <Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select a company</p>
                            </div>
                        </div>
                    ) : customer ? (
                        <div className="max-w-6xl mx-auto space-y-6">
                            {/* Customer Info Card */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-start justify-between">
                                    <div className="flex items-center gap-4">
                                        <div
                                            className={`relative w-24 h-24 rounded-2xl flex items-center justify-center text-3xl font-bold overflow-hidden border-4 group cursor-pointer ${isDark ? 'bg-blue-500/10 text-blue-400 border-[#2d3136]' : 'bg-blue-50 text-blue-600 border-white shadow-sm'}`}
                                            onClick={() => !uploading && document.getElementById('avatar-upload')?.click()}
                                        >
                                            {uploading ? (
                                                <Loader2 className="w-8 h-8 animate-spin" />
                                            ) : customer.profileImageUrl && !avatarError ? (
                                                <img
                                                    src={customer.profileImageUrl}
                                                    alt={customer.name}
                                                    className="w-full h-full object-cover transition-transform group-hover:scale-110"
                                                    onError={() => setAvatarError(true)}
                                                />
                                            ) : (
                                                customer.name?.charAt(0).toUpperCase()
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
                                            <h2 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{customer.name}</h2>
                                            <div className="flex items-center gap-4 mt-1 text-sm">
                                                {customer.phone && <span className={`flex items-center gap-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}><Phone className="w-3 h-3" />{customer.phone}</span>}
                                                {customer.email && <span className={`flex items-center gap-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}><Mail className="w-3 h-3" />{customer.email}</span>}
                                                {customer.gstin && <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>GSTIN: {customer.gstin}</Badge>}
                                                {customer.preferredLanguage && (
                                                    <Badge variant="secondary" className={isDark ? 'bg-blue-500/10 text-blue-400 border-blue-500/20' : 'bg-blue-50 text-blue-600 border-blue-100'}>
                                                        Voice: {customer.preferredLanguage === 'hi-IN' ? 'Hindi' : 'English'}
                                                    </Badge>
                                                )}
                                            </div>
                                            {(customer.city || customer.state) && (
                                                <p className={`flex items-center gap-1 mt-1 text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    <MapPin className="w-3 h-3" />
                                                    {[customer.address, customer.city, customer.state, customer.pincode, customer.country].filter(Boolean).join(', ')}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </div>
                            </motion.div>

                            {/* Stats Cards */}
                            {summary && (
                                <div className="grid grid-cols-4 gap-4">
                                    {[
                                        { label: 'Outstanding', value: formatCurrency(summary.outstanding), color: summary.outstanding > 0 ? 'red' : 'green', icon: BarChart3 },
                                        { label: 'Total Invoiced', value: formatCurrency(summary.totalInvoiced), color: 'blue', icon: FileText },
                                        { label: 'Total Paid', value: formatCurrency(summary.totalPaid), color: 'green', icon: CreditCard },
                                        { label: 'Invoices', value: summary.totalInvoices, color: 'purple', icon: FileText }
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
                            )}

                            {/* Quick Actions Bar */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={`rounded-xl border p-4 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h4 className={`text-xs font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Quick Actions</h4>
                                <div className="flex flex-wrap gap-2">
                                    <Button size="sm" onClick={() => router.push(`/invoices/new?customer=${customerId}`)} className="bg-blue-600 hover:bg-blue-700">
                                        <Plus className="w-3.5 h-3.5 mr-1.5" />Invoice
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => router.push(`/estimates/new?customer=${customerId}`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                                        <FileCheck className="w-3.5 h-3.5 mr-1.5" />Estimate
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => router.push(`/credit-notes/new?customer=${customerId}`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                                        <FileMinus className="w-3.5 h-3.5 mr-1.5" />Credit Note
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => router.push(`/recurring-invoices/new?customer=${customerId}`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                                        <Repeat className="w-3.5 h-3.5 mr-1.5" />Recurring
                                    </Button>
                                    <Button size="sm" variant="outline" onClick={() => router.push(`/sales-orders/new?customer=${customerId}`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                                        <ShoppingBag className="w-3.5 h-3.5 mr-1.5" />Sales Order
                                    </Button>
                                    <Button size="sm" variant="outline" className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''} onClick={handleEmailStatement} disabled={statementEmailing}>
                                        {statementEmailing ? <Loader2 className="w-3.5 h-3.5 mr-1.5 animate-spin" /> : <Send className="w-3.5 h-3.5 mr-1.5" />}
                                        Send Statement
                                    </Button>
                                </div>
                            </motion.div>

                            {/* Tabs */}
                            <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-4">
                                <TabsList className={`flex-wrap h-auto gap-1 ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                                    <TabsTrigger value="overview" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Overview</TabsTrigger>
                                    <TabsTrigger value="invoices" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Invoices ({invoices.length})</TabsTrigger>
                                    <TabsTrigger value="estimates" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Estimates ({estimates.length})</TabsTrigger>
                                    <TabsTrigger value="credit-notes" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Credit Notes ({creditNotes.length})</TabsTrigger>
                                    <TabsTrigger value="recurring" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Recurring ({recurringInvoices.length})</TabsTrigger>
                                    <TabsTrigger value="sales-orders" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Sales Orders ({salesOrders.length})</TabsTrigger>
                                    <TabsTrigger value="payments" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Payments ({payments.length})</TabsTrigger>
                                    <TabsTrigger value="statement" className={isDark ? 'data-[state=active]:bg-[#232629]' : ''}>Statement</TabsTrigger>
                                    <TabsTrigger value="portal" className={`gap-1.5 ${isDark ? 'data-[state=active]:bg-[#232629]' : ''}`}>
                                        <Key className="w-3.5 h-3.5" /> Portal
                                    </TabsTrigger>
                                </TabsList>


                                {/* Overview Tab */}
                                <TabsContent value="overview" className="space-y-4">
                                    <div className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Recent Invoices</h3>
                                        {invoices.slice(0, 5).length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice #</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {invoices.slice(0, 5).map((inv) => (
                                                        <TableRow key={inv.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{inv.invoiceNumber}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(inv.issueDate || inv.createdAt)}</TableCell>
                                                            <TableCell>
                                                                <Badge variant={inv.status === 'paid' ? 'default' : 'outline'} className={inv.status === 'paid' ? 'bg-green-500' : isDark ? 'border-yellow-500 text-yellow-400' : 'border-yellow-500 text-yellow-600'}>
                                                                    {inv.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(inv.totalAmount)}</TableCell>
                                                            <TableCell className="text-right">
                                                                <div className="flex justify-end gap-1">
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={() => router.push(`/invoices/${inv.id}`)}
                                                                        className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                                                        title="View Invoice"
                                                                    >
                                                                        <Eye className="w-4 h-4 text-blue-500" />
                                                                    </Button>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={() => handleSendEmail(inv.id, inv.invoiceNumber)}
                                                                        className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                                                        title="Send Email"
                                                                    >
                                                                        <Mail className="w-4 h-4 text-purple-500" />
                                                                    </Button>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={() => handleDeleteInvoice(inv.id)}
                                                                        className={isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'}
                                                                        title="Delete Invoice"
                                                                    >
                                                                        <Trash2 className="w-4 h-4 text-red-500" />
                                                                    </Button>
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No invoices yet</p>}
                                    </div>
                                </TabsContent>

                                {/* Invoices Tab */}
                                <TabsContent value="invoices">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {invoices.length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice #</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Issue Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Due Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Balance</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {invoices.map((inv) => (
                                                        <TableRow key={inv.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`} onClick={() => router.push(`/invoices/${inv.id}`)}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{inv.invoiceNumber}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(inv.issueDate || inv.createdAt)}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{inv.dueDate ? formatDate(inv.dueDate) : '-'}</TableCell>
                                                            <TableCell>
                                                                <Badge variant={inv.status === 'paid' ? 'default' : 'outline'} className={inv.status === 'paid' ? 'bg-green-500' : isDark ? 'border-yellow-500 text-yellow-400' : ''}>
                                                                    {inv.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(inv.totalAmount)}</TableCell>
                                                            <TableCell className={`text-right ${(inv.totalAmount - (inv.paidAmount || 0)) > 0 ? 'text-red-500' : isDark ? 'text-green-400' : 'text-green-600'}`}>
                                                                {formatCurrency(inv.totalAmount - (inv.paidAmount || 0))}
                                                            </TableCell>
                                                            <TableCell className="text-right">
                                                                <div className="flex justify-end gap-1">
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={(e) => { e.stopPropagation(); router.push(`/invoices/${inv.id}`); }}
                                                                        className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                                                        title="View Invoice"
                                                                    >
                                                                        <Eye className="w-4 h-4 text-blue-500" />
                                                                    </Button>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={(e) => { e.stopPropagation(); handleSendEmail(inv.id, inv.invoiceNumber); }}
                                                                        className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                                                        title="Send Email"
                                                                    >
                                                                        <Mail className="w-4 h-4 text-purple-500" />
                                                                    </Button>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        onClick={(e) => { e.stopPropagation(); handleDeleteInvoice(inv.id); }}
                                                                        className={isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'}
                                                                        title="Delete Invoice"
                                                                    >
                                                                        <Trash2 className="w-4 h-4 text-red-500" />
                                                                    </Button>
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No invoices</p></div>}
                                    </div>
                                </TabsContent>

                                {/* Payments Tab */}
                                <TabsContent value="payments">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {payments.length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Method</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {payments.map((p) => (
                                                        <TableRow key={p.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(p.completedAt || p.initiatedAt)}</TableCell>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{p.invoice?.invoiceNumber || '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{p.method || '-'}</TableCell>
                                                            <TableCell>
                                                                <Badge variant={p.status === 'Success' ? 'default' : 'outline'} className={p.status === 'Success' ? 'bg-green-500' : ''}>
                                                                    {p.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right font-medium ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(p.amount)}</TableCell>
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
                                            <Button size="sm" onClick={refreshStatement} disabled={statementLoading} className="bg-blue-600 hover:bg-blue-700">
                                                {statementLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Filter className="w-4 h-4 mr-1.5" />}
                                                Apply
                                            </Button>
                                            <div className="flex-1" />
                                            <div className="flex gap-2">
                                                <Button size="sm" variant="outline" className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''} onClick={handleDownloadStatement} disabled={statementDownloading}>
                                                    {statementDownloading ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Download className="w-4 h-4 mr-1.5" />}
                                                    Download PDF
                                                </Button>
                                                <Button size="sm" variant="outline" className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''} onClick={handleEmailStatement} disabled={statementEmailing}>
                                                    {statementEmailing ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Send className="w-4 h-4 mr-1.5" />}
                                                    Email Statement
                                                </Button>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Statement Table */}
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {statement.length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Debit</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Credit</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Balance</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {statement.map((txn, i) => (
                                                        <TableRow key={i} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(txn.date)}</TableCell>
                                                            <TableCell className={isDark ? 'text-white' : ''}>{txn.description}</TableCell>
                                                            <TableCell className={`text-right ${txn.debit > 0 ? isDark ? 'text-red-400' : 'text-red-600' : ''}`}>
                                                                {txn.debit > 0 ? formatCurrency(txn.debit) : '-'}
                                                            </TableCell>
                                                            <TableCell className={`text-right ${txn.credit > 0 ? isDark ? 'text-green-400' : 'text-green-600' : ''}`}>
                                                                {txn.credit > 0 ? formatCurrency(txn.credit) : '-'}
                                                            </TableCell>
                                                            <TableCell className={`text-right font-medium ${txn.balance > 0 ? 'text-red-500' : isDark ? 'text-green-400' : 'text-green-600'}`}>
                                                                {formatCurrency(txn.balance)}
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><BarChart3 className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No transactions for selected period</p></div>}
                                    </div>
                                </TabsContent>

                                {/* Estimates Tab */}
                                <TabsContent value="estimates">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {estimates.length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Estimate #</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Expiry</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {estimates.map((est) => (
                                                        <TableRow key={est.id} className={`${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`}>
                                                            <TableCell className={`font-medium cursor-pointer ${isDark ? 'text-white' : ''}`} onClick={() => router.push(`/estimates/${est.id}`)}>{est.estimateNumber}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(est.estimateDate || est.createdAt)}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{est.expiryDate ? formatDate(est.expiryDate) : '-'}</TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className={est.status === 'accepted' ? 'border-green-500 text-green-500' : est.status === 'sent' ? 'border-blue-500 text-blue-500' : isDark ? 'border-[#3d4148]' : ''}>
                                                                    {est.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(est.total || est.totalAmount)}</TableCell>
                                                            <TableCell className="text-right">
                                                                <div className="flex items-center justify-end gap-1">
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className={`h-8 px-2 text-green-600 hover:text-green-700 hover:bg-green-50 ${isDark ? 'hover:bg-green-900/20' : ''}`}
                                                                        onClick={async (e) => {
                                                                            e.stopPropagation();
                                                                            try {
                                                                                const res = await estimateApi.convertToInvoice(est.id);
                                                                                toast({ title: "Success", description: "Estimate converted to invoice!" });
                                                                                router.push(`/invoices/${res.data?.invoice?.id || res.data?.id}`);
                                                                            } catch (err: any) {
                                                                                toast({ title: "Error", description: err?.response?.data?.message || "Failed to convert", variant: "destructive" });
                                                                            }
                                                                        }}
                                                                        title="Convert to Invoice"
                                                                    >
                                                                        <FileText className="w-4 h-4" />
                                                                    </Button>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className={`h-8 px-2 ${isDark ? 'hover:bg-[#3d4148]' : ''}`}
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            router.push(`/estimates/edit/${est.id}`);
                                                                        }}
                                                                        title="Edit"
                                                                    >
                                                                        <FileSignature className="w-4 h-4" />
                                                                    </Button>
                                                                    <Button
                                                                        variant="ghost"
                                                                        size="sm"
                                                                        className={`h-8 px-2 text-red-600 hover:text-red-700 hover:bg-red-50 ${isDark ? 'hover:bg-red-900/20' : ''}`}
                                                                        onClick={async (e) => {
                                                                            e.stopPropagation();
                                                                            if (!window.confirm("Delete this estimate?")) return;
                                                                            try {
                                                                                await estimateApi.delete(est.id);
                                                                                toast({ title: "Deleted", description: "Estimate deleted successfully" });
                                                                                setEstimates(prev => prev.filter(e => e.id !== est.id));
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
                                        ) : <div className="p-8 text-center"><FileCheck className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No estimates</p><Button size="sm" className="mt-3" onClick={() => router.push(`/estimates/new?customer=${customerId}`)}><Plus className="w-4 h-4 mr-1.5" />Create Estimate</Button></div>}
                                    </div>
                                </TabsContent>

                                {/* Credit Notes Tab */}
                                <TabsContent value="credit-notes">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {creditNotes.length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Credit Note #</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Balance</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {creditNotes.map((cn) => (
                                                        <TableRow key={cn.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`} onClick={() => router.push(`/credit-notes/${cn.id}`)}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{cn.creditNoteNumber}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(cn.creditNoteDate || cn.createdAt)}</TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className={cn.status === 'applied' ? 'border-green-500 text-green-500' : cn.status === 'open' ? 'border-blue-500 text-blue-500' : isDark ? 'border-[#3d4148]' : ''}>
                                                                    {cn.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(cn.total || cn.totalAmount)}</TableCell>
                                                            <TableCell className={`text-right font-medium ${isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(cn.balance || cn.remainingBalance || 0)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><FileMinus className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No credit notes</p><Button size="sm" className="mt-3" onClick={() => router.push(`/credit-notes/new?customer=${customerId}`)}><Plus className="w-4 h-4 mr-1.5" />Create Credit Note</Button></div>}
                                    </div>
                                </TabsContent>

                                {/* Recurring Invoices Tab */}
                                <TabsContent value="recurring">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {recurringInvoices.length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Profile Name</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Frequency</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Next Invoice</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {recurringInvoices.map((ri) => (
                                                        <TableRow key={ri.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`} onClick={() => router.push(`/recurring-invoices/${ri.id}`)}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{ri.profileName || ri.name || `Recurring #${ri.id.slice(-6)}`}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{ri.frequency || ri.repeatEvery}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{ri.nextInvoiceDate ? formatDate(ri.nextInvoiceDate) : '-'}</TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className={ri.status === 'active' ? 'border-green-500 text-green-500' : ri.status === 'paused' ? 'border-yellow-500 text-yellow-500' : isDark ? 'border-[#3d4148]' : ''}>
                                                                    {ri.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(ri.total || ri.totalAmount)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><Repeat className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No recurring invoices</p><Button size="sm" className="mt-3" onClick={() => router.push(`/recurring-invoices/new?customer=${customerId}`)}><Plus className="w-4 h-4 mr-1.5" />Create Recurring Invoice</Button></div>}
                                    </div>
                                </TabsContent>

                                {/* Sales Orders Tab */}
                                <TabsContent value="sales-orders">
                                    <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        {salesOrders.length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Order #</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Shipment Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {salesOrders.map((so) => (
                                                        <TableRow key={so.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`} onClick={() => router.push(`/sales-orders/${so.id}`)}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{so.orderNumber}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(so.orderDate || so.createdAt)}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{so.expectedDelivery ? formatDate(so.expectedDelivery) : '-'}</TableCell>
                                                            <TableCell>
                                                                <Badge variant="outline" className={so.status === 'Confirmed' ? 'border-green-500 text-green-500' : so.status === 'Draft' ? 'border-gray-500 text-gray-500' : so.status === 'Completed' ? 'border-blue-500 text-blue-500' : isDark ? 'border-[#3d4148]' : ''}>
                                                                    {so.status}
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(so.totalAmount)}</TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : <div className="p-8 text-center"><ShoppingBag className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No sales orders</p><Button size="sm" className="mt-3" onClick={() => router.push(`/sales-orders/new?customer=${customerId}`)}><Plus className="w-4 h-4 mr-1.5" />Create Sales Order</Button></div>}
                                    </div>
                                </TabsContent>

                                <TabsContent value="portal">
                                    <div className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <div className="flex items-center justify-between mb-6">
                                            <div>
                                                <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Customer Portal Access</h3>
                                                <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                    Allow this customer to log in and view their invoices, payments, and statements
                                                </p>
                                            </div>
                                            {!portalAccess && (
                                                <Button size="sm" onClick={() => { setPortalForm({ email: customer?.email || '', password: '' }); setPortalDialogOpen(true); }}>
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

                                                <div className={`p-4 rounded-lg border ${isDark ? 'border-blue-500/30 bg-blue-500/10' : 'border-blue-200 bg-blue-50'}`}>
                                                    <p className={`text-sm ${isDark ? 'text-blue-300' : 'text-blue-700'}`}>
                                                        <strong>Portal URL:</strong> {typeof window !== 'undefined' ? window.location.origin : ''}/portal/login
                                                    </p>
                                                    <p className={`text-xs mt-1 ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>
                                                        Customer will need the Company ID: <code className="px-1 py-0.5 rounded bg-blue-200/20">{activeCompany?.id}</code>
                                                    </p>
                                                </div>

                                                <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                    <p>• Customer can view their invoices, payments, and statements</p>
                                                    <p>• Total logins: {portalAccess.loginCount || 0}</p>
                                                </div>

                                                {/* Payment Permission Toggle */}
                                                <div className={`mt-4 p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-3">
                                                            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${portalAccess.allowOnlinePayments ? 'bg-green-500/20' : 'bg-gray-500/20'}`}>
                                                                <Wallet className={`w-5 h-5 ${portalAccess.allowOnlinePayments ? 'text-green-500' : 'text-gray-500'}`} />
                                                            </div>
                                                            <div>
                                                                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Allow Online Payments</p>
                                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                    Customer can pay invoices online via portal
                                                                </p>
                                                            </div>
                                                        </div>
                                                        <div className="flex items-center gap-2">
                                                            {paymentToggleLoading && <Loader2 className="w-4 h-4 animate-spin text-blue-500" />}
                                                            <Switch
                                                                checked={portalAccess.allowOnlinePayments || false}
                                                                onCheckedChange={handleTogglePaymentPermission}
                                                                disabled={paymentToggleLoading}
                                                            />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        ) : (
                                            <div className="text-center py-8">
                                                <Key className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Portal access not enabled</p>
                                                <p className={`text-sm mt-1 mb-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    Enable portal access to let this customer view their invoices online
                                                </p>
                                                <Button onClick={() => { setPortalForm({ email: customer?.email || '', password: '' }); setPortalDialogOpen(true); }}>
                                                    <Key className="w-4 h-4 mr-1.5" /> Enable Portal Access
                                                </Button>
                                            </div>
                                        )}

                                        <div className={`mt-8 pt-8 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                            <h3 className={`font-semibold mb-6 flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                <Globe className="w-5 h-5 text-blue-500" />
                                                Communication Preferences
                                            </h3>

                                            <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                                                <div className="flex items-center justify-between">
                                                    <div>
                                                        <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Preferred Voice Language</p>
                                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                            Selected language for automated voice reminders
                                                        </p>
                                                    </div>
                                                    <div className="w-48 flex items-center gap-2">
                                                        {updatingLanguage && <Loader2 className="w-4 h-4 animate-spin text-blue-500" />}
                                                        <Select
                                                            value={customer?.preferredLanguage || 'en-IN'}
                                                            onValueChange={handleUpdateLanguage}
                                                            disabled={updatingLanguage}
                                                        >
                                                            <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#3d4148]' : 'bg-white'}>
                                                                <SelectValue placeholder="Select Language" />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                <SelectItem value="en-IN">English (India)</SelectItem>
                                                                <SelectItem value="hi-IN">Hindi</SelectItem>
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className={`mt-4 p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                                                <div className="flex items-center justify-between">
                                                    <div className="flex items-center gap-3">
                                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${customer?.whatsappEnabled ? 'bg-green-500/20' : 'bg-gray-500/20'}`}>
                                                            <MessageCircle className={`w-5 h-5 ${customer?.whatsappEnabled ? 'text-green-500' : 'text-gray-500'}`} />
                                                        </div>
                                                        <div>
                                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>WhatsApp Notifications</p>
                                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                Receive invoice reminders and payment confirmations via WhatsApp
                                                            </p>
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        {updatingWhatsApp && <Loader2 className="w-4 h-4 animate-spin text-green-500" />}
                                                        <Switch
                                                            checked={customer?.whatsappEnabled || false}
                                                            onCheckedChange={handleToggleWhatsApp}
                                                            disabled={updatingWhatsApp}
                                                        />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </TabsContent>
                            </Tabs>
                        </div>
                    ) : (
                        <div className="flex items-center justify-center h-full">
                            <div className="text-center">
                                <User className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Customer not found</p>
                            </div>
                        </div>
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
                                placeholder="customer@example.com"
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
                                Share this password with the customer securely
                            </p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setPortalDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>
                            Cancel
                        </Button>
                        <Button onClick={handleCreatePortalAccess} disabled={portalLoading}>
                            {portalLoading ? 'Creating...' : 'Create Access'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
