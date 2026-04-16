'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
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
import { billApi, vendorApi, itemApi } from '@/lib/api-client';
import { ArrowLeft, Plus, Trash2, Building2, Save, Calendar, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface BillItem { id: string; title: string; quantity: number; rate: number; gstRate: number; amount: number; }

export default function NewBillPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [vendors, setVendors] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    // No validation logic here per user request
    // const { validate, getError, clearErrors } = useFormValidation({ schema: createBillSchema });

    const [formData, setFormData] = useState({
        vendorId: searchParams.get('vendor') || '',
        referenceNumber: '',
        date: new Date().toISOString().split('T')[0],
        dueDate: '',
        notes: ''
    });

    const [items, setItems] = useState<BillItem[]>([{ id: '1', title: '', quantity: 1, rate: 0, gstRate: 0, amount: 0 }]);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            fetchVendors();
            fetchProducts();
        }
    }, [user, employee, activeCompany]);

    const fetchVendors = async () => {
        try {
            const res = await vendorApi.getAll();
            setVendors(res.data?.vendors || []);
        } catch (err) { console.error(err); }
    };

    const fetchProducts = async () => {
        try {
            const res = await itemApi.getAll();
            setProducts(res.data?.items || []);
        } catch (err) { console.error(err); }
    };

    const addItem = () => {
        setItems([...items, { id: String(Date.now()), title: '', quantity: 1, rate: 0, gstRate: 0, amount: 0 }]);
    };

    const removeItem = (id: string) => {
        if (items.length > 1) setItems(items.filter(i => i.id !== id));
    };

    const updateItem = (id: string, field: string, value: any) => {
        setItems(items.map(item => {
            if (item.id === id) {
                const updated = { ...item, [field]: value };
                const subtotal = updated.quantity * updated.rate;
                updated.amount = subtotal + (subtotal * updated.gstRate / 100);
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
                    const gstRate = product.gstRate ?? 0;
                    const subtotal = 1 * rate;
                    return { ...item, title: product.title, rate, gstRate, quantity: 1, amount: subtotal + (subtotal * gstRate / 100) };
                }
                return item;
            }));
        }
    };

    const subtotal = items.reduce((sum, i) => sum + (i.quantity * i.rate), 0);
    const gstTotal = items.reduce((sum, i) => sum + ((i.quantity * i.rate) * i.gstRate / 100), 0);
    const grandTotal = subtotal + gstTotal;

    const handleSubmit = async (e: any) => {
        e.preventDefault();

        // Prepare data for validation
        const dataToValidate = { ...formData, items: items.filter(i => i.title), totalAmount: grandTotal, gstAmount: gstTotal };

        // No validation logic here per user request


        // Fallback: basic checks
        if (!formData.vendorId) { toast({ title: 'Error', description: 'Select a vendor', variant: 'destructive' }); return; }
        if (items.every(i => !i.title)) { toast({ title: 'Error', description: 'Add at least one item', variant: 'destructive' }); return; }

        setLoading(true);
        try {
            await billApi.create({ ...formData, items: items.filter(i => i.title), totalAmount: grandTotal, gstAmount: gstTotal });
            toast({ title: 'Success', description: 'Bill created!' });
            router.push('/bills');
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to create bill', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-purple-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.back()} className={isDark ? 'text-gray-300' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>New Bill</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button onClick={handleSubmit} disabled={loading} className="bg-purple-600 hover:bg-purple-700"><Save className="w-4 h-4 mr-1.5" />{loading ? 'Saving...' : 'Save Bill'}</Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /></div>
                    ) : (
                        <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6">
                            {/* Bill Details */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Bill Details</h3>
                                <div className="grid grid-cols-4 gap-4">
                                    <div className="col-span-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Vendor *</Label>
                                        <Select value={formData.vendorId} onValueChange={(v) => setFormData({ ...formData, vendorId: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="Select Vendor" /></SelectTrigger>
                                            <SelectContent className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                                {vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name} ({v.vendorCode})</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Bill Number</Label>
                                        <Input value={formData.referenceNumber} onChange={(e) => setFormData({ ...formData, referenceNumber: e.target.value })} placeholder="Auto-generated" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Bill Date</Label>
                                        <Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Due Date</Label>
                                        <Input type="date" value={formData.dueDate} onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                </div>
                            </motion.div>

                            {/* Items */}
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
                                                                {products.map(p => <SelectItem key={p.id} value={p.id}>{p.title} - ₹{p.rate} (Stock: {p.quantity || 0})</SelectItem>)}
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
                                                            min="0.01"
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
                                                    {activeCompany?.enableGst !== false && (
                                                        <div className="col-span-1 md:col-span-2">
                                                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>GST%</Label>
                                                            <Input
                                                                type="number"
                                                                step="any"
                                                                value={item.gstRate}
                                                                onChange={(e) => updateItem(item.id, 'gstRate', Number(e.target.value))}
                                                                className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                                                            />
                                                        </div>
                                                    )}
                                                    <div className={`col-span-1 ${activeCompany?.enableGst !== false ? 'md:col-span-8' : 'md:col-span-10'} text-right`}>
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

                            {/* Totals */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex justify-between items-start">
                                    <div className="flex-1 max-w-md">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Notes</Label>
                                        <Input value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} placeholder="Internal notes" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="w-72 space-y-2">
                                        <div className="flex justify-between"><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Subtotal</span><span className={isDark ? 'text-white' : ''}>₹{subtotal.toLocaleString('en-IN')}</span></div>
                                        {activeCompany?.enableGst !== false && (
                                            <div className="flex justify-between"><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>GST</span><span className={isDark ? 'text-white' : ''}>₹{gstTotal.toLocaleString('en-IN')}</span></div>
                                        )}
                                        <div className={`flex justify-between pt-2 border-t font-bold text-lg ${isDark ? 'border-[#3d4148] text-white' : ''}`}><span>Total</span><span className="text-purple-500">₹{grandTotal.toLocaleString('en-IN')}</span></div>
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


