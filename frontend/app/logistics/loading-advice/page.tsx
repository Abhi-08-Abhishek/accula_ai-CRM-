'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { logisticsSopApi, salesOrderApi, purchaseOrderApi } from '@/lib/api-client';
import { Plus, Search, ClipboardList, CheckCircle2, MoreHorizontal, Printer, RefreshCw, Trash2 } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function LoadingAdvicePage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [advices, setAdvices] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [newAdvice, setNewAdvice] = useState({
        salesOrderId: '',
        purchaseOrderId: '',
        truckNumber: '',
        driverName: '',
        location: '',
        plannedWeight: '',
        notes: '',
        brokerName: '',
        destinationCity: '',
        transporterName: '',
        items: [] as any[]
    });
    const [fetchingItems, setFetchingItems] = useState(false);
    const [availableOrders, setAvailableOrders] = useState<any[]>([]);
    const [fetchingOrders, setFetchingOrders] = useState(false);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            fetchAdvices();
        }
    }, [user, employee, activeCompany]);

    useEffect(() => {
        if (isDialogOpen) {
            fetchOrders(newAdvice.salesOrderId !== '' || (!newAdvice.salesOrderId && !newAdvice.purchaseOrderId) ? 'SO' : 'PO');
        }
    }, [isDialogOpen, newAdvice.salesOrderId !== '']);

    const fetchOrders = async (type: 'SO' | 'PO') => {
        setFetchingOrders(true);
        try {
            const res = type === 'SO' ? await salesOrderApi.getAll() : await purchaseOrderApi.getAll();
            setAvailableOrders(res.data?.salesOrders || res.data?.purchaseOrders || res.data?.data || []);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to fetch orders', variant: 'destructive' });
        } finally { setFetchingOrders(false); }
    };

    const fetchAdvices = async () => {
        setLoading(true);
        try {
            const res = await logisticsSopApi.getLoadingAdvices();
            setAdvices(res.data?.loadingAdvices || []);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load loading advice', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    const fetchOrderItems = async (orderId?: string) => {
        const id = orderId || newAdvice.salesOrderId || newAdvice.purchaseOrderId;
        if (!id) return;

        setFetchingItems(true);
        try {
            let res;
            if (newAdvice.salesOrderId) res = await salesOrderApi.getById(id);
            else res = await purchaseOrderApi.getById(id);
            
            const order = res.data?.salesOrder || res.data?.purchaseOrder || res.data?.data || res.data;
            if (order?.items) {
                setNewAdvice({
                    ...newAdvice,
                    brokerName: order.brokerName || order.Broker?.name || '',
                    destinationCity: order.shippingCity || '',
                    transporterName: order.transporterName || '',
                    items: order.items.map((item: any) => ({
                        itemId: item.itemId,
                        description: item.product?.name || item.title || item.description,
                        quantity: item.quantity,
                        weight: item.weight || '',
                        variety: item.variety || '',
                        location: item.location || ''
                    }))
                });
                toast({ title: 'Success', description: 'Items loaded from folder' });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to fetch order items', variant: 'destructive' });
        } finally { setFetchingItems(false); }
    };

    const handleCreate = async () => {
        if (newAdvice.items.length === 0) {
            toast({ title: 'Error', description: 'Please add or fetch items first', variant: 'destructive' });
            return;
        }
        try {
            await logisticsSopApi.createLoadingAdvice({
                ...newAdvice,
                plannedWeight: parseFloat(newAdvice.plannedWeight) || 0
            });
            toast({ title: 'Success', description: 'Loading Advice created' });
            setIsDialogOpen(false);
            fetchAdvices();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleVerify = async (id: string) => {
        if (!confirm('Verify Loading Completion? This will generate a Dispatch Order.')) return;
        try {
            await logisticsSopApi.verifyLoading(id);
            toast({ title: 'Success', description: 'Verified! Dispatch Order generated.' });
            fetchAdvices();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handlePrint = (id: string) => {
        window.open(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/v1/logistics/print/loading-advice/${id}`, '_blank');
    };

    const filteredAdvices = advices.filter(a =>
        a.adviceNumber?.toLowerCase().includes(search.toLowerCase()) ||
        a.truckNumber?.toLowerCase().includes(search.toLowerCase())
    );

    if (authLoading) return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div></div>;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Loading Advice</h1>
                        <Badge variant="outline">{advices.length} pending</Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="bg-indigo-600 hover:bg-indigo-700 font-medium">
                                    <Plus className="w-4 h-4 mr-1.5" />New Advice
                                </Button>
                            </DialogTrigger>
                            <DialogContent className={`${isDark ? 'bg-[#1e2124] border-[#2d3136] text-white' : ''} sm:max-w-[480px] max-h-[90vh] overflow-y-auto p-0`}>
                                <DialogHeader className="p-3 pb-1.5 border-b">
                                    <DialogTitle className="text-sm font-semibold">Issue Loading Advice</DialogTitle>
                                </DialogHeader>
                                <div className="p-3 pt-1.5 space-y-2">
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-0.5">
                                            <Label className="text-[10px] font-medium opacity-70">Link To</Label>
                                            <Select value={newAdvice.salesOrderId !== '' || (!newAdvice.salesOrderId && !newAdvice.purchaseOrderId) ? 'SO' : 'PO'} onValueChange={(v) => {
                                                setNewAdvice({...newAdvice, salesOrderId: v === 'SO' ? ' ' : '', purchaseOrderId: v === 'PO' ? ' ' : '', items: []});
                                                setAvailableOrders([]);
                                            }}>
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="SO">Sales Order</SelectItem>
                                                    <SelectItem value="PO">Purchase Order</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-0.5">
                                            <Label className="text-[10px] font-medium opacity-70">{newAdvice.salesOrderId || (!newAdvice.salesOrderId && !newAdvice.purchaseOrderId) ? 'Sales Order' : 'Purchase Order'}</Label>
                                            <Select 
                                                value={newAdvice.salesOrderId || newAdvice.purchaseOrderId} 
                                                onValueChange={(val) => {
                                                    if (newAdvice.salesOrderId !== '') {
                                                        setNewAdvice({ ...newAdvice, salesOrderId: val });
                                                    } else {
                                                        setNewAdvice({ ...newAdvice, purchaseOrderId: val });
                                                    }
                                                    fetchOrderItems(val);
                                                }}
                                            >
                                                <SelectTrigger className="h-8 text-xs">
                                                    <SelectValue placeholder="Select Order" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {fetchingOrders ? (
                                                        <div className="p-2 text-center text-xs text-gray-500">Loading...</div>
                                                    ) : availableOrders.length === 0 ? (
                                                        <div className="p-2 text-center text-xs text-gray-500">No orders found</div>
                                                    ) : (
                                                        availableOrders.map((order: any) => (
                                                            <SelectItem key={order.id} value={order.id || order.orderNumber || order.poNumber}>
                                                                {order.orderNumber || order.poNumber} ({order.customer?.name || order.vendor?.name || 'N/A'})
                                                            </SelectItem>
                                                        ))
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-0.5">
                                            <Label className="text-[10px] font-medium opacity-70">Broker Name</Label>
                                            <Input className="h-8 text-xs" placeholder="Enter Broker" value={newAdvice.brokerName} onChange={e => setNewAdvice({...newAdvice, brokerName: e.target.value})} />
                                        </div>
                                        <div className="space-y-0.5">
                                            <Label className="text-[10px] font-medium opacity-70">Destination City</Label>
                                            <Input className="h-8 text-xs" placeholder="Enter City" value={newAdvice.destinationCity} onChange={e => setNewAdvice({...newAdvice, destinationCity: e.target.value})} />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-0.5">
                                            <Label className="text-[10px] font-medium opacity-70">Transporter Name</Label>
                                            <Input className="h-8 text-xs" placeholder="Enter Transporter" value={newAdvice.transporterName} onChange={e => setNewAdvice({...newAdvice, transporterName: e.target.value})} />
                                        </div>
                                        <div className="flex gap-1.5 items-end">
                                            <div className="flex-1 space-y-0.5">
                                                <Label className="text-[10px] font-medium opacity-70">Truck Number</Label>
                                                <Input className="h-8 text-xs" placeholder="RJ 14 GB 1234" value={newAdvice.truckNumber} onChange={e => setNewAdvice({...newAdvice, truckNumber: e.target.value.toUpperCase()})} />
                                            </div>
                                            <Button variant="outline" size="sm" className="h-8 px-2 text-[10px]" onClick={() => fetchOrderItems()} disabled={fetchingItems}>
                                                <RefreshCw className={`w-3 h-3 mr-1 ${fetchingItems ? 'animate-spin' : ''}`} />
                                                Load
                                            </Button>
                                        </div>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label className="text-[10px] font-medium opacity-70">Items to Load</Label>
                                        <div className="border rounded-md p-1 space-y-1 max-h-28 overflow-y-auto bg-gray-50/30 dark:bg-gray-900/30">
                                            {newAdvice.items.length === 0 && <p className="text-[9px] text-gray-500 text-center py-1.5">No items loaded.</p>}
                                            {newAdvice.items.map((item, idx) => (
                                                <div key={idx} className="flex gap-1 items-center bg-white dark:bg-gray-800 p-1 rounded border border-gray-100 dark:border-gray-700">
                                                    <div className="flex-1 text-[10px] font-medium leading-none truncate">{item.description}</div>
                                                    <Input className="w-16 h-7 text-[10px] px-1" placeholder="Var" value={item.variety} onChange={e => {
                                                        const its = [...newAdvice.items];
                                                        its[idx].variety = e.target.value;
                                                        setNewAdvice({...newAdvice, items: its});
                                                    }} />
                                                    <Input className="w-12 h-7 text-[10px] px-1" type="number" value={item.quantity} onChange={e => {
                                                        const its = [...newAdvice.items];
                                                        its[idx].quantity = e.target.value;
                                                        setNewAdvice({...newAdvice, items: its});
                                                    }} />
                                                    <Input className="w-16 h-7 text-[10px] px-1" placeholder="Loc" value={item.location} onChange={e => {
                                                        const its = [...newAdvice.items];
                                                        its[idx].location = e.target.value;
                                                        setNewAdvice({...newAdvice, items: its});
                                                    }} />
                                                    <Button variant="ghost" size="icon" className="h-6 w-6 text-red-500" onClick={() => {
                                                        const its = newAdvice.items.filter((_, i) => i !== idx);
                                                        setNewAdvice({...newAdvice, items: its});
                                                    }}>
                                                        <Trash2 className="w-3 h-3" />
                                                    </Button>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                        <div className="space-y-0.5">
                                            <Label className="text-[10px] font-medium opacity-70">Planned Weight (kg)</Label>
                                            <Input className="h-8 text-xs" type="number" placeholder="0.00" value={newAdvice.plannedWeight} onChange={e => setNewAdvice({...newAdvice, plannedWeight: e.target.value})} />
                                        </div>
                                        <div className="space-y-0.5">
                                            <Label className="text-[10px] font-medium opacity-70">Driver Name</Label>
                                            <Input className="h-8 text-xs" placeholder="Optional" value={newAdvice.driverName} onChange={e => setNewAdvice({...newAdvice, driverName: e.target.value})} />
                                        </div>
                                    </div>
                                    <div className="space-y-0.5">
                                        <Label className="text-[10px] font-medium opacity-70">Loading Location / Bin</Label>
                                        <Input className="h-8 text-xs" placeholder="E.g. Warehouse A, Bin 12" value={newAdvice.location} onChange={e => setNewAdvice({...newAdvice, location: e.target.value})} />
                                    </div>
                                </div>
                                <DialogFooter className="p-3 pt-0">
                                    <Button onClick={handleCreate} className="bg-indigo-600 w-full sm:w-auto h-8 text-xs font-medium">Issue Advice</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-6xl mx-auto space-y-6">
                        <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                            <div className="p-4 border-b flex items-center gap-4">
                                <div className="relative flex-1 max-w-md">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                                    <Input placeholder="Search Advice or Truck #" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                                </div>
                            </div>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Advice #</TableHead>
                                        <TableHead>Truck #</TableHead>
                                        <TableHead>Order Link</TableHead>
                                        <TableHead>Location</TableHead>
                                        <TableHead>Planned Weight</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredAdvices.map(a => (
                                        <TableRow key={a.id}>
                                            <TableCell className="font-mono">{a.adviceNumber}</TableCell>
                                            <TableCell className="font-bold">{a.truckNumber}</TableCell>
                                            <TableCell>{a.salesOrder?.orderNumber || a.purchaseOrder?.poNumber || '-'}</TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5 text-gray-500">
                                                    <ClipboardList className="w-3.5 h-3.5" />
                                                    {a.location}
                                                </div>
                                            </TableCell>
                                            <TableCell>{a.plannedWeight} kg</TableCell>
                                            <TableCell>
                                                <Badge className={a.status === 'Pending' ? 'bg-amber-500' : 'bg-green-500'}>{a.status}</Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {a.status === 'Pending' && (
                                                    <Button variant="outline" size="sm" onClick={() => handleVerify(a.id)} className="text-green-600 border-green-600 hover:bg-green-50">
                                                        <CheckCircle2 className="w-4 h-4 mr-1.5" />
                                                        Verify Load
                                                    </Button>
                                                )}
                                                <Button variant="ghost" size="sm" onClick={() => handlePrint(a.id)} className="text-gray-500 ml-1">
                                                    <Printer className="w-4 h-4" />
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
