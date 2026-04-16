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
import { purchaseOrderApi, vendorApi, itemApi, brokerApi } from '@/lib/api-client';
import { ArrowLeft, Plus, Trash2, Building2, Save, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface POItem { id: string; itemId?: string; title: string; quantity: number; rate: number; taxRate: number; amount: number; hsnCode?: string; unit?: string; }

export default function NewPurchaseOrderPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [vendors, setVendors] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [brokers, setBrokers] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    // No validation logic here per user request
    // const { validate, getError, clearErrors } = useFormValidation({ schema: createPurchaseOrderSchema });

    const [formData, setFormData] = useState({
        vendorId: '', referenceNumber: '',
        date: new Date().toISOString().split('T')[0],
        expectedDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        notes: '', terms: '', deliveryAddress: '',
        // ===== Shipping Address =====
        shippingName: '',
        shippingAddress: '',
        shippingCity: '',
        shippingState: '',
        shippingPincode: '',
        shippingGstin: '',
        shippingPhone: '',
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
        brokerId: '',
        brokerage: 0,
        cd: 0,
    });

    const [items, setItems] = useState<POItem[]>([{ id: '1', itemId: '', title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0 }]);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) { 
            fetchVendors(); 
            fetchProducts(); 
            fetchBrokers();
        }
    }, [user, employee, activeCompany]);

    const fetchVendors = async () => { try { const res = await vendorApi.getAll(); setVendors(res.data?.vendors || []); } catch (err) { console.error(err); } };
    const fetchProducts = async () => { try { const res = await itemApi.getAll(); setProducts(res.data?.items || []); } catch (err) { console.error(err); } };
    const fetchBrokers = async () => { try { const res = await brokerApi.getAll(); setBrokers(res.data?.brokers || []); } catch (err) { console.error(err); } };

    const addItem = () => setItems([...items, { id: String(Date.now()), itemId: '', title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, hsnCode: '', unit: 'pcs' }]);
    const removeItem = (id: string) => { if (items.length > 1) setItems(items.filter(i => i.id !== id)); };

    const updateItem = (id: string, field: string, value: any) => {
        setItems(items.map(item => {
            if (item.id === id) {
                const updated = { ...item, [field]: value };
                updated.amount = updated.quantity * updated.rate * (1 + updated.taxRate / 100);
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
                    return { ...item, itemId: product.id, title: product.title, rate, taxRate, quantity: 1, amount: rate * (1 + taxRate / 100), hsnCode: product.hsnCode || '', unit: product.unit || 'pcs' };
                }
                return item;
            }));
        }
    };

    const subtotal = items.reduce((sum, i) => sum + (i.quantity * i.rate), 0);
    const taxTotal = items.reduce((sum, i) => sum + (i.quantity * i.rate * i.taxRate / 100), 0);
    const grandTotal = subtotal + taxTotal;

    const handleSubmit = async (e: any) => {
        e.preventDefault();

        // Prepare data for validation
        const dataToValidate = { ...formData, items: items.filter(i => i.title) };

        // No validation logic here per user request


        // Fallback: basic checks
        if (!formData.vendorId) { toast({ title: 'Error', description: 'Select a vendor', variant: 'destructive' }); return; }
        if (items.every(i => !i.title)) { toast({ title: 'Error', description: 'Add at least one item', variant: 'destructive' }); return; }

        setLoading(true);
        try {
            const payload = {
                ...formData,
                items: items.filter(i => i.title).map(i => ({
                    itemId: i.itemId,
                    title: i.title,
                    quantity: i.quantity,
                    rate: i.rate,
                    taxRate: i.taxRate,
                    amount: i.amount,
                    hsnCode: i.hsnCode || undefined,
                    unit: i.unit || 'pcs',
                }))
            };
            await purchaseOrderApi.create(payload);
            toast({ title: 'Success', description: 'Purchase order created!' });
            router.push('/purchase-orders');
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.back()} className={isDark ? 'text-gray-300' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>New Purchase Order</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button onClick={handleSubmit} disabled={loading} className="bg-orange-600 hover:bg-orange-700"><Save className="w-4 h-4 mr-1.5" />{loading ? 'Saving...' : 'Save PO'}</Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /></div>
                    ) : (
                        <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6">
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>PO Details</h3>
                                <div className="grid grid-cols-4 gap-4">
                                    <div className="col-span-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Vendor *</Label>
                                        <Select value={formData.vendorId} onValueChange={(v) => setFormData({ ...formData, vendorId: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="Select Vendor" /></SelectTrigger>
                                            <SelectContent className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>{vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name} ({v.vendorCode})</SelectItem>)}</SelectContent>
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
                                        <Label className={isDark ? 'text-gray-300' : ''}>Expected Delivery</Label>
                                        <Input type="date" value={formData.expectedDate} onChange={(e) => setFormData({ ...formData, expectedDate: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-2">
                                        <Label className={isDark ? 'text-gray-300' : 'text-gray-600'}>Broker</Label>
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
                                        <Label className={isDark ? 'text-gray-300' : 'text-gray-600'}>Brokerage (₹)</Label>
                                        <Input type="number" step="any" value={formData.brokerage} onChange={(e) => setFormData({ ...formData, brokerage: Number(e.target.value) })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : 'text-gray-600'}>CD (Cash Disc %)</Label>
                                        <Input type="number" step="any" value={formData.cd} onChange={(e) => setFormData({ ...formData, cd: Number(e.target.value) })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                </div>
                            </motion.div>

                            {/* Shipping Address */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Shipping Address (Optional)</h3>
                                <div className="grid grid-cols-3 gap-4">
                                    <div className="col-span-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Shipping Name</Label>
                                        <Input
                                            placeholder="Receiver Name"
                                            value={formData.shippingName}
                                            onChange={(e) => setFormData({ ...formData, shippingName: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Shipping Phone</Label>
                                        <Input
                                            placeholder="Contact Number"
                                            value={formData.shippingPhone}
                                            onChange={(e) => setFormData({ ...formData, shippingPhone: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div className="col-span-3">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Address</Label>
                                        <Input
                                            placeholder="Street address, building, etc."
                                            value={formData.shippingAddress}
                                            onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>City</Label>
                                        <Input
                                            placeholder="City"
                                            value={formData.shippingCity}
                                            onChange={(e) => setFormData({ ...formData, shippingCity: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>State</Label>
                                        <Input
                                            placeholder="State"
                                            value={formData.shippingState}
                                            onChange={(e) => setFormData({ ...formData, shippingState: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Pincode</Label>
                                        <Input
                                            placeholder="Pincode"
                                            value={formData.shippingPincode}
                                            onChange={(e) => setFormData({ ...formData, shippingPincode: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Shipping GSTIN</Label>
                                        <Input
                                            placeholder="Receiver GSTIN"
                                            value={formData.shippingGstin}
                                            onChange={(e) => setFormData({ ...formData, shippingGstin: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                </div>
                            </motion.div>

                            {/* Transport Details */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Transport & Logistics</h3>
                                <div className="grid grid-cols-4 gap-4">
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Vehicle Number</Label>
                                        <Input
                                            placeholder="MH-12-AB-1234"
                                            value={formData.vehicleNumber}
                                            onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Driver Name</Label>
                                        <Input
                                            placeholder="Driver Name"
                                            value={formData.driverName}
                                            onChange={(e) => setFormData({ ...formData, driverName: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Transporter Partner</Label>
                                        <Input
                                            placeholder="Logistics Partner"
                                            value={formData.transporterName}
                                            onChange={(e) => setFormData({ ...formData, transporterName: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Bilty Number</Label>
                                        <Input
                                            placeholder="LR / Bilty No"
                                            value={formData.biltyNumber}
                                            onChange={(e) => setFormData({ ...formData, biltyNumber: e.target.value })}
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                    <div className="flex items-center space-x-2 mt-6 col-span-2">
                                        <input
                                            type="checkbox"
                                            id="reverseCharge"
                                            checked={formData.reverseCharge}
                                            onChange={(e) => setFormData({ ...formData, reverseCharge: e.target.checked })}
                                            className="h-4 w-4 rounded border-gray-300 text-orange-600 focus:ring-orange-500"
                                        />
                                        <Label htmlFor="reverseCharge" className={isDark ? 'text-gray-300' : 'text-gray-700'}>Reverse Charge (Tax payable by recipient)</Label>
                                    </div>
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="p-4 border-b flex justify-between items-center">
                                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Items</h3>
                                    <Button type="button" size="sm" variant="outline" onClick={addItem} className={isDark ? 'border-[#3d4148]' : ''}><Plus className="w-4 h-4 mr-1" />Add</Button>
                                </div>
                                <div className="space-y-4 p-4">
                                    {items.map((item) => (
                                        <div key={item.id} className={`p-4 rounded-xl border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'} shadow-sm`}>
                                            <div className="space-y-4">
                                                {/* Row 1: Item Selection & Title */}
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
                                                    <div className="col-span-1 md:col-span-8">
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Item Title / Description *</Label>
                                                        <Input
                                                            value={item.title}
                                                            onChange={(e) => updateItem(item.id, 'title', e.target.value)}
                                                            placeholder="Enter item title or description"
                                                            className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                            required
                                                        />
                                                    </div>
                                                </div>

                                                {/* Row 2: Numeric Fields & Actions */}
                                                <div className="grid grid-cols-2 md:grid-cols-12 gap-4 items-end">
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
                                                    <div className="col-span-1 md:col-span-1">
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
                                                    {activeCompany?.enableGst !== false && (
                                                        <div className="col-span-1 md:col-span-1">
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
                                                    <div className={`col-span-1 ${activeCompany?.enableGst !== false ? 'md:col-span-3' : 'md:col-span-4'} text-right`}>
                                                        <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Amount</Label>
                                                        <div className={`h-10 flex items-center justify-end px-3 rounded-md border ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'bg-gray-100 border-gray-200 text-gray-900'} font-bold`}>
                                                            ₹{item.amount.toLocaleString('en-IN')}
                                                        </div>
                                                    </div>
                                                    <div className="col-span-1 md:col-span-1 flex justify-end">
                                                        <Button type="button" variant="ghost" size="icon" onClick={() => removeItem(item.id)} className="text-red-500 hover:text-red-600 hover:bg-red-50 h-10 w-10">
                                                            <Trash2 className="w-5 h-5" />
                                                        </Button>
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
                                        <div><Label className={isDark ? 'text-gray-300' : ''}>Notes</Label><Input value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                        <div><Label className={isDark ? 'text-gray-300' : ''}>Terms</Label><Input value={formData.terms} onChange={(e) => setFormData({ ...formData, terms: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                    </div>
                                    <div className="w-72 space-y-2">
                                        <div className="flex justify-between"><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Subtotal</span><span className={isDark ? 'text-white' : ''}>₹{subtotal.toLocaleString('en-IN')}</span></div>
                                        {activeCompany?.enableGst !== false && (
                                            <div className="flex justify-between"><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Tax</span><span className={isDark ? 'text-white' : ''}>₹{taxTotal.toLocaleString('en-IN')}</span></div>
                                        )}
                                        <div className={`flex justify-between pt-2 border-t font-bold text-lg ${isDark ? 'border-[#3d4148] text-white' : ''}`}><span>Total</span><span className="text-orange-500">₹{grandTotal.toLocaleString('en-IN')}</span></div>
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


