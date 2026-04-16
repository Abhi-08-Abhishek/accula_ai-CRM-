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
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { estimateApi, customerApi, itemApi, brokerApi } from '@/lib/api-client';
import { ArrowLeft, Plus, Trash2, Building2, Save, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface EstimateItem { id: string; title: string; quantity: number; rate: number; taxRate: number; amount: number; hsnCode?: string; unit?: string; discount?: number; }

export default function EditEstimatePage() {
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const estimateId = params.id as string;
    const [customers, setCustomers] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [brokers, setBrokers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        customerId: '', referenceNumber: '',
        date: new Date().toISOString().split('T')[0],
        expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        notes: '', terms: '', estimateNumber: '',
        // Shipping Address
        shippingName: '', shippingAddress: '', shippingCity: '', shippingState: '',
        shippingPincode: '', shippingGstin: '', shippingPhone: '',
        // Transport Details
        vehicleNumber: '', driverName: '', driverLicense: '', driverMobile: '',
        truckOwner: '', engineNumber: '', chassisNumber: '', transporterName: '',
        transporterPhone: '', biltyNumber: '', saleOrderNumber: '',
        reverseCharge: false, salesPersonName: '',
        brokerId: '', brokerage: 0, cd: 0,
    });

    const [items, setItems] = useState<EstimateItem[]>([{ id: '1', title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, discount: 0 }]);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany && estimateId) {
            fetchData();
        }
    }, [user, employee, activeCompany, estimateId]);

    const fetchData = async () => {
        setLoading(true);
        try {
            const [customersRes, productsRes, brokersRes, estimateRes] = await Promise.all([
                customerApi.getAll(),
                itemApi.getAll(),
                brokerApi.getAll(),
                estimateApi.getById(estimateId)
            ]);
            setCustomers(customersRes.data?.customers || []);
            setProducts(productsRes.data?.items || []);
            setBrokers(brokersRes.data?.brokers || []);

            const estimate = estimateRes.data?.estimate || estimateRes.data;
            if (estimate) {
                // Redirect if not in Draft status
                if (estimate.status?.toLowerCase() !== 'draft') {
                    toast({ title: 'Cannot Edit', description: 'Only draft estimates can be edited', variant: 'destructive' });
                    router.push(`/estimates/${estimateId}`);
                    return;
                }

                setFormData({
                    customerId: estimate.customerId || '',
                    referenceNumber: estimate.referenceNumber || '',
                    date: estimate.date ? estimate.date.split('T')[0] : new Date().toISOString().split('T')[0],
                    expiryDate: estimate.expiryDate ? estimate.expiryDate.split('T')[0] : '',
                    notes: estimate.notes || '',
                    terms: estimate.terms || '',
                    estimateNumber: estimate.estimateNumber || '',
                    // Shipping Address
                    shippingName: estimate.shippingName || '',
                    shippingAddress: estimate.shippingAddress || '',
                    shippingCity: estimate.shippingCity || '',
                    shippingState: estimate.shippingState || '',
                    shippingPincode: estimate.shippingPincode || '',
                    shippingGstin: estimate.shippingGstin || '',
                    shippingPhone: estimate.shippingPhone || '',
                    // Transport Details
                    vehicleNumber: estimate.vehicleNumber || '',
                    driverName: estimate.driverName || '',
                    driverLicense: estimate.driverLicense || '',
                    driverMobile: estimate.driverMobile || '',
                    truckOwner: estimate.truckOwner || '',
                    engineNumber: estimate.engineNumber || '',
                    chassisNumber: estimate.chassisNumber || '',
                    transporterName: estimate.transporterName || '',
                    transporterPhone: estimate.transporterPhone || '',
                    biltyNumber: estimate.biltyNumber || '',
                    saleOrderNumber: estimate.saleOrderNumber || '',
                    reverseCharge: !!estimate.reverseCharge,
                    salesPersonName: estimate.salesPersonName || '',
                    brokerId: estimate.brokerId || '',
                    brokerage: estimate.brokerage || 0,
                    cd: estimate.cd || 0,
                });

                if (estimate.items?.length > 0) {
                    setItems(estimate.items.map((item: any, index: number) => ({
                        id: String(index),
                        title: item.description || item.item?.title || '',
                        quantity: item.quantity || 1,
                        rate: item.rate || 0,
                        discount: item.discount || 0,
                        taxRate: item.taxRate ?? 0,
                        amount: ((item.quantity || 1) * (item.rate || 0) - (item.discount || 0)) * (1 + (item.taxRate ?? 0) / 100),
                        hsnCode: item.hsnCode || '',
                        unit: item.unit || 'pcs'
                    })));
                }
            }
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load estimate', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const addItem = () => setItems([...items, { id: String(Date.now()), title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, discount: 0 }]);

    const removeItem = (id: string) => { if (items.length > 1) setItems(items.filter(i => i.id !== id)); };

    const updateItem = (id: string, field: string, value: any) => {
        setItems(items.map(item => {
            if (item.id === id) {
                const updated = { ...item, [field]: value };
                const sub = updated.quantity * updated.rate;
                const disc = updated.discount || 0;
                updated.amount = (sub - disc) * (1 + updated.taxRate / 100);
                return updated;
            }
            return item;
        }));
    };

    const selectProduct = (id: string, productId: string) => {
        const product = products.find(p => p.id === productId);
        if (product) {
            setItems(items.map(item => {
                if (item.id === id) {
                    const rate = product.rate || 0;
                    const taxRate = product.gstRate ?? 0;
                    return { ...item, title: product.title, rate, taxRate, quantity: 1, discount: 0, amount: rate * (1 + taxRate / 100) };
                }
                return item;
            }));
        }
    };

    const totalDiscount = items.reduce((sum, i) => sum + (Number(i.discount) || 0), 0);
    const subtotal = items.reduce((sum, i) => sum + (i.quantity * i.rate), 0);
    const taxableAmount = subtotal - totalDiscount;
    const taxTotal = items.reduce((sum, i) => sum + (((i.quantity * i.rate) - (Number(i.discount) || 0)) * (i.taxRate || 0) / 100), 0);
    const grandTotal = taxableAmount + taxTotal;

    const handleSubmit = async (e: any) => {
        e.preventDefault();
        if (!formData.customerId) { toast({ title: 'Error', description: 'Select a customer', variant: 'destructive' }); return; }
        if (items.every(i => !i.title)) { toast({ title: 'Error', description: 'Add at least one item', variant: 'destructive' }); return; }

        setSubmitting(true);
        try {
            await estimateApi.update(estimateId, {
                customerId: formData.customerId,
                referenceNumber: formData.referenceNumber,
                date: formData.date,
                expiryDate: formData.expiryDate,
                notes: formData.notes,
                terms: formData.terms,
                // Shipping Address
                shippingName: formData.shippingName || undefined,
                shippingAddress: formData.shippingAddress || undefined,
                shippingCity: formData.shippingCity || undefined,
                shippingState: formData.shippingState || undefined,
                shippingPincode: formData.shippingPincode || undefined,
                shippingGstin: formData.shippingGstin || undefined,
                shippingPhone: formData.shippingPhone || undefined,
                // Transport Details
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
                brokerId: formData.brokerId && formData.brokerId !== 'none' ? formData.brokerId : undefined,
                brokerage: formData.brokerage || 0,
                cd: formData.cd || 0,
                items: items.filter(i => i.title).map(i => ({
                    title: i.title,
                    description: i.title,
                    quantity: i.quantity,
                    rate: i.rate,
                    discount: i.discount || 0,
                    taxRate: i.taxRate,
                    hsnCode: i.hsnCode || undefined,
                    unit: i.unit || 'pcs'
                })),
            });
            toast({ title: 'Success', description: 'Estimate updated!' });
            router.push(`/estimates/${estimateId}`);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to update estimate', variant: 'destructive' });
        } finally { setSubmitting(false); }
    };

    if (authLoading || loading) return (
        <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        </div>
    );
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.back()} className={isDark ? 'text-gray-300' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Edit Estimate {formData.estimateNumber && `${formData.estimateNumber}`}
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button onClick={handleSubmit} disabled={submitting} className="bg-blue-600 hover:bg-blue-700">
                            {submitting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
                            {submitting ? 'Saving...' : 'Update Estimate'}
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /></div>
                    ) : (
                        <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6">
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Estimate Details</h3>
                                <div className="grid grid-cols-4 gap-4">
                                    <div className="col-span-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Customer *</Label>
                                        <Select value={formData.customerId} onValueChange={(v) => setFormData({ ...formData, customerId: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="Select Customer" /></SelectTrigger>
                                            <SelectContent className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                                {customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Reference #</Label>
                                        <Input value={formData.referenceNumber} onChange={(e) => setFormData({ ...formData, referenceNumber: e.target.value })} placeholder="Optional" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Date</Label>
                                        <Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Expiry Date</Label>
                                        <Input type="date" value={formData.expiryDate} onChange={(e) => setFormData({ ...formData, expiryDate: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Broker</Label>
                                        <Select value={formData.brokerId} onValueChange={(v) => setFormData({ ...formData, brokerId: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                                <SelectValue placeholder="Select Broker" />
                                            </SelectTrigger>
                                            <SelectContent className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                                <SelectItem value="none">None</SelectItem>
                                                {brokers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Brokerage (₹)</Label>
                                        <Input type="number" step="any" value={formData.brokerage} onChange={(e) => setFormData({ ...formData, brokerage: parseFloat(e.target.value) || 0 })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>CD (%)</Label>
                                        <Input type="number" step="any" value={formData.cd} onChange={(e) => setFormData({ ...formData, cd: parseFloat(e.target.value) || 0 })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                </div>
                            </motion.div>

                            {/* Shipping Address */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Shipping Address</h3>
                                <div className="grid grid-cols-4 gap-4">
                                    <div className="col-span-2"><Label className={isDark ? 'text-gray-300' : ''}>Ship To Name</Label><Input value={formData.shippingName} onChange={(e) => setFormData({ ...formData, shippingName: e.target.value })} placeholder="Recipient name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                    <div><Label className={isDark ? 'text-gray-300' : ''}>Phone</Label><Input value={formData.shippingPhone} onChange={(e) => setFormData({ ...formData, shippingPhone: e.target.value })} placeholder="Phone" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                    <div><Label className={isDark ? 'text-gray-300' : ''}>GSTIN</Label><Input value={formData.shippingGstin} onChange={(e) => setFormData({ ...formData, shippingGstin: e.target.value })} placeholder="GSTIN" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                    <div className="col-span-2"><Label className={isDark ? 'text-gray-300' : ''}>Address</Label><Input value={formData.shippingAddress} onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })} placeholder="Street address" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                    <div><Label className={isDark ? 'text-gray-300' : ''}>City</Label><Input value={formData.shippingCity} onChange={(e) => setFormData({ ...formData, shippingCity: e.target.value })} placeholder="City" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                    <div><Label className={isDark ? 'text-gray-300' : ''}>State</Label><Input value={formData.shippingState} onChange={(e) => setFormData({ ...formData, shippingState: e.target.value })} placeholder="State" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                    <div><Label className={isDark ? 'text-gray-300' : ''}>Pincode</Label><Input value={formData.shippingPincode} onChange={(e) => setFormData({ ...formData, shippingPincode: e.target.value })} placeholder="Pincode" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                </div>
                            </motion.div>

                            {/* Transport & Logistics */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.18 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Transport & Logistics</h3>
                                <div className="grid grid-cols-4 gap-4">
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Vehicle Number</Label>
                                        <Input value={formData.vehicleNumber} onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })} placeholder="MP09XY1234" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Driver Name</Label>
                                        <Input value={formData.driverName} onChange={(e) => setFormData({ ...formData, driverName: e.target.value })} placeholder="Driver Name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Driver License</Label>
                                        <Input value={formData.driverLicense} onChange={(e) => setFormData({ ...formData, driverLicense: e.target.value })} placeholder="DL-XXXXX" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Driver Mobile</Label>
                                        <Input value={formData.driverMobile} onChange={(e) => setFormData({ ...formData, driverMobile: e.target.value })} placeholder="9876543210" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Truck Owner</Label>
                                        <Input value={formData.truckOwner} onChange={(e) => setFormData({ ...formData, truckOwner: e.target.value })} placeholder="Owner Name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Engine Number</Label>
                                        <Input value={formData.engineNumber} onChange={(e) => setFormData({ ...formData, engineNumber: e.target.value })} placeholder="Engine #" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Chassis Number</Label>
                                        <Input value={formData.chassisNumber} onChange={(e) => setFormData({ ...formData, chassisNumber: e.target.value })} placeholder="Chassis #" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Transporter</Label>
                                        <Input value={formData.transporterName} onChange={(e) => setFormData({ ...formData, transporterName: e.target.value })} placeholder="Transport Co." className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Transporter Phone</Label>
                                        <Input value={formData.transporterPhone} onChange={(e) => setFormData({ ...formData, transporterPhone: e.target.value })} placeholder="9876543210" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Bilty/LR Number</Label>
                                        <Input value={formData.biltyNumber} onChange={(e) => setFormData({ ...formData, biltyNumber: e.target.value })} placeholder="LR-XXXXX" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Sales Person Name</Label>
                                        <Input value={formData.salesPersonName} onChange={(e) => setFormData({ ...formData, salesPersonName: e.target.value })} placeholder="Name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Sale Order Ref #</Label>
                                        <Input value={formData.saleOrderNumber} onChange={(e) => setFormData({ ...formData, saleOrderNumber: e.target.value })} placeholder="SO-12345 (Optional)" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="flex items-center gap-2 mt-4 ml-2">
                                        <input type="checkbox" checked={formData.reverseCharge} onChange={(e) => setFormData({ ...formData, reverseCharge: e.target.checked })} className="w-4 h-4 rounded" />
                                        <Label className={isDark ? 'text-gray-300' : ''}>Reverse Charge</Label>
                                    </div>
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="p-4 border-b flex justify-between items-center">
                                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Items</h3>
                                    <Button type="button" size="sm" variant="outline" onClick={addItem} className={isDark ? 'border-[#3d4148]' : ''}><Plus className="w-4 h-4 mr-1" />Add Item</Button>
                                </div>
                                <div className="space-y-4 p-4">
                                    {items.map((item) => (
                                        <div key={item.id} className={`p-4 rounded-xl border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'} shadow-sm`}>
                                            <div className="space-y-4">
                                                {/* Row 1: Item Selection, Title & Quantity */}
                                                <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                                    <div className="col-span-1 md:col-span-4">
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Select Product</Label>
                                                        <Select value="" onValueChange={(v) => selectProduct(item.id, v)}>
                                                            <SelectTrigger className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}>
                                                                <SelectValue placeholder={item.title || "Select product"} />
                                                            </SelectTrigger>
                                                            <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                                                {products.map(p => <SelectItem key={p.id} value={p.id}>{p.title} - ₹{p.rate}</SelectItem>)}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="col-span-1 md:col-span-4">
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Item Title / Description *</Label>
                                                        <Input
                                                            value={item.title}
                                                            onChange={(e) => updateItem(item.id, 'title', e.target.value)}
                                                            placeholder="Enter item title or description"
                                                            className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                            required
                                                        />
                                                    </div>
                                                    <div className="col-span-1 md:col-span-2">
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Quantity *</Label>
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            min="0"
                                                            value={item.quantity}
                                                            onChange={(e) => updateItem(item.id, 'quantity', Number(e.target.value))}
                                                            className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                            required
                                                        />
                                                    </div>
                                                    <div className="col-span-1 md:col-span-2 flex justify-end">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon"
                                                            onClick={() => removeItem(item.id)}
                                                            className="text-red-500 hover:text-red-600 hover:bg-red-50 h-10 w-10 mt-6"
                                                        >
                                                            <Trash2 className="w-5 h-5" />
                                                        </Button>
                                                    </div>
                                                </div>

                                                {/* Row 2: Numeric Fields */}
                                                <div className="grid grid-cols-2 md:grid-cols-12 gap-4 items-end">
                                                    <div className="col-span-1 md:col-span-2">
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Rate *</Label>
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            value={item.rate}
                                                            onChange={(e) => updateItem(item.id, 'rate', Number(e.target.value))}
                                                            className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                            required
                                                        />
                                                    </div>
                                                    <div className="col-span-1 md:col-span-2">
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Unit</Label>
                                                        <Input
                                                            value={item.unit || 'pcs'}
                                                            onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                                                            className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                        />
                                                    </div>
                                                    <div className="col-span-1 md:col-span-2">
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>HSN/SAC</Label>
                                                        <Input
                                                            value={item.hsnCode}
                                                            onChange={(e) => updateItem(item.id, 'hsnCode', e.target.value)}
                                                            placeholder="HSN"
                                                            className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                        />
                                                    </div>
                                                    <div className="col-span-1 md:col-span-2">
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Discount</Label>
                                                        <Input
                                                            type="number"
                                                            step="any"
                                                            value={item.discount || 0}
                                                            onChange={(e) => updateItem(item.id, 'discount', Number(e.target.value))}
                                                            className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                        />
                                                    </div>
                                                    {activeCompany?.enableGst !== false && (
                                                        <div className="col-span-1 md:col-span-2">
                                                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Tax%</Label>
                                                            <Input
                                                                type="number"
                                                                step="any"
                                                                value={item.taxRate}
                                                                onChange={(e) => updateItem(item.id, 'taxRate', Number(e.target.value))}
                                                                className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                            />
                                                        </div>
                                                    )}
                                                    <div className={`col-span-1 ${activeCompany?.enableGst !== false ? 'md:col-span-2' : 'md:col-span-4'} text-right`}>
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Amount</Label>
                                                        <div className={`h-10 flex items-center justify-end px-3 rounded-md border ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'bg-gray-100 border-gray-200 text-gray-900'} font-bold`}>
                                                            ₹{item.amount.toLocaleString('en-IN')}
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex justify-between items-start">
                                    <div className="flex-1 max-w-md space-y-3">
                                        <div><Label className={isDark ? 'text-gray-300' : ''}>Notes</Label><Input value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} placeholder="Notes for customer" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                        <div><Label className={isDark ? 'text-gray-300' : ''}>Terms</Label><Input value={formData.terms} onChange={(e) => setFormData({ ...formData, terms: e.target.value })} placeholder="Terms & conditions" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                    </div>
                                    <div className="w-72 space-y-2">
                                        <div className="flex justify-between"><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Subtotal</span><span className={isDark ? 'text-white' : ''}>₹{subtotal.toLocaleString('en-IN')}</span></div>
                                        {totalDiscount > 0 && (
                                            <div className="flex justify-between"><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Discount</span><span className="font-medium text-red-500">-₹{totalDiscount.toLocaleString('en-IN')}</span></div>
                                        )}
                                        {totalDiscount > 0 && (
                                            <div className="flex justify-between"><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Taxable Amount</span><span className={isDark ? 'text-white' : ''}>₹{taxableAmount.toLocaleString('en-IN')}</span></div>
                                        )}
                                        {activeCompany?.enableGst !== false && (
                                            <div className="flex justify-between"><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Tax</span><span className={isDark ? 'text-white' : ''}>₹{taxTotal.toLocaleString('en-IN')}</span></div>
                                        )}
                                        <div className={`flex justify-between pt-2 border-t font-bold text-lg ${isDark ? 'border-[#3d4148] text-white' : ''}`}><span>Total</span><span className="text-blue-500">₹{grandTotal.toLocaleString('en-IN')}</span></div>
                                    </div>
                                </div>
                            </motion.div>
                        </form>
                    )}
                </main>
            </div>
            <ChatWidget />
        </div>
    );
}
