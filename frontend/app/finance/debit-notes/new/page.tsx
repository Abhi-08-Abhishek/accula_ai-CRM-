'use client';

import { useState, useEffect, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import {
    Plus, Trash2, Save, X, Undo2,
    ArrowLeft, Search, Calendar, ChevronDown, Check, Loader2,
    Package
} from 'lucide-react';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { vendorApi, billApi, itemApi, debitNoteApi } from '@/lib/api-client';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface Vendor {
    id: string;
    name: string;
}

interface Item {
    id: string;
    title: string;
    description: string;
    rate: number;
    gstRate: number;
}

interface Bill {
    id: string;
    referenceNumber: string;
    date: string;
    totalAmount: number;
    vendorId: string;
}

interface LineItem {
    id: string;
    itemId: string;
    title: string;
    description: string;
    quantity: number;
    rate: number;
    taxRate: number;
}

export default function NewDebitNotePage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const { activeCompany } = useAuth();
    const isDark = theme === 'dark';

    const [vendors, setVendors] = useState<Vendor[]>([]);
    const [bills, setBills] = useState<Bill[]>([]);
    const [items, setItems] = useState<Item[]>([]);
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    // Form State
    const [vendorId, setVendorId] = useState('');
    const [billId, setBillId] = useState('');
    const [date, setDate] = useState(format(new Date(), 'yyyy-MM-dd'));
    const [referenceNumber, setReferenceNumber] = useState('');
    const [reason, setReason] = useState('');
    const [notes, setNotes] = useState('');
    const [lineItems, setLineItems] = useState<LineItem[]>([
        { id: Math.random().toString(), itemId: '', title: '', description: '', quantity: 1, rate: 0, taxRate: 0 }
    ]);

    useEffect(() => {
        if (activeCompany) {
            loadInitialData();
        }
    }, [activeCompany]);

    const loadInitialData = async () => {
        setLoading(true);
        try {
            const [vendorRes, itemRes] = await Promise.all([
                vendorApi.getAll(),
                itemApi.getAll()
            ]);
            setVendors(vendorRes.data.data || vendorRes.data.vendors || []);
            setItems(itemRes.data.items || itemRes.data.data || []);
        } catch (err) {
            toast({
                title: 'Error',
                description: 'Failed to load master data',
                variant: 'destructive',
            });
        } finally {
            setLoading(false);
        }
    };

    // Load bills when vendor changes
    useEffect(() => {
        if (vendorId) {
            loadVendorBills(vendorId);
        } else {
            setBills([]);
            setBillId('');
        }
    }, [vendorId]);

    const loadVendorBills = async (vid: string) => {
        try {
            // Note: In a real app, this might be filtered by vendor on backend
            // For now we'll fetch all and filter client-side if needed, but assuming billApi.getAll() handles it
            const res = await billApi.getAll();
            const allBills = res.data.bills || res.data.data || [];
            const vendorBills = allBills.filter((b: any) => b.vendorId === vid);
            setBills(vendorBills);
        } catch (err) {
            console.error('Failed to load bills', err);
        }
    };

    const addLine = () => {
        setLineItems([...lineItems, {
            id: Math.random().toString(),
            itemId: '',
            title: '',
            description: '',
            quantity: 1,
            rate: 0,
            taxRate: 0
        }]);
    };

    const removeLine = (id: string) => {
        if (lineItems.length === 1) return;
        setLineItems(lineItems.filter(l => l.id !== id));
    };

    const updateLine = (id: string, updates: Partial<LineItem>) => {
        setLineItems(lineItems.map(l => l.id === id ? { ...l, ...updates } : l));
    };

    const handleItemSelect = (id: string, itemId: string) => {
        const item = items.find(i => i.id === itemId);
        if (item) {
            updateLine(id, {
                itemId: item.id,
                title: item.title,
                description: item.description || '',
                rate: item.rate || 0,
                taxRate: item.gstRate || 0
            });
        }
    };

    const totals = useMemo(() => {
        const subtotal = lineItems.reduce((acc, l) => acc + (l.quantity * l.rate), 0);
        const tax = lineItems.reduce((acc, l) => acc + (l.quantity * l.rate * l.taxRate / 100), 0);
        const total = subtotal + tax;
        return { subtotal, tax, total };
    }, [lineItems]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!vendorId) {
            toast({ title: 'Error', description: 'Please select a vendor', variant: 'destructive' });
            return;
        }

        if (lineItems.some(l => !l.title || l.quantity <= 0)) {
            toast({ title: 'Error', description: 'Please fill all line item details', variant: 'destructive' });
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                vendorId,
                billId: billId || undefined,
                date,
                referenceNumber,
                reason,
                notes,
                items: lineItems.map(l => ({
                    description: l.title,
                    quantity: l.quantity,
                    rate: l.rate,
                    taxRate: l.taxRate
                }))
            };

            await debitNoteApi.create(payload);
            toast({ title: 'Success', description: 'Debit note created successfully' });
            router.push('/finance/debit-notes');
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to create debit note',
                variant: 'destructive',
            });
        } finally {
            setSubmitting(false);
        }
    };

    if (loading) {
        return (
            <div className={`flex h-screen items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-amber-600" />
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f7fa]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-16 px-8 flex items-center justify-between border-b ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'
                    }`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="icon" onClick={() => router.back()} className="rounded-full">
                            <ArrowLeft className="w-5 h-5" />
                        </Button>
                        <div>
                            <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>New Debit Note</h1>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Purchase Return / Vendor Credit</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
                        <Button
                            className="bg-amber-600 hover:bg-amber-700 text-white gap-2 shadow-lg shadow-amber-600/20"
                            onClick={handleSubmit}
                            disabled={submitting}
                        >
                            {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                            Save Debit Note
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <div className="max-w-6xl mx-auto space-y-6">
                        {/* Basic Info */}
                        <Card className={`p-6 border-none shadow-xl ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <div className="space-y-2">
                                    <Label>Vendor *</Label>
                                    <Select value={vendorId} onValueChange={setVendorId}>
                                        <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3239]' : ''}>
                                            <SelectValue placeholder="Select Vendor" />
                                        </SelectTrigger>
                                        <SelectContent className={isDark ? 'bg-[#23262d] border-[#2d3239]' : ''}>
                                            {vendors.map(v => <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>)}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-2">
                                    <Label>Associate Bill (Optional)</Label>
                                    <Select value={billId} onValueChange={setBillId} disabled={!vendorId}>
                                        <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3239]' : ''}>
                                            <SelectValue placeholder={!vendorId ? "Select vendor first" : "Select Bill"} />
                                        </SelectTrigger>
                                        <SelectContent className={isDark ? 'bg-[#23262d] border-[#2d3239]' : ''}>
                                            <SelectItem value="none">No specific bill</SelectItem>
                                            {bills.map(b => (
                                                <SelectItem key={b.id} value={b.id}>
                                                    {b.referenceNumber || 'Bill'} ({format(new Date(b.date), 'dd MMM yyyy')}) - ₹{Number(b.totalAmount).toLocaleString('en-IN')}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div className="space-y-2">
                                    <Label>Date</Label>
                                    <div className="relative">
                                        <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                                        <Input
                                            type="date"
                                            value={date}
                                            onChange={(e) => setDate(e.target.value)}
                                            className={`pl-10 ${isDark ? 'bg-[#1a1d21] border-[#2d3239]' : ''}`}
                                        />
                                    </div>
                                </div>

                                <div className="space-y-2">
                                    <Label>Note # / Reference</Label>
                                    <Input
                                        value={referenceNumber}
                                        onChange={(e) => setReferenceNumber(e.target.value)}
                                        placeholder="e.g. DN-2024-001"
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3239]' : ''}
                                    />
                                </div>

                                <div className="md:col-span-2 space-y-2">
                                    <Label>Reason for Return</Label>
                                    <Input
                                        value={reason}
                                        onChange={(e) => setReason(e.target.value)}
                                        placeholder="e.g. Damaged goods, Quality issue"
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3239]' : ''}
                                    />
                                </div>
                            </div>
                        </Card>

                        {/* Line Items */}
                        <Card className={`border-none shadow-xl overflow-hidden ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                            <div className={`p-4 border-b flex items-center justify-between ${isDark ? 'bg-[#1a1d21]/30 border-[#2d3239]' : 'bg-gray-50'}`}>
                                <h3 className="font-semibold flex items-center gap-2">
                                    <Package className="w-4 h-4 text-amber-600" />
                                    Items to Return
                                </h3>
                                <Button variant="outline" size="sm" onClick={addLine} className="gap-2">
                                    <Plus className="w-3 h-3" /> Add Item
                                </Button>
                            </div>
                            <div className="space-y-4 p-4">
                                {lineItems.map((line) => (
                                    <div key={line.id} className={`p-4 rounded-xl border ${isDark ? 'bg-[#1a1d21] border-[#2d3239]' : 'bg-gray-50 border-gray-200'} shadow-sm group`}>
                                        <div className="space-y-4">
                                            {/* Row 1: Item Selection, Title & Quantity */}
                                            <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                                <div className="col-span-1 md:col-span-4">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Select Item</Label>
                                                    <Select value={line.itemId} onValueChange={(v) => handleItemSelect(line.id, v)}>
                                                        <SelectTrigger className={`h-10 ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'}`}>
                                                            <SelectValue placeholder="Select an Item" />
                                                        </SelectTrigger>
                                                        <SelectContent className={isDark ? 'bg-[#23262d] border-[#2d3239]' : ''}>
                                                            {items.map(i => <SelectItem key={i.id} value={i.id}>{i.title}</SelectItem>)}
                                                        </SelectContent>
                                                    </Select>
                                                </div>
                                                <div className="col-span-1 md:col-span-4">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Item Description *</Label>
                                                    <Input
                                                        value={line.title}
                                                        onChange={(e) => updateLine(line.id, { title: e.target.value })}
                                                        placeholder="Enter item name or description"
                                                        className={`h-10 ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'}`}
                                                        required
                                                    />
                                                </div>
                                                <div className="col-span-1 md:col-span-2">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Quantity *</Label>
                                                    <Input
                                                        type="number"
                                                        step="any"
                                                        value={line.quantity}
                                                        onChange={(e) => updateLine(line.id, { quantity: parseFloat(e.target.value) || 0 })}
                                                        className={`h-10 ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'}`}
                                                        required
                                                    />
                                                </div>
                                                <div className="col-span-1 md:col-span-2 flex justify-end">
                                                    <Button
                                                        type="button"
                                                        variant="ghost"
                                                        size="icon"
                                                        onClick={() => removeLine(line.id)}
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
                                                        value={line.rate}
                                                        onChange={(e) => updateLine(line.id, { rate: parseFloat(e.target.value) || 0 })}
                                                        className={`h-10 ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'}`}
                                                        required
                                                    />
                                                </div>
                                                <div className="col-span-1 md:col-span-2">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>GST%</Label>
                                                    <Input
                                                        type="number"
                                                        step="any"
                                                        value={line.taxRate}
                                                        onChange={(e) => updateLine(line.id, { taxRate: parseFloat(e.target.value) || 0 })}
                                                        className={`h-10 ${isDark ? 'bg-[#23262d] border-[#2d3239]' : 'bg-white border-gray-200'}`}
                                                    />
                                                </div>
                                                <div className="col-span-1 md:col-span-8 text-right">
                                                    <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Amount</Label>
                                                    <div className={`h-10 flex items-center justify-end px-3 rounded-md border ${isDark ? 'bg-[#1a1d21] border-[#2d3239] text-white' : 'bg-gray-100 border-gray-200 text-gray-900'} font-bold`}>
                                                        ₹{((line.quantity * line.rate) * (1 + line.taxRate / 100)).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </Card>

                        {/* Totals & Notes */}
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                            <Card className={`p-6 border-none shadow-xl ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                                <Label className="mb-2 block">Notes / Private Remarks</Label>
                                <textarea
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    placeholder="Add notes for internal reference..."
                                    className={`w-full min-h-[120px] rounded-md border p-3 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500 ${isDark ? 'bg-[#1a1d21] border-[#2d3239] text-white' : 'bg-white border-gray-200'
                                        }`}
                                />
                            </Card>

                            <Card className={`p-6 border-none shadow-xl flex flex-col justify-center ${isDark ? 'bg-[#23262d]' : 'bg-white'}`}>
                                <div className="space-y-3">
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-500">Subtotal</span>
                                        <span className="font-medium text-gray-900 dark:text-gray-100">₹{totals.subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                    <div className="flex justify-between text-sm">
                                        <span className="text-gray-500">Tax Amount</span>
                                        <span className="font-medium text-gray-900 dark:text-gray-100">₹{totals.tax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                    <div className="pt-3 border-t border-gray-100 dark:border-[#2d3239] flex justify-between items-center">
                                        <span className="text-base font-bold text-gray-900 dark:text-white">Total Amount</span>
                                        <span className="text-2xl font-black text-amber-600">₹{totals.total.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                                    </div>
                                </div>
                            </Card>
                        </div>

                        <div className="flex justify-end gap-3 pb-8">
                            <Button variant="outline" onClick={() => router.back()}>Cancel</Button>
                            <Button
                                className="bg-amber-600 hover:bg-amber-700 text-white gap-2 shadow-lg shadow-amber-600/20 px-8"
                                onClick={handleSubmit}
                                disabled={submitting}
                            >
                                {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                                Save Debit Note
                            </Button>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
