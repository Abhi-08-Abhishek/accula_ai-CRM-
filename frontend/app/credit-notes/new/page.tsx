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
import { Textarea } from '@/components/ui/textarea';
import { creditNoteApi, customerApi, itemApi } from '@/lib/api-client';
import { ArrowLeft, Plus, Trash2, Building2, Save } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface CreditNoteItem { id: string; title: string; quantity: number; rate: number; taxRate: number; amount: number; hsnCode?: string; unit?: string; }

export default function NewCreditNotePage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [customers, setCustomers] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);

    const [formData, setFormData] = useState({
        customerId: '', referenceNumber: '', date: new Date().toISOString().split('T')[0], reason: '', notes: '',
        // Shipping Address
        shippingName: '', shippingAddress: '', shippingCity: '', shippingState: '',
        shippingPincode: '', shippingGstin: '', shippingPhone: '',
        // Transport Details
        vehicleNumber: '', driverName: '', driverLicense: '', driverMobile: '',
        truckOwner: '', engineNumber: '', chassisNumber: '', transporterName: '',
        transporterPhone: '', biltyNumber: '', saleOrderNumber: '',
        reverseCharge: false, salesPersonName: '',
    });

    const [items, setItems] = useState<CreditNoteItem[]>([{ id: '1', title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, hsnCode: '', unit: 'Nos' }]);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) { fetchCustomers(); fetchProducts(); }
    }, [user, employee, activeCompany]);

    const fetchCustomers = async () => { try { const res = await customerApi.getAll(); setCustomers(res.data?.customers || []); } catch (err) { console.error(err); } };
    const fetchProducts = async () => { try { const res = await itemApi.getAll(); setProducts(res.data?.items || []); } catch (err) { console.error(err); } };

    const addItem = () => setItems([...items, { id: String(Date.now()), title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, hsnCode: '', unit: 'Nos' }]);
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
                    return { ...item, title: product.title, rate, taxRate, quantity: 1, amount: rate * (1 + taxRate / 100), hsnCode: product.hsnCode || '', unit: product.unit || 'Nos' };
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
        if (!formData.customerId) { toast({ title: 'Error', description: 'Select a customer', variant: 'destructive' }); return; }
        if (items.every(i => !i.title)) { toast({ title: 'Error', description: 'Add at least one item', variant: 'destructive' }); return; }

        setLoading(true);
        try {
            await creditNoteApi.create({
                ...formData,
                items: items.filter(i => i.title).map(i => ({
                    ...i,
                    hsnCode: i.hsnCode || undefined,
                    unit: i.unit || 'Nos'
                }))
            });
            toast({ title: 'Success', description: 'Credit note created!' });
            router.push('/credit-notes');
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-green-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.back()} className={isDark ? 'text-gray-300' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>New Credit Note</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button onClick={handleSubmit} disabled={loading} className="bg-green-600 hover:bg-green-700"><Save className="w-4 h-4 mr-1.5" />{loading ? 'Saving...' : 'Save'}</Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /></div>
                    ) : (
                        <form onSubmit={handleSubmit} className="max-w-5xl mx-auto space-y-6">
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Credit Note Details</h3>
                                <div className="grid grid-cols-3 gap-4">
                                    <div className="col-span-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Customer *</Label>
                                        <Select value={formData.customerId} onValueChange={(v) => setFormData({ ...formData, customerId: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="Select Customer" /></SelectTrigger>
                                            <SelectContent className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>{customers.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                                        </Select>
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Date</Label>
                                        <Input type="date" value={formData.date} onChange={(e) => setFormData({ ...formData, date: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-3">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Reason for Credit</Label>
                                        <Textarea value={formData.reason} onChange={(e) => setFormData({ ...formData, reason: e.target.value })} placeholder="Return, discount, correction..." className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                </div>
                            </motion.div>

                            {/* Shipping & Transport Sections */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.05 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Shipping & Logistics</h3>
                                <div className="grid grid-cols-4 gap-4">
                                    <div className="col-span-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Shipping Address</Label>
                                        <Input value={formData.shippingAddress} onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })} placeholder="Street address" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Vehicle Number</Label>
                                        <Input value={formData.vehicleNumber} onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })} placeholder="MH-12-AB-1234" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                    <div className="col-span-1">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Transporter</Label>
                                        <Input value={formData.transporterName} onChange={(e) => setFormData({ ...formData, transporterName: e.target.value })} placeholder="Partner Name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                                    </div>
                                </div>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="p-4 border-b flex justify-between items-center">
                                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Items</h3>
                                    <Button type="button" size="sm" variant="outline" onClick={addItem} className={isDark ? 'border-[#3d4148]' : ''}><Plus className="w-4 h-4 mr-1" />Add</Button>
                                </div>
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Item</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Qty</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Rate</TableHead>
                                            {activeCompany?.enableGst !== false && (
                                                <>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Tax %</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>HSN</TableHead>
                                                </>
                                            )}
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                            <TableHead></TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {items.map((item) => (
                                            <TableRow key={item.id} className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableCell>
                                                    <Select value="" onValueChange={(v) => selectProduct(item.id, v)}>
                                                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder={item.title || "Select"} /></SelectTrigger>
                                                        <SelectContent className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>{products.map(p => <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>)}</SelectContent>
                                                    </Select>
                                                </TableCell>
                                                <TableCell><Input type="number" step="any" min="0" value={item.quantity} onChange={(e) => updateItem(item.id, 'quantity', Number(e.target.value))} className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} /></TableCell>
                                                <TableCell><Input type="number" step="any" value={item.rate} onChange={(e) => updateItem(item.id, 'rate', Number(e.target.value))} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></TableCell>
                                                {activeCompany?.enableGst !== false && (
                                                    <>
                                                        <TableCell><Input type="number" step="any" value={item.taxRate} onChange={(e) => updateItem(item.id, 'taxRate', Number(e.target.value))} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></TableCell>
                                                        <TableCell><Input value={item.hsnCode} onChange={(e) => updateItem(item.id, 'hsnCode', e.target.value)} placeholder="HSN" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></TableCell>
                                                    </>
                                                )}
                                                <TableCell className={`text-right font-medium ${isDark ? 'text-white' : ''}`}>₹{item.amount.toLocaleString('en-IN')}</TableCell>
                                                <TableCell><Button type="button" variant="ghost" size="sm" onClick={() => removeItem(item.id)} className="text-red-500"><Trash2 className="w-4 h-4" /></Button></TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </motion.div>

                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex justify-end">
                                    <div className="w-72 space-y-2">
                                        <div className="flex justify-between"><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Subtotal</span><span className={isDark ? 'text-white' : ''}>₹{subtotal.toLocaleString('en-IN')}</span></div>
                                        {activeCompany?.enableGst !== false && (
                                            <div className="flex justify-between text-sm text-gray-500"><span>Tax Total</span><span>₹{taxTotal.toLocaleString('en-IN')}</span></div>
                                        )}
                                        <div className={`flex justify-between pt-2 border-t font-bold text-lg ${isDark ? 'border-[#3d4148] text-white' : ''}`}><span>Credit Total</span><span className="text-green-500">₹{grandTotal.toLocaleString('en-IN')}</span></div>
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


