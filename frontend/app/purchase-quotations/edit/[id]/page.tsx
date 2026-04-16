'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter, useParams } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { ArrowLeft, Save, Loader2, Trash2, Plus } from 'lucide-react';
import { purchaseQuotationApi, vendorApi, itemApi, brokerApi } from '@/lib/api-client';

export default function EditPurchaseQuotationPage() {
    const { id } = useParams() as { id: string };
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();

    const [vendors, setVendors] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [brokers, setBrokers] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState<any>({
        vendorId: '',
        quotationNumber: '',
        date: '',
        validUntil: '',
        reference: '',
        notes: '',
        terms: '',
        items: [],
        brokerId: '',
        brokerage: 0,
        cd: 0,
        transporterName: '',
        transporterPhone: '',
        vehicleNumber: '',
    });

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [user, employee, authLoading, router]);

    useEffect(() => {
        const fetchData = async () => {
            if (!activeCompany || !id) return;
            setLoading(true);
            try {
                const [vendorsRes, productsRes, brokersRes, quotationRes] = await Promise.all([
                    vendorApi.getAll(),
                    itemApi.getAll(),
                    brokerApi.getAll(),
                    purchaseQuotationApi.getById(id)
                ]);
                setVendors(vendorsRes.data?.vendors || []);
                setProducts(productsRes.data?.items || []);
                setBrokers(brokersRes.data?.brokers || []);
                
                const q = quotationRes.data?.data || quotationRes.data;
                if (q) {
                    setFormData({
                        ...q,
                        date: q.date ? new Date(q.date).toISOString().split('T')[0] : '',
                        validUntil: q.validUntil ? new Date(q.validUntil).toISOString().split('T')[0] : '',
                        items: q.items?.map((item: any) => ({
                            ...item,
                            quantity: String(item.quantity),
                            rate: String(item.rate),
                            gstRate: String(item.gstRate || 0),
                            discount: String(item.discount || 0),
                        })) || []
                    });
                }
            } catch (err) {
                console.error('Failed to fetch data:', err);
                toast({ title: 'Error', description: 'Failed to load quotation', variant: 'destructive' });
            } finally {
                setLoading(false);
            }
        };
        if ((user || employee) && activeCompany) fetchData();
    }, [user, employee, activeCompany, id]);

    const handleAddItem = () => {
        setFormData({
            ...formData,
            items: [...formData.items, { itemId: '', title: '', description: '', quantity: '1', rate: '0', gstRate: '0', unit: 'pcs', hsnCode: '', discount: '0' }],
        });
    };

    const handleRemoveItem = (index: number) => {
        setFormData({
            ...formData,
            items: formData.items.filter((_: any, i: number) => i !== index)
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
        formData.items.forEach((item: any) => {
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
        setSubmitting(true);
        try {
            const totals = calculateTotals();
            const payload = {
                ...formData,
                subTotal: totals.subTotal,
                totalGST: totals.totalGst,
                totalAmount: totals.total,
                items: formData.items.map((i: any) => ({
                    ...i,
                    quantity: parseFloat(i.quantity) || 0,
                    rate: parseFloat(i.rate) || 0,
                    gstRate: parseFloat(i.gstRate) || 0,
                    discount: parseFloat(i.discount) || 0,
                })),
                brokerId: formData.brokerId === 'none' ? undefined : formData.brokerId
            };

            await purchaseQuotationApi.update(id, payload);
            toast({ title: 'Success', description: 'Purchase quotation updated' });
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
                        <h1 className="text-lg font-semibold text-blue-500">Edit Quotation: {formData.quotationNumber}</h1>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6 pb-20">
                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div><Label>Vendor</Label>
                                    <Select value={formData.vendorId} onValueChange={v => setFormData({...formData, vendorId: v})}>
                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                                        <SelectContent>{vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div><Label>Date</Label><Input type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} /></div>
                                <div><Label>Valid Until</Label><Input type="date" value={formData.validUntil} onChange={e => setFormData({...formData, validUntil: e.target.value})} /></div>
                            </div>
                        </div>

                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                                <div><Label>Broker</Label>
                                    <Select value={formData.brokerId || 'none'} onValueChange={v => setFormData({...formData, brokerId: v})}>
                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                                        <SelectContent><SelectItem value="none">No Broker</SelectItem>{brokers.map(b => <SelectItem key={b.id} value={b.id}>{b.name}</SelectItem>)}</SelectContent>
                                    </Select>
                                </div>
                                <div><Label>Brokerage (₹)</Label><Input type="number" value={formData.brokerage} onChange={e => setFormData({...formData, brokerage: parseFloat(e.target.value) || 0})} /></div>
                                <div><Label>Cash Discount (%)</Label><Input type="number" value={formData.cd} onChange={e => setFormData({...formData, cd: parseFloat(e.target.value) || 0})} /></div>
                            </div>
                        </div>

                        <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                            <div className="flex justify-between mb-4"><h3 className="font-bold">Items</h3><Button type="button" size="sm" variant="outline" onClick={handleAddItem}>Add Item</Button></div>
                            <div className="space-y-4">
                                {formData.items.map((item: any, idx: number) => (
                                    <div key={idx} className="grid grid-cols-1 md:grid-cols-12 gap-2 items-end border-b pb-4">
                                        <div className="md:col-span-4">
                                            <Label className="text-xs">Item</Label>
                                            <div className="flex gap-1">
                                                <Select value={item.itemId} onValueChange={v => handleItemChange(idx, 'itemId', v)}>
                                                    <SelectTrigger className="w-24"><SelectValue /></SelectTrigger>
                                                    <SelectContent><SelectItem value="custom">Custom</SelectItem>{products.map(p => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}</SelectContent>
                                                </Select>
                                                <Input value={item.title} onChange={e => handleItemChange(idx, 'title', e.target.value)} />
                                            </div>
                                        </div>
                                        <div className="md:col-span-2"><Label className="text-xs">Qty</Label><Input type="number" value={item.quantity} onChange={e => handleItemChange(idx, 'quantity', e.target.value)} /></div>
                                        <div className="md:col-span-2"><Label className="text-xs">Rate</Label><Input type="number" value={item.rate} onChange={e => handleItemChange(idx, 'rate', e.target.value)} /></div>
                                        <div className="md:col-span-2"><Label className="text-xs">GST%</Label><Input type="number" value={item.gstRate} onChange={e => handleItemChange(idx, 'gstRate', e.target.value)} /></div>
                                        <div className="md:col-span-2 flex justify-end"><Button type="button" variant="ghost" size="icon" onClick={() => handleRemoveItem(idx)} className="text-red-500"><Trash2 className="w-4 h-4" /></Button></div>
                                    </div>
                                ))}
                            </div>
                            <div className="mt-4 text-right">
                                <p className="font-bold text-lg">Total: ₹{totals.total.toLocaleString()}</p>
                            </div>
                        </div>

                        <div className="flex justify-end gap-3 mt-8">
                            <Button type="button" variant="ghost" onClick={() => router.push('/purchase-quotations')}>Cancel</Button>
                            <Button type="submit" disabled={submitting} className="bg-blue-600 px-8">
                                {submitting ? <Loader2 className="w-4 h-4 animate-spin mr-2" /> : <Save className="w-4 h-4 mr-2" />} Update Quotation
                            </Button>
                        </div>
                    </form>
                </main>
            </div>
        </div>
    );
}
