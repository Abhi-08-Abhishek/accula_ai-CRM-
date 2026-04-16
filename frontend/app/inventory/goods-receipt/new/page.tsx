'use client';

import { useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useToast } from '@/components/ui/use-toast';
import { Label } from '@/components/ui/label';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { purchaseOrderApi, goodsReceiptApi } from '@/lib/api-client';
import { ArrowLeft, Package, Save, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

interface POItem {
    id: string;
    itemId: string;
    item?: { id: string; name: string; sku?: string };
    description?: string;
    title?: string;
    name?: string;
    quantity: number;
    receivedQty?: number;
}

interface GRNItem {
    itemId: string;
    description: string;
    quantityOrdered: number;
    quantityReceived: number;
    quantityRejected: number;
    rejectionReason: string;
    actualWeight: number;
    qualityStatus: string;
}

export default function NewGoodsReceiptPage() {
    const router = useRouter();
    const searchParams = useSearchParams();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const poId = searchParams.get('poId');

    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [po, setPo] = useState<any>(null);
    const [notes, setNotes] = useState('');
    const [items, setItems] = useState<GRNItem[]>([]);
    // ===== Industrial Logistics =====
    const [logistics, setLogistics] = useState({
        vehicleNumber: '',
        driverName: '',
        driverPhone: '',
        gatePassNumber: '',
        referenceInvoiceNo: '',
    });

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany && poId) {
            fetchPurchaseOrder();
        } else if (!poId) {
            setLoading(false);
        }
    }, [user, employee, activeCompany, poId]);

    const fetchPurchaseOrder = async () => {
        setLoading(true);
        try {
            const res = await purchaseOrderApi.getById(poId!);
            const poData = res.data?.purchaseOrder || res.data;
            setPo(poData);

            // Initialize items from PO
            const grnItems: GRNItem[] = (poData.items || []).map((item: POItem) => ({
                itemId: item.itemId || item.item?.id || '',
                description: item.item?.name || item.description || item.title || item.name || 'Item',
                quantityOrdered: item.quantity,
                quantityReceived: item.quantity - (item.receivedQty || 0), // Default to remaining
                quantityRejected: 0,
                rejectionReason: '',
                actualWeight: 0,
                qualityStatus: 'Passed',
            }));
            setItems(grnItems);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load purchase order', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const updateItem = (index: number, field: keyof GRNItem, value: any) => {
        setItems(prev => {
            const updated = [...prev];
            updated[index] = { ...updated[index], [field]: value };
            return updated;
        });
    };

    const handleSubmit = async () => {
        if (!poId) {
            toast({ title: 'Error', description: 'No purchase order selected', variant: 'destructive' });
            return;
        }

        // Validate at least one item received
        const totalReceived = items.reduce((sum, i) => sum + i.quantityReceived, 0);
        if (totalReceived === 0) {
            toast({ title: 'Error', description: 'At least one item must be received', variant: 'destructive' });
            return;
        }

        setSubmitting(true);
        try {
            await goodsReceiptApi.create({
                purchaseOrderId: poId,
                notes,
                items: items.filter(i => i.quantityReceived > 0 || i.quantityRejected > 0),
                ...logistics
            });
            toast({ title: 'Success', description: 'Goods receipt created successfully' });
            router.push(`/purchase-orders/${poId}`);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to create goods receipt', variant: 'destructive' });
        } finally {
            setSubmitting(false);
        }
    };

    if (authLoading || loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-orange-600" />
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
                        <Button variant="ghost" size="sm" onClick={() => router.back()} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-2" />Back
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <Package className="w-5 h-5 text-orange-500" />
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            New Goods Receipt {po?.poNumber && `for ${po.poNumber}`}
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle />
                        <CompanySwitcher />
                        <Button onClick={handleSubmit} disabled={submitting} className="bg-orange-600 hover:bg-orange-700">
                            {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                            Save Receipt
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!poId ? (
                        <div className={`p-8 text-center rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <Package className="w-12 h-12 mx-auto mb-4 text-gray-400" />
                            <h2 className={`text-lg font-semibold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>No Purchase Order Selected</h2>
                            <p className={`mb-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Please select a purchase order to create a goods receipt.</p>
                            <Button onClick={() => router.push('/purchase-orders')} className="bg-orange-600 hover:bg-orange-700">
                                Go to Purchase Orders
                            </Button>
                        </div>
                    ) : (
                        <div className="max-w-5xl mx-auto space-y-6">
                            {/* PO Info */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div>
                                        <p className={`text-xs uppercase font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>PO Number</p>
                                        <p className={`font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{po?.poNumber}</p>
                                    </div>
                                    <div>
                                        <p className={`text-xs uppercase font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Vendor</p>
                                        <p className={isDark ? 'text-white' : 'text-gray-900'}>{po?.vendor?.name}</p>
                                    </div>
                                    <div>
                                        <p className={`text-xs uppercase font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Status</p>
                                        <p className={isDark ? 'text-white' : 'text-gray-900'}>{po?.status}</p>
                                    </div>
                                    <div>
                                        <p className={`text-xs uppercase font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Amount</p>
                                        <p className={isDark ? 'text-white' : 'text-gray-900'}>₹{po?.totalAmount?.toLocaleString()}</p>
                                    </div>
                                </div>
                            </motion.div>
                            
                            {/* Industrial Logistics Form */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <h3 className={cn("text-sm font-bold mb-4", isDark ? "text-white" : "text-gray-900")}>Logistics & Transport</h3>
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <div>
                                        <Label className="mb-1.5 block">Vehicle Number</Label>
                                        <Input 
                                            placeholder="e.g. HR-55-A-1234"
                                            value={logistics.vehicleNumber}
                                            onChange={(e) => setLogistics({...logistics, vehicleNumber: e.target.value})}
                                            className={cn(isDark && "bg-[#1a1d21] border-[#2d3136]")}
                                        />
                                    </div>
                                    <div>
                                        <Label className="mb-1.5 block">Driver Name</Label>
                                        <Input 
                                            placeholder="John Doe"
                                            value={logistics.driverName}
                                            onChange={(e) => setLogistics({...logistics, driverName: e.target.value})}
                                            className={cn(isDark && "bg-[#1a1d21] border-[#2d3136]")}
                                        />
                                    </div>
                                    <div>
                                        <Label className="mb-1.5 block">Driver Phone</Label>
                                        <Input 
                                            placeholder="+91 9999999999"
                                            value={logistics.driverPhone}
                                            onChange={(e) => setLogistics({...logistics, driverPhone: e.target.value})}
                                            className={cn(isDark && "bg-[#1a1d21] border-[#2d3136]")}
                                        />
                                    </div>
                                    <div>
                                        <Label className="mb-1.5 block">Gate Pass Number</Label>
                                        <Input 
                                            placeholder="GP/2026/001"
                                            value={logistics.gatePassNumber}
                                            onChange={(e) => setLogistics({...logistics, gatePassNumber: e.target.value})}
                                            className={cn(isDark && "bg-[#1a1d21] border-[#2d3136]")}
                                        />
                                    </div>
                                    <div>
                                        <Label className="mb-1.5 block">Reference Invoice No.</Label>
                                        <Input 
                                            placeholder="INV-5566"
                                            value={logistics.referenceInvoiceNo}
                                            onChange={(e) => setLogistics({...logistics, referenceInvoiceNo: e.target.value})}
                                            className={cn(isDark && "bg-[#1a1d21] border-[#2d3136]")}
                                        />
                                    </div>
                                </div>
                            </motion.div>

                            {/* Items Table */}
                            <div className="space-y-4">
                                {items.map((item, idx) => (
                                    <div
                                        key={idx}
                                        className={cn(
                                            "p-4 rounded-xl border shadow-sm space-y-4",
                                            isDark ? "bg-[#1a1d21] border-[#2d3239]" : "bg-gray-50 border-gray-200"
                                        )}
                                    >
                                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                                            <div className="col-span-1 md:col-span-6">
                                                <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Item</Label>
                                                <div className={`p-2 rounded-lg border text-sm font-medium ${isDark ? 'bg-[#23262d] border-[#2d3239] text-white' : 'bg-white border-gray-200 text-gray-900'}`}>
                                                    {item.description}
                                                </div>
                                            </div>
                                            <div className="col-span-1 md:col-span-2">
                                                <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Ordered</Label>
                                                <div className={`p-2 rounded-lg border text-sm text-center font-medium ${isDark ? 'bg-[#23262d] border-[#2d3239] text-gray-300' : 'bg-white border-gray-200 text-gray-700'}`}>
                                                    {item.quantityOrdered}
                                                </div>
                                            </div>
                                            <div className="col-span-1 md:col-span-2">
                                                <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Received *</Label>
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    min={0}
                                                    max={item.quantityOrdered}
                                                    value={item.quantityReceived}
                                                    onChange={(e) => updateItem(idx, 'quantityReceived', parseFloat(e.target.value) || 0)}
                                                    className={cn(isDark && "bg-[#23262d] border-[#2d3239]")}
                                                />
                                            </div>
                                            <div className="col-span-1 md:col-span-2">
                                                <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Actual Weight (MT/Kg)</Label>
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    min={0}
                                                    value={item.actualWeight}
                                                    onChange={(e) => updateItem(idx, 'actualWeight', parseFloat(e.target.value) || 0)}
                                                    className={cn(isDark && "bg-[#23262d] border-[#2d3239]")}
                                                />
                                            </div>
                                            <div className="col-span-1 md:col-span-2">
                                                <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Quality Status</Label>
                                                <select
                                                    value={item.qualityStatus}
                                                    onChange={(e) => updateItem(idx, 'qualityStatus', e.target.value)}
                                                    className={cn(
                                                        "w-full h-10 px-3 rounded-md border text-sm",
                                                        isDark ? "bg-[#23262d] border-[#2d3239] text-white" : "bg-white border-gray-300 text-gray-900"
                                                    )}
                                                >
                                                    <option value="Passed">Passed</option>
                                                    <option value="Rejected">Rejected</option>
                                                    <option value="ConditionallyPassed">Conditionally Passed</option>
                                                </select>
                                            </div>
                                            <div className="col-span-1 md:col-span-2">
                                                <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Rejected Qty</Label>
                                                <Input
                                                    type="number"
                                                    step="any"
                                                    min={0}
                                                    value={item.quantityRejected}
                                                    onChange={(e) => updateItem(idx, 'quantityRejected', parseFloat(e.target.value) || 0)}
                                                    className={cn(isDark && "bg-[#23262d] border-[#2d3239]")}
                                                />
                                            </div>
                                        </div>

                                        {item.quantityRejected > 0 && (
                                            <div className="grid grid-cols-1 gap-4">
                                                <div>
                                                    <Label className={cn("text-xs font-semibold mb-1.5 block", isDark ? "text-gray-400" : "text-gray-500")}>Rejection Reason</Label>
                                                    <Input
                                                        placeholder="Reason for rejection..."
                                                        value={item.rejectionReason}
                                                        onChange={(e) => updateItem(idx, 'rejectionReason', e.target.value)}
                                                        className={cn(isDark && "bg-[#23262d] border-[#2d3239]")}
                                                    />
                                                </div>
                                            </div>
                                        )}
                                    </div>
                                ))}
                            </div>

                            {/* Notes */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <label className={`block text-sm font-medium mb-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>Notes</label>
                                <Textarea
                                    placeholder="Any notes about this goods receipt..."
                                    value={notes}
                                    onChange={(e) => setNotes(e.target.value)}
                                    className={`min-h-[80px] ${isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}`}
                                />
                            </motion.div>
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
