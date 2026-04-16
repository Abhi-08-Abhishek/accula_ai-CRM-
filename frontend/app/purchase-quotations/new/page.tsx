'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Plus, Trash2, Save, Loader2, ClipboardList, AlertCircle } from 'lucide-react';
import { purchaseQuotationApi, vendorApi, itemApi, brokerApi } from '@/lib/api-client';

interface Vendor {
    id: string;
    name: string;
    email?: string;
    phone?: string;
    address?: string;
    gstin?: string;
}

interface Product {
    id: string;
    title: string;
    rate: number;
    buyRate?: number;
    gstRate?: number;
    unit?: string;
}

interface QuotationItem {
    itemId: string;
    title: string;
    description: string;
    quantity: string;
    rate: string;
    gstRate: string;
    unit: string;
    hsnCode: string;
    discount: string;
}

export default function NewPurchaseQuotationPage() {
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();

    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [products, setProducts] = useState<Product[]>([]);
    const [brokers, setBrokers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        vendorId: '',
        quotationNumber: '',
        date: new Date().toISOString().split('T')[0],
        validUntil: '',
        reference: '',
        notes: '',
        terms: '',
        items: [{ itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }] as QuotationItem[],
        // ===== Industrial Logistics =====
        brokerId: '',
        brokerage: 0,
        cd: 0,
        // ===== Transport Details (Buying side usually includes expected vehicle) =====
        transporterName: '',
        transporterPhone: '',
        vehicleNumber: '',
    });

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [user, employee, authLoading, router]);

    useEffect(() => {
        const fetchData = async () => {
            if (!activeCompany) return;
            setLoading(true);
            try {
                const [vendorsRes, productsRes, brokersRes] = await Promise.all([
                    vendorApi.getAll(),
                    itemApi.getAll(),
                    brokerApi.getAll(),
                ]);
                setVendors(vendorsRes.data?.vendors || []);
                setProducts(productsRes.data?.items || []);
                setBrokers(brokersRes.data?.brokers || []);
            } catch (err) {
                console.error('Failed to fetch data:', err);
            } finally {
                setLoading(false);
            }
        };
        if ((user || employee) && activeCompany) fetchData();
    }, [user, employee, activeCompany]);

    const handleAddItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }],
        });
    };

    const handleRemoveItem = (index: number) => {
        const newItems = formData.items.filter((_, i) => i !== index);
        setFormData({
            ...formData,
            items: newItems.length ? newItems : [{ itemId: '', title: '', description: '', quantity: '1', rate: '', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }],
        });
    };

    const handleItemChange = (index: number, field: string, value: string) => {
        const newItems = [...formData.items];
        newItems[index] = { ...newItems[index], [field]: value };

        if (field === 'itemId' && value && value !== 'custom') {
            const product = products.find(p => p.id === value);
            if (product) {
                newItems[index].title = product.title;
                newItems[index].rate = String(product.buyRate || product.rate || 0);
                newItems[index].gstRate = String(product.gstRate ?? 0);
                newItems[index].unit = product.unit || 'pcs';
            }
        }
        setFormData({ ...formData, items: newItems });
    };

    const calculateTotals = () => {
        let subTotal = 0;
        let totalGst = 0;
        formData.items.forEach(item => {
            const qty = parseFloat(item.quantity) || 0;
            const rate = parseFloat(item.rate) || 0;
            const disc = parseFloat(item.discount) || 0;
            const gst = parseFloat(item.gstRate) || 0;
            const base = (qty * rate) - disc;
            subTotal += base;
            totalGst += base * (gst / 100);
        });
        return { subTotal, totalGst, total: subTotal + totalGst };
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!formData.vendorId) {
            toast({ title: 'Error', description: 'Please select a vendor', variant: 'destructive' });
            return;
        }

        setSubmitting(true);
        try {
            const totals = calculateTotals();
            const payload = {
                ...formData,
                subTotal: totals.subTotal,
                totalGST: totals.totalGst,
                totalAmount: totals.total,
                status: 'Draft',
                items: formData.items.map(i => ({
                    ...i,
                    quantity: parseFloat(i.quantity) || 0,
                    rate: parseFloat(i.rate) || 0,
                    gstRate: parseFloat(i.gstRate) || 0,
                    discount: parseFloat(i.discount) || 0,
                })),
                brokerId: formData.brokerId === 'none' ? undefined : formData.brokerId
            };

            await purchaseQuotationApi.create(payload);
            toast({ title: 'Success', description: 'Purchase quotation created' });
            router.push('/purchase-quotations');
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally {
            setSubmitting(false);
        }
    };

    if (authLoading || loading) return <div className="flex items-center justify-center min-h-screen"><Loader2 className="animate-spin" /></div>;

    const totals = calculateTotals();

    return (
        <div className={`flex h-screen overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.back()}><ArrowLeft className="w-4 h-4 mr-1" /> Back</Button>
                        <h1 className="text-lg font-semibold">New Purchase Quotation</h1>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6 pb-20">
                        {/* Vendor & General */}
                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <Label>Vendor *</Label>
                                    <Select value={formData.vendorId} onValueChange={v => setFormData({...formData, vendorId: v})}>
                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                            <SelectValue placeholder="Select vendor" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Date</Label>
                                    <Input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label>Valid Until</Label>
                                    <Input type="date" value={formData.validUntil} onChange={e => setFormData({...formData, validUntil: e.target.value})} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                            </div>
                        </div>

                        {/* Broker & Logistics */}
                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                            <h3 className="text-sm font-bold mb-4">Industrial & Brokerage</h3>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div>
                                    <Label>Broker</Label>
                                    <Select value={formData.brokerId} onValueChange={v => setFormData({...formData, brokerId: v})}>
                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="No Broker" /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="none">No Broker</SelectItem>
                                            {brokers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>
                                <div>
                                    <Label>Brokerage (₹)</Label>
                                    <Input type="number" value={formData.brokerage} onChange={e => setFormData({...formData, brokerage: parseFloat(e.target.value) || 0})} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                                <div>
                                    <Label>Cash Discount (%)</Label>
                                    <Input type="number" value={formData.cd} onChange={e => setFormData({...formData, cd: parseFloat(e.target.value) || 0})} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                </div>
                            </div>
                        </div>

                        {/* Items */}
                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                            <div className="flex justify-between items-center mb-4">
                                <h3 className="text-sm font-bold">Quotation Items</h3>
                                <Button type="button" size="sm" onClick={handleAddItem} variant="outline"><Plus className="w-4 h-4 mr-1" /> Add</Button>
                            </div>
                            <div className="space-y-4">
                                {formData.items.map((item, idx) => (
                                    <div key={idx} className={`p-4 rounded-lg border ${isDark ? 'bg-[#1a1d21] border-[#3d4148]' : 'bg-gray-50'}`}>
                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-end">
                                            <div className="md:col-span-4">
                                                <Label className="text-[10px] uppercase font-bold text-gray-500">Item / Description</Label>
                                                <div className="flex gap-2">
                                                    <Select value={item.itemId} onValueChange={v => handleItemChange(idx, 'itemId', v)}>
                                                        <SelectTrigger className="w-32"><SelectValue placeholder="Select" /></SelectTrigger>
                                                        <SelectContent>
                                                            <SelectItem value="custom">Custom</SelectItem>
                                                            {products.map(p => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                    <Input value={item.title} onChange={e => handleItemChange(idx, 'title', e.target.value)} placeholder="Title" flex-1 />
                                                </div>
                                            </div>
                                            <div className="md:col-span-2">
                                                <Label className="text-[10px] uppercase font-bold text-gray-500">Qty</Label>
                                                <Input type="number" value={item.quantity} onChange={e => handleItemChange(idx, 'quantity', e.target.value)} />
                                            </div>
                                            <div className="md:col-span-2">
                                                <Label className="text-[10px] uppercase font-bold text-gray-500">Buy Rate</Label>
                                                <Input type="number" value={item.rate} onChange={e => handleItemChange(idx, 'rate', e.target.value)} />
                                            </div>
                                            <div className="md:col-span-2">
                                                <Label className="text-[10px] uppercase font-bold text-gray-500">GST%</Label>
                                                <Input type="number" value={item.gstRate} onChange={e => handleItemChange(idx, 'gstRate', e.target.value)} />
                                            </div>
                                            <div className="md:col-span-2 flex justify-end">
                                                <Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveItem(idx)} className="text-red-500"><Trash2 className="w-4 h-4" /></Button>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                            {/* Summary */}
                            <div className="mt-6 flex justify-end">
                                <div className="w-64 space-y-2 text-right">
                                    <div className="flex justify-between text-sm"><span>Subtotal</span><span>₹{totals.subTotal.toLocaleString()}</span></div>
                                    <div className="flex justify-between text-sm"><span>GST</span><span>₹{totals.totalGst.toLocaleString()}</span></div>
                                    <div className="flex justify-between text-lg font-bold border-t pt-2 mt-2"><span>Total</span><span>₹{totals.total.toLocaleString()}</span></div>
                                </div>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-8">
                            <Button type="button" variant="ghost" onClick={() => router.back()}>Cancel</Button>
                            <Button type="submit" disabled={submitting} className="bg-indigo-600 px-8">
                                {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />} Save Quotation
                            </Button>
                        </div>
                    </form>
                </main>
            </div>
        </div>
    );
}
