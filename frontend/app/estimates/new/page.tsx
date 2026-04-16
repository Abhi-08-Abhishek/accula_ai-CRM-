'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { estimateApi, customerApi, itemApi, brokerApi } from '@/lib/api-client';
import { ArrowLeft, Plus, Trash2, Building2, Save, ChevronDown, ChevronUp, Truck, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface EstimateItem { id: string; title: string; quantity: number; rate: number; taxRate: number; amount: number; hsnCode?: string; unit?: string; discount?: number; }

export default function NewEstimatePage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [customers, setCustomers] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [brokers, setBrokers] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    // No validation logic here per user request
    // const { validate, getError, clearErrors } = useFormValidation({ schema: createEstimateSchema });

    const [formData, setFormData] = useState({
        customerId: '', referenceNumber: '',
        date: new Date().toISOString().split('T')[0],
        expiryDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        notes: '', terms: '',
        // Shipping Address
        showShipping: false,
        shippingName: '', shippingAddress: '', shippingCity: '', shippingState: '',
        shippingPincode: '', shippingGstin: '', shippingPhone: '',
        // Transport Details
        vehicleNumber: '', driverName: '', driverLicense: '', driverMobile: '',
        truckOwner: '', engineNumber: '', chassisNumber: '', transporterName: '',
        transporterPhone: '', biltyNumber: '', saleOrderNumber: '',
        reverseCharge: false, salesPersonName: '',
        brokerId: '', brokerage: 0, cd: 0,
    });

    const [items, setItems] = useState<EstimateItem[]>([{ id: '1', title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, hsnCode: '', unit: 'Nos', discount: 0 }]);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) { 
            fetchCustomers(); 
            fetchProducts(); 
            fetchBrokers();
        }
    }, [user, employee, activeCompany]);

    const fetchCustomers = async () => {
        try { const res = await customerApi.getAll(); setCustomers(res.data?.customers || []); } catch (err) { console.error(err); }
    };

    const fetchProducts = async () => {
        try { const res = await itemApi.getAll(); setProducts(res.data?.items || []); } catch (err) { console.error(err); }
    };
    
    const fetchBrokers = async () => {
        try { const res = await brokerApi.getAll(); setBrokers(res.data?.brokers || []); } catch (err) { console.error(err); }
    };

    const addItem = () => setItems([...items, { id: String(Date.now()), title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, hsnCode: '', unit: 'Nos', discount: 0 }]);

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
                    return { ...item, title: product.title, rate, taxRate, quantity: 1, discount: 0, amount: rate * (1 + taxRate / 100), hsnCode: product.hsnCode || '', unit: product.unit || 'Nos' };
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

        // Prepare data for validation
        const dataToValidate = { ...formData, items: items.filter(i => i.title) };

        // No validation logic here per user request


        // Fallback: basic checks
        if (!formData.customerId) { toast({ title: 'Error', description: 'Select a customer', variant: 'destructive' }); return; }
        if (items.every(i => !i.title)) { toast({ title: 'Error', description: 'Add at least one item', variant: 'destructive' }); return; }

        setLoading(true);
        try {
            const { showShipping, ...submitData } = formData;
            await estimateApi.create({
                ...submitData,
                items: items.filter(i => i.title).map(i => ({
                    ...i,
                    hsnCode: i.hsnCode || undefined,
                    unit: i.unit || 'Nos'
                }))
            });
            toast({ title: 'Success', description: 'Estimate created!' });
            router.push('/estimates');
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to create estimate', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.back()} className={isDark ? 'text-gray-300' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>New Estimate</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button onClick={handleSubmit} disabled={loading} className="bg-blue-600 hover:bg-blue-700"><Save className="w-4 h-4 mr-1.5" />{loading ? 'Saving...' : 'Save Estimate'}</Button>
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
                                    <div className="col-span-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Broker</Label>
                                        <Select value={formData.brokerId} onValueChange={(v) => setFormData({ ...formData, brokerId: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="Select Broker" /></SelectTrigger>
                                            <SelectContent className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                                <SelectItem value="none">None</SelectItem>
                                                {brokers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Brokerage (₹)</Label>
                                        <Input type="number" step="any" value={formData.brokerage} onChange={(e) => setFormData({ ...formData, brokerage: Number(e.target.value) })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>CD (Cash Disc %)</Label>
                                        <Input type="number" step="any" value={formData.cd} onChange={(e) => setFormData({ ...formData, cd: Number(e.target.value) })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                </div>
                            </motion.div>

                            {/* Shipping Address Section */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between cursor-pointer" onClick={() => setFormData({ ...formData, showShipping: !formData.showShipping })}>
                                    <div className="flex items-center gap-2">
                                        <Truck className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                                        <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Shipping Address</h3>
                                        <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>(if different from billing)</span>
                                    </div>
                                    {formData.showShipping ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                                </div>
                                {formData.showShipping && (
                                    <div className="grid grid-cols-4 gap-4 mt-4 pt-4 border-t border-dashed">
                                        <div className="col-span-2"><Label className={isDark ? 'text-gray-300' : ''}>Ship To Name</Label><Input value={formData.shippingName} onChange={(e) => setFormData({ ...formData, shippingName: e.target.value })} placeholder="Recipient name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                        <div><Label className={isDark ? 'text-gray-300' : ''}>Phone</Label><Input value={formData.shippingPhone} onChange={(e) => setFormData({ ...formData, shippingPhone: e.target.value })} placeholder="Phone" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                        <div><Label className={isDark ? 'text-gray-300' : ''}>GSTIN</Label><Input value={formData.shippingGstin} onChange={(e) => setFormData({ ...formData, shippingGstin: e.target.value })} placeholder="GSTIN" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                        <div className="col-span-2"><Label className={isDark ? 'text-gray-300' : ''}>Address</Label><Input value={formData.shippingAddress} onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })} placeholder="Street address" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                        <div><Label className={isDark ? 'text-gray-300' : ''}>City</Label><Input value={formData.shippingCity} onChange={(e) => setFormData({ ...formData, shippingCity: e.target.value })} placeholder="City" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                        <div><Label className={isDark ? 'text-gray-300' : ''}>State</Label><Input value={formData.shippingState} onChange={(e) => setFormData({ ...formData, shippingState: e.target.value })} placeholder="State" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                        <div><Label className={isDark ? 'text-gray-300' : ''}>Pincode</Label><Input value={formData.shippingPincode} onChange={(e) => setFormData({ ...formData, shippingPincode: e.target.value })} placeholder="Pincode" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                    </div>
                                )}
                            </motion.div>

                            {/* Transport Details Section */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.08 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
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
                                        <Label className={isDark ? 'text-gray-300' : ''}>Sales Person</Label>
                                        <Input value={formData.salesPersonName} onChange={(e) => setFormData({ ...formData, salesPersonName: e.target.value })} placeholder="Name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Sale Order Ref #</Label>
                                        <Input value={formData.saleOrderNumber} onChange={(e) => setFormData({ ...formData, saleOrderNumber: e.target.value })} placeholder="SO-12345 (Optional)" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="flex items-center gap-2 mt-4 ml-2">
                                        <input
                                            type="checkbox"
                                            id="reverseChargeEst"
                                            checked={formData.reverseCharge}
                                            onChange={(e) => setFormData({ ...formData, reverseCharge: e.target.checked })}
                                            className="h-4 w-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                        />
                                        <Label htmlFor="reverseChargeEst" className={isDark ? 'text-gray-300' : 'text-gray-700'}>Reverse Charge</Label>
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


