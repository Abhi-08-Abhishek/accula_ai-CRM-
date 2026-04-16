'use client';

import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { usePermissions } from '@/hooks/usePermissions';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge } from '@/components/ui/badge';
import {
    Plus, RefreshCw, Building2, Calendar, Repeat, Play, Pause,
    Trash2, Edit, ChevronRight, Clock, FileText, Users, DollarSign
} from 'lucide-react';
import { recurringInvoiceApi, customerApi, itemApi } from '@/lib/api-client';
import { AlertCircle } from 'lucide-react';
import { cn } from '@/lib/utils';

interface RecurringInvoice {
    id: string;
    profileName: string;
    frequency: string;
    intervalCount: number;
    startDate: string;
    endDate?: string;
    paymentTermsDays: number;
    nextGenerateAt: string;
    lastGeneratedAt?: string;
    status: string;
    totalAmount: number;
    generatedCount: number;
    maxOccurrences?: number;
    notes?: string;
    customer: { id: string; name: string; email?: string };
    items: any[];
    _count?: { generatedInvoices: number };
}

interface Customer {
    id: string;
    name: string;
    email?: string;
}

interface Item {
    id: string;
    title: string;
    rate: number;
    gstRate: number;
}

export default function RecurringInvoicesPage() {
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { can } = usePermissions();
    const router = useRouter();
    const { toast } = useToast();

    const [recurringInvoices, setRecurringInvoices] = useState<RecurringInvoice[]>([]);
    const [loading, setLoading] = useState(true);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingItem, setEditingItem] = useState<RecurringInvoice | null>(null);
    const [submitting, setSubmitting] = useState(false);
    const [customers, setCustomers] = useState<Customer[]>([]);
    const [products, setProducts] = useState<Item[]>([]);
    const [filterStatus, setFilterStatus] = useState('all');

    // No validation logic here per user request
    // const { validate, getError, clearErrors } = useFormValidation({ schema: createRecurringInvoiceSchema });

    const [formData, setFormData] = useState({
        profileName: '',
        customerId: '',
        frequency: 'Monthly',
        intervalCount: '1',
        startDate: '',
        endDate: '',
        paymentTermsDays: '30',
        maxOccurrences: '',
        notes: '',
        items: [{ itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }],
        // ===== Transport Details =====
        vehicleNumber: '',
        driverName: '',
        driverLicense: '',
        driverMobile: '',
        truckOwner: '',
        engineNumber: '',
        chassisNumber: '',
        transporterName: '',
        transporterPhone: '',
        biltyNumber: '',
        saleOrderNumber: '',
        reverseCharge: false,
        salesPersonName: '',
        // ===== Shipping Address =====
        shippingName: '',
        shippingAddress: '',
        shippingCity: '',
        shippingState: '',
        shippingPincode: '',
        shippingGstin: '',
        shippingPhone: '',
    });

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [user, employee, authLoading]);

    useEffect(() => {
        if (employee && !can('invoice', 'view')) {
            toast({ title: 'Access Denied', variant: 'destructive' });
            router.push('/dashboard');
        }
    }, [employee, can]);

    const fetchData = async () => {
        if (!activeCompany) return;
        setLoading(true);

        // Fetch each data source independently to prevent cascade failures
        try {
            const recurringRes = await recurringInvoiceApi.getAll();
            setRecurringInvoices(recurringRes.data?.recurringInvoices || []);
        } catch (err) {
            console.error('Failed to fetch recurring invoices', err);
        }

        try {
            const customersRes = await customerApi.getAll();
            const customersList = customersRes.data?.customers || customersRes.data || [];
            setCustomers(customersList);
        } catch (err) {
            console.error('Failed to fetch customers', err);
        }

        try {
            const productsRes = await itemApi.getAll();
            setProducts(productsRes.data?.items || []);
        } catch (err) {
            console.error('Failed to fetch products', err);
        }

        setLoading(false);
    };

    useEffect(() => {
        if ((user || employee) && activeCompany) fetchData();
    }, [user, employee, activeCompany]);

    const handleCreate = () => {
        setEditingItem(null);
        const tomorrow = new Date();
        tomorrow.setDate(tomorrow.getDate() + 1);
        setFormData({
            profileName: '',
            customerId: '',
            frequency: 'Monthly',
            intervalCount: '1',
            startDate: tomorrow.toISOString().split('T')[0],
            endDate: '',
            paymentTermsDays: '30',
            maxOccurrences: '',
            notes: '',
            items: [{ itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }],
            // ===== Transport Details =====
            vehicleNumber: '',
            driverName: '',
            driverLicense: '',
            driverMobile: '',
            truckOwner: '',
            engineNumber: '',
            chassisNumber: '',
            transporterName: '',
            transporterPhone: '',
            biltyNumber: '',
            saleOrderNumber: '',
            reverseCharge: false,
            salesPersonName: '',
            // ===== Shipping Address =====
            shippingName: '',
            shippingAddress: '',
            shippingCity: '',
            shippingState: '',
            shippingPincode: '',
            shippingGstin: '',
            shippingPhone: '',
        });
        setDialogOpen(true);
    };

    const handleAddItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }]
        });
    };

    const handleRemoveItem = (index: number) => {
        const newItems = formData.items.filter((_, i) => i !== index);
        setFormData({ ...formData, items: newItems.length ? newItems : [{ itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }] });
    };

    const handleItemChange = (index: number, field: string, value: string) => {
        const newItems = [...formData.items];
        newItems[index] = { ...newItems[index], [field]: value };

        // If product selected, auto-fill details
        if (field === 'itemId' && value) {
            const product = products.find(p => p.id === value);
            if (product) {
                newItems[index].title = product.title;
                newItems[index].rate = String(product.rate);
                newItems[index].gstRate = String(product.gstRate ?? 0);
                (newItems[index] as any).unit = (product as any).unit || 'pcs';
                (newItems[index] as any).hsnCode = (product as any).hsnCode || '';
            }
        }
        setFormData({ ...formData, items: newItems });
    };

    const totals = useMemo(() => {
        let subtotal = 0;
        let totalGst = 0;
        let totalDiscount = 0;
        formData.items.forEach(item => {
            const qty = parseFloat(item.quantity) || 0;
            const rate = parseFloat(item.rate) || 0;
            const gst = parseFloat(item.gstRate) || 0;
            const disco = parseFloat((item as any).discount) || 0;
            const amount = qty * rate;
            subtotal += amount;
            totalDiscount += disco;
            totalGst += (amount - disco) * (gst / 100);
        });
        return { subtotal, totalGst, totalDiscount, total: subtotal - totalDiscount + totalGst };
    }, [formData.items]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        // Prepare data for validation
        const validItems = formData.items.filter(i => i.title);
        const dataToValidate = { ...formData, items: validItems };

        // No validation logic here per user request


        // Fallback: basic checks
        if (!formData.customerId || !formData.profileName || !formData.startDate) {
            toast({ title: 'Error', description: 'Customer, profile name, and start date are required', variant: 'destructive' });
            return;
        }

        if (!validItems.length) {
            toast({ title: 'Error', description: 'At least one item with a name is required', variant: 'destructive' });
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                customerId: formData.customerId,
                profileName: formData.profileName,
                frequency: formData.frequency,
                intervalCount: parseInt(formData.intervalCount) || 1,
                startDate: formData.startDate,
                endDate: formData.endDate || undefined,
                paymentTermsDays: parseInt(formData.paymentTermsDays) || 30,
                maxOccurrences: formData.maxOccurrences ? parseInt(formData.maxOccurrences) : undefined,
                notes: formData.notes || undefined,
                items: validItems.map(i => ({
                    itemId: i.itemId || undefined,
                    title: i.title,
                    description: i.description || '',
                    quantity: parseFloat(i.quantity) || 1,
                    rate: parseFloat(i.rate) || 0,
                    gstRate: parseFloat(i.gstRate) || 0,
                    unit: i.unit || 'pcs',
                    hsnCode: i.hsnCode || undefined,
                    discount: parseFloat((i as any).discount) || 0,
                })),
                // ===== Transport Details =====
                vehicleNumber: formData.vehicleNumber || undefined,
                driverName: formData.driverName || undefined,
                driverLicense: formData.driverLicense || undefined,
                driverMobile: formData.driverMobile || undefined,
                truckOwner: formData.truckOwner || undefined,
                engineNumber: formData.engineNumber || undefined,
                chassisNumber: formData.chassisNumber || undefined,
                transporterName: formData.transporterName || undefined,
                transporterPhone: formData.transporterPhone || undefined,
                biltyNumber: formData.biltyNumber || undefined,
                saleOrderNumber: formData.saleOrderNumber || undefined,
                reverseCharge: formData.reverseCharge,
                salesPersonName: formData.salesPersonName || undefined,
                // ===== Shipping Address =====
                shippingName: formData.shippingName || undefined,
                shippingAddress: formData.shippingAddress || undefined,
                shippingCity: formData.shippingCity || undefined,
                shippingState: formData.shippingState || undefined,
                shippingPincode: formData.shippingPincode || undefined,
                shippingGstin: formData.shippingGstin || undefined,
                shippingPhone: formData.shippingPhone || undefined,
            };

            if (editingItem) {
                await recurringInvoiceApi.update(editingItem.id, payload);
                toast({ title: 'Updated successfully' });
            } else {
                await recurringInvoiceApi.create(payload);
                toast({ title: 'Recurring invoice created' });
            }
            setDialogOpen(false);
            fetchData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally {
            setSubmitting(false);
        }
    };

    const handleToggle = async (id: string, currentStatus: string) => {
        const action = currentStatus === 'Active' ? 'pause' : 'resume';
        try {
            await recurringInvoiceApi.toggle(id, action);
            toast({ title: `Recurring invoice ${action === 'pause' ? 'paused' : 'resumed'}` });
            fetchData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleGenerateNow = async (id: string) => {
        try {
            const res = await recurringInvoiceApi.generateNow(id);
            toast({ title: 'Invoice generated', description: `Invoice ${res.data?.invoice?.invoiceNumber} created` });
            fetchData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to generate invoice', variant: 'destructive' });
        }
    };

    const handleEdit = (invoice: RecurringInvoice) => {
        setEditingItem(invoice);
        setFormData({
            profileName: invoice.profileName || '',
            customerId: invoice.customer?.id || '',
            frequency: invoice.frequency || 'Monthly',
            intervalCount: String(invoice.intervalCount || 1),
            startDate: invoice.startDate ? new Date(invoice.startDate).toISOString().split('T')[0] : '',
            endDate: invoice.endDate ? new Date(invoice.endDate).toISOString().split('T')[0] : '',
            paymentTermsDays: String(invoice.paymentTermsDays || '30'),
            maxOccurrences: invoice.maxOccurrences ? String(invoice.maxOccurrences) : '',
            notes: invoice.notes || '',
            items: invoice.items?.map(i => ({
                itemId: i.item?.id || '',
                title: i.item?.title || i.title || '',
                description: i.description || '',
                quantity: String(i.quantity || 1),
                rate: String(i.rate || 0),
                gstRate: String(i.gstRate ?? 0),
                unit: i.unit || 'pcs',
                hsnCode: i.hsnCode || '',
                discount: String((i as any).discount || 0),
            })) || [],
            // ===== Transport Details =====
            vehicleNumber: (invoice as any).vehicleNumber || '',
            driverName: (invoice as any).driverName || '',
            driverLicense: (invoice as any).driverLicense || '',
            driverMobile: (invoice as any).driverMobile || '',
            truckOwner: (invoice as any).truckOwner || '',
            engineNumber: (invoice as any).engineNumber || '',
            chassisNumber: (invoice as any).chassisNumber || '',
            transporterName: (invoice as any).transporterName || '',
            transporterPhone: (invoice as any).transporterPhone || '',
            biltyNumber: (invoice as any).biltyNumber || '',
            saleOrderNumber: (invoice as any).saleOrderNumber || '',
            reverseCharge: (invoice as any).reverseCharge || false,
            salesPersonName: (invoice as any).salesPersonName || '',
            // ===== Shipping Address =====
            shippingName: (invoice as any).shippingName || '',
            shippingAddress: (invoice as any).shippingAddress || '',
            shippingCity: (invoice as any).shippingCity || '',
            shippingState: (invoice as any).shippingState || '',
            shippingPincode: (invoice as any).shippingPincode || '',
            shippingGstin: (invoice as any).shippingGstin || '',
            shippingPhone: (invoice as any).shippingPhone || '',
        });
        setDialogOpen(true);
    };



    const handleDelete = async (id: string) => {
        if (!confirm('Delete this recurring invoice profile?')) return;
        try {
            await recurringInvoiceApi.delete(id);
            toast({ title: 'Deleted' });
            fetchData();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const formatDate = (date: string) => {
        return new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'Active': return isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700';
            case 'Paused': return isDark ? 'bg-yellow-500/20 text-yellow-400' : 'bg-yellow-100 text-yellow-700';
            case 'Completed': return isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700';
            case 'Cancelled': return isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700';
            default: return isDark ? 'bg-gray-500/20 text-gray-400' : 'bg-gray-100 text-gray-700';
        }
    };

    const getFrequencyLabel = (freq: string, interval: number) => {
        if (interval === 1) return freq;
        return `Every ${interval} ${freq === 'Weekly' ? 'weeks' : freq === 'Monthly' ? 'months' : freq === 'Yearly' ? 'years' : freq.toLowerCase()}`;
    };

    const filteredInvoices = recurringInvoices.filter(inv =>
        filterStatus === 'all' || inv.status === filterStatus
    );

    // Stats
    const activeCount = recurringInvoices.filter(i => i.status === 'Active').length;
    const totalMonthly = recurringInvoices
        .filter(i => i.status === 'Active')
        .reduce((sum, i) => {
            let multiplier = 1;
            if (i.frequency === 'Weekly') multiplier = 4.33;
            else if (i.frequency === 'Quarterly') multiplier = 0.33;
            else if (i.frequency === 'Yearly') multiplier = 0.083;
            return sum + (i.totalAmount * multiplier);
        }, 0);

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
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            <Repeat className="w-5 h-5 inline mr-2" />
                            Recurring Invoices
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={fetchData} disabled={loading} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
                        </Button>
                        <ThemeToggle /><CompanySwitcher />
                        {can('invoice', 'create') && (
                            <Button onClick={handleCreate} size="sm" className="bg-blue-600 hover:bg-blue-700">
                                <Plus className="h-4 w-4 mr-1.5" /> New Profile
                            </Button>
                        )}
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
                    ) : (
                        <div className="space-y-6 max-w-6xl">
                            {/* Stats */}
                            <div className="grid grid-cols-4 gap-4">
                                <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between mb-1">
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Profiles</p>
                                        <Repeat className="w-4 h-4 text-blue-500" />
                                    </div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{recurringInvoices.length}</p>
                                </div>
                                <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between mb-1">
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Active</p>
                                        <Play className="w-4 h-4 text-green-500" />
                                    </div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>{activeCount}</p>
                                </div>
                                <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between mb-1">
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Est. Monthly</p>
                                        <DollarSign className="w-4 h-4 text-emerald-500" />
                                    </div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>{formatCurrency(totalMonthly)}</p>
                                </div>
                                <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between mb-1">
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Customers</p>
                                        <Users className="w-4 h-4 text-purple-500" />
                                    </div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        {customers.length}
                                    </p>
                                </div>
                            </div>

                            {/* Filters */}
                            <div className={`flex gap-2 p-3 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                {['all', 'Active', 'Paused', 'Completed'].map(status => (
                                    <button
                                        key={status}
                                        onClick={() => setFilterStatus(status)}
                                        className={`px-3 py-1.5 rounded-lg text-sm transition-colors ${filterStatus === status
                                            ? 'bg-blue-600 text-white'
                                            : isDark ? 'text-gray-400 hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-gray-100'
                                            }`}
                                    >
                                        {status === 'all' ? 'All' : status}
                                    </button>
                                ))}
                            </div>

                            {/* Table */}
                            <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                {filteredInvoices.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Profile</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Customer</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Frequency</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Next Invoice</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                <TableHead className={`text-center ${isDark ? 'text-gray-400' : ''}`}>Status</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredInvoices.map(inv => (
                                                <TableRow key={inv.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                    <TableCell>
                                                        <div>
                                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{inv.profileName}</p>
                                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                {inv.generatedCount} invoices generated
                                                                {inv.maxOccurrences && ` / ${inv.maxOccurrences} max`}
                                                            </p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>{inv.customer?.name}</p>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-1.5">
                                                            <Calendar className={`w-3.5 h-3.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                            <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                                {getFrequencyLabel(inv.frequency, inv.intervalCount)}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-1.5">
                                                            <Clock className={`w-3.5 h-3.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                            <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                                {inv.nextGenerateAt ? formatDate(inv.nextGenerateAt) : '-'}
                                                            </span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {formatCurrency(inv.totalAmount)}
                                                    </TableCell>
                                                    <TableCell className="text-center">
                                                        <Badge className={getStatusColor(inv.status)}>{inv.status}</Badge>
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end gap-1">
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleEdit(inv)}
                                                                className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                                                title="Edit Profile"
                                                            >
                                                                <Edit className="w-4 h-4 text-blue-500" />
                                                            </Button>
                                                            {inv.status === 'Active' && (
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => handleGenerateNow(inv.id)}
                                                                    className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                                                    title="Generate invoice now"
                                                                >
                                                                    <FileText className="w-4 h-4 text-purple-500" />
                                                                </Button>
                                                            )}
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleToggle(inv.id, inv.status)}
                                                                className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                                                title={inv.status === 'Active' ? 'Pause' : 'Resume'}
                                                            >
                                                                {inv.status === 'Active' ? (
                                                                    <Pause className="w-4 h-4 text-yellow-500" />
                                                                ) : (
                                                                    <Play className="w-4 h-4 text-green-500" />
                                                                )}
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleDelete(inv.id)}
                                                                className={isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'}
                                                            >
                                                                <Trash2 className="w-4 h-4 text-red-500" />
                                                            </Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <div className="p-12 text-center">
                                        <Repeat className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        <p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>No recurring invoices</p>
                                        <p className={`text-sm mb-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            Create a profile to auto-generate invoices on a schedule
                                        </p>
                                        {can('invoice', 'create') && (
                                            <Button onClick={handleCreate} size="sm">
                                                <Plus className="w-4 h-4 mr-1.5" /> New Profile
                                            </Button>
                                        )}
                                    </div>
                                )}
                            </div>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />

            {/* Create/Edit Dialog */}
            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className={`max-w-2xl max-h-[90vh] overflow-y-auto ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>
                            {editingItem ? 'Edit' : 'Create'} Recurring Invoice
                        </DialogTitle>
                    </DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Profile Name *</Label>
                                <Input
                                    value={formData.profileName}
                                    onChange={(e) => setFormData({ ...formData, profileName: e.target.value })}
                                    placeholder="e.g., Monthly Retainer - ABC Corp"
                                    required
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Customer *</Label>
                                <Select value={formData.customerId} onValueChange={(val) => setFormData({ ...formData, customerId: val })}>
                                    <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                        <SelectValue placeholder="Select customer" />
                                    </SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                        {customers.map(c => (
                                            <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Frequency</Label>
                                <Select value={formData.frequency} onValueChange={(val) => setFormData({ ...formData, frequency: val })}>
                                    <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                        <SelectItem value="Weekly">Weekly</SelectItem>
                                        <SelectItem value="Monthly">Monthly</SelectItem>
                                        <SelectItem value="Quarterly">Quarterly</SelectItem>
                                        <SelectItem value="Yearly">Yearly</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Every X intervals</Label>
                                <Input
                                    type="number"
                                    step="any"
                                    min={1}
                                    value={formData.intervalCount}
                                    onChange={(e) => setFormData({ ...formData, intervalCount: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Payment Terms (Days)</Label>
                                <Input
                                    type="number"
                                    step="any"
                                    min={0}
                                    value={formData.paymentTermsDays}
                                    onChange={(e) => setFormData({ ...formData, paymentTermsDays: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                        </div>

                        <div className="grid grid-cols-3 gap-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Start Date *</Label>
                                <Input
                                    type="date"
                                    value={formData.startDate}
                                    onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                    required
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>End Date (optional)</Label>
                                <Input
                                    type="date"
                                    value={formData.endDate}
                                    onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Max Occurrences</Label>
                                <Input
                                    type="number"
                                    step="any"
                                    min={1}
                                    placeholder="Unlimited"
                                    value={formData.maxOccurrences}
                                    onChange={(e) => setFormData({ ...formData, maxOccurrences: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                        </div>

                        {/* Shipping Address */}
                        <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136]/50 border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                            <h4 className={`text-sm font-semibold mb-3 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Shipping Address (Optional)</h4>
                            <div className="grid grid-cols-2 gap-3">
                                <div className="col-span-1">
                                    <Label className="text-xs">Shipping Name</Label>
                                    <Input
                                        placeholder="Receiver Name"
                                        value={formData.shippingName}
                                        onChange={(e) => setFormData({ ...formData, shippingName: e.target.value })}
                                        className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs">Phone</Label>
                                    <Input
                                        placeholder="Phone"
                                        value={formData.shippingPhone}
                                        onChange={(e) => setFormData({ ...formData, shippingPhone: e.target.value })}
                                        className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                    />
                                </div>
                                <div className="col-span-2">
                                    <Label className="text-xs">Address</Label>
                                    <Input
                                        placeholder="Address"
                                        value={formData.shippingAddress}
                                        onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })}
                                        className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs">City & State</Label>
                                    <div className="flex gap-2">
                                        <Input
                                            placeholder="City"
                                            value={formData.shippingCity}
                                            onChange={(e) => setFormData({ ...formData, shippingCity: e.target.value })}
                                            className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                        />
                                        <Input
                                            placeholder="State"
                                            value={formData.shippingState}
                                            onChange={(e) => setFormData({ ...formData, shippingState: e.target.value })}
                                            className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <Label className="text-xs">Pincode & GSTIN</Label>
                                    <div className="flex gap-2">
                                        <Input
                                            placeholder="Pincode"
                                            value={formData.shippingPincode}
                                            onChange={(e) => setFormData({ ...formData, shippingPincode: e.target.value })}
                                            className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                        />
                                        <Input
                                            placeholder="GSTIN"
                                            value={formData.shippingGstin}
                                            onChange={(e) => setFormData({ ...formData, shippingGstin: e.target.value })}
                                            className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                        />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Transport Details */}
                        <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136]/50 border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                            <h4 className={`text-sm font-semibold mb-3 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Transport Details</h4>
                            <div className="grid grid-cols-2 gap-3">
                                <div>
                                    <Label className="text-xs">Vehicle Number</Label>
                                    <Input
                                        placeholder="Vehicle No"
                                        value={formData.vehicleNumber}
                                        onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })}
                                        className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                    />
                                </div>
                                <div>
                                    <Label className="text-xs">Driver Name</Label>
                                    <Input
                                        placeholder="Driver Name"
                                        value={formData.driverName}
                                        onChange={(e) => setFormData({ ...formData, driverName: e.target.value })}
                                        className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                    />
                                </div>
                                <div className="col-span-1">
                                    <Label className="text-xs">Transporter Name</Label>
                                    <Input
                                        placeholder="Transporter"
                                        value={formData.transporterName}
                                        onChange={(e) => setFormData({ ...formData, transporterName: e.target.value })}
                                        className={`h-8 text-xs ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                    />
                                </div>
                                <div className="flex items-center space-x-2 mt-4">
                                    <input
                                        type="checkbox"
                                        id="reverseChargeRec"
                                        checked={formData.reverseCharge}
                                        onChange={(e) => setFormData({ ...formData, reverseCharge: e.target.checked })}
                                        className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                    />
                                    <Label htmlFor="reverseChargeRec" className="text-xs">Reverse Charge</Label>
                                </div>
                            </div>
                        </div>

                        {/* Items */}
                        <div>
                            <div className="flex items-center justify-between mb-2">
                                <Label className={isDark ? 'text-gray-300' : ''}>Invoice Items</Label>
                                <Button type="button" variant="outline" size="sm" onClick={handleAddItem} className={isDark ? 'border-[#3d4148]' : ''}>
                                    <Plus className="w-3 h-3 mr-1" /> Add Item
                                </Button>
                            </div>
                            <div className="flex gap-2 mb-1 px-3">
                                <span className={`w-[140px] text-[10px] font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Product</span>
                                <span className={`flex-1 text-[10px] font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Description / Title</span>
                                <span className={`w-[70px] text-[10px] font-medium uppercase tracking-wider text-center ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Qty</span>
                                <span className={`w-[90px] text-[10px] font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Rate</span>
                                <span className={`w-[80px] text-[10px] font-medium uppercase tracking-wider text-center ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Discount</span>
                                {activeCompany?.enableGst !== false && (
                                    <>
                                        <span className={`w-[60px] text-[10px] font-medium uppercase tracking-wider text-center ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>GST%</span>
                                        <span className={`w-[80px] text-[10px] font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>HSN</span>
                                    </>
                                )}
                                <div className="w-8" />
                            </div>
                            <div className="space-y-2">
                                {formData.items.map((item, index) => (
                                    <div key={index} className={`p-3 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                                        <div className="flex gap-2 items-center">
                                            <div className="w-[140px] flex-shrink-0">
                                                <Select value={item.itemId} onValueChange={(val) => handleItemChange(index, 'itemId', val)}>
                                                    <SelectTrigger className={`text-xs h-9 ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}>
                                                        <SelectValue placeholder="Product" />
                                                    </SelectTrigger>
                                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                                        <SelectItem value="custom">Custom Item</SelectItem>
                                                        {products.map(p => (
                                                            <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="flex-1 min-w-[120px]">
                                                <Input
                                                    placeholder="Title"
                                                    value={item.title}
                                                    onChange={(e) => handleItemChange(index, 'title', e.target.value)}
                                                    className={`text-xs h-9 ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                                />
                                            </div>
                                            <div className="w-[70px] flex-shrink-0">
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    placeholder="Qty"
                                                    min={0}
                                                    value={item.quantity}
                                                    onChange={(e) => handleItemChange(index, 'quantity', e.target.value)}
                                                    className={`text-xs h-9 text-center ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                                />
                                            </div>
                                            <div className="w-[90px] flex-shrink-0">
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    placeholder="Rate"
                                                    value={item.rate}
                                                    onChange={(e) => handleItemChange(index, 'rate', e.target.value)}
                                                    className={`text-xs h-9 ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                                />
                                            </div>
                                            <div className="w-[80px] flex-shrink-0">
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    placeholder="Disc"
                                                    value={(item as any).discount}
                                                    onChange={(e) => handleItemChange(index, 'discount', e.target.value)}
                                                    className={`text-xs h-9 text-center ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                                />
                                            </div>
                                            {activeCompany?.enableGst !== false && (
                                                <>
                                                    <div className="w-[60px] flex-shrink-0">
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            placeholder="GST%"
                                                            value={item.gstRate}
                                                            onChange={(e) => handleItemChange(index, 'gstRate', e.target.value)}
                                                            className={`text-xs h-9 text-center ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                                        />
                                                    </div>
                                                    <div className="w-[80px] flex-shrink-0">
                                                        <Input
                                                            placeholder="HSN"
                                                            value={(item as any).hsnCode}
                                                            onChange={(e) => handleItemChange(index, 'hsnCode', e.target.value)}
                                                            className={`text-xs h-9 ${isDark ? 'bg-[#232629] border-[#3d4148]' : ''}`}
                                                        />
                                                    </div>
                                                </>
                                            )}
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleRemoveItem(index)}
                                                className="h-8 w-8 p-0 flex-shrink-0"
                                            >
                                                <Trash2 className="w-3.5 h-3.5 text-red-500" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Notes</Label>
                            <Textarea
                                value={formData.notes}
                                onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                placeholder="Optional notes to include on generated invoices"
                                rows={2}
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>

                        <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                            <div className="flex justify-between text-sm py-1">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Subtotal</span>
                                <span className={isDark ? 'text-white' : 'text-gray-900 font-medium'}>{formatCurrency(totals.subtotal)}</span>
                            </div>
                            <div className="flex justify-between text-sm py-1">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Discount</span>
                                <span className="text-red-500 font-medium">-{formatCurrency(totals.totalDiscount)}</span>
                            </div>
                            <div className="flex justify-between text-sm py-1 border-t border-dashed mt-1 pt-1">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Taxable Amount</span>
                                <span className={isDark ? 'text-white' : 'text-gray-900 font-medium'}>{formatCurrency(totals.subtotal - totals.totalDiscount)}</span>
                            </div>
                            {activeCompany?.enableGst !== false && (
                                <div className="flex justify-between text-sm py-1">
                                    <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Total Tax</span>
                                    <span className={isDark ? 'text-white' : 'text-gray-900 font-medium'}>{formatCurrency(totals.totalGst)}</span>
                                </div>
                            )}
                            <div className="flex justify-between font-bold text-base mt-2 pt-2 border-t border-gray-200">
                                <span className={isDark ? 'text-white' : 'text-gray-900'}>Total:</span>
                                <span className="text-blue-600">₹{totals.total.toLocaleString('en-IN', { maximumFractionDigits: 0 })}</span>
                            </div>
                        </div>

                        <DialogFooter>
                            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submitting}>
                                {submitting ? 'Saving...' : (editingItem ? 'Update' : 'Create Profile')}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}


