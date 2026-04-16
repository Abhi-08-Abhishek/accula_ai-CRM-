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
import { Plus, Search, Truck, ArrowRight, Clock, CheckCircle2, MapPin, Navigation, Printer } from 'lucide-react';
import { motion } from 'framer-motion';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function GatePassPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [gatePasses, setGatePasses] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [isOutDialogOpen, setIsOutDialogOpen] = useState(false);
    const [selectedPassId, setSelectedPassId] = useState<string | null>(null);
    const [outWeight, setOutWeight] = useState('');
    const [newPass, setNewPass] = useState({
        truckNumber: '',
        driverName: '',
        driverPhone: '',
        transporterName: '',
        transporterPhone: '',
        weightIn: '',
        grossWeight: '',
        tareWeight: '',
        type: 'INBOUND' as 'INBOUND' | 'OUTBOUND',
        referenceType: 'PurchaseOrder' as 'PurchaseOrder' | 'SalesOrder',
        referenceId: ''
    });
    const [availableOrders, setAvailableOrders] = useState<any[]>([]);
    const [fetchingOrders, setFetchingOrders] = useState(false);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            fetchPasses();
        }
    }, [user, employee, activeCompany]);

    useEffect(() => {
        if (isDialogOpen) {
            fetchOrders(newPass.referenceType === 'SalesOrder' ? 'SO' : 'PO');
        }
    }, [isDialogOpen, newPass.referenceType]);

    const fetchOrders = async (type: 'SO' | 'PO') => {
        setFetchingOrders(true);
        try {
            const res = type === 'SO' ? await salesOrderApi.getAll() : await purchaseOrderApi.getAll();
            setAvailableOrders(res.data?.salesOrders || res.data?.purchaseOrders || res.data?.data || []);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to fetch orders', variant: 'destructive' });
        } finally { setFetchingOrders(false); }
    };

    const fetchPasses = async () => {
        setLoading(true);
        try {
            const res = await logisticsSopApi.getGatePasses();
            setGatePasses(res.data?.gatePasses || []);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load gate passes', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    const handleCreate = async () => {
        try {
            await logisticsSopApi.createGatePass({
                ...newPass,
                weightIn: parseFloat(newPass.weightIn) || 0,
                grossWeight: parseFloat(newPass.grossWeight) || 0,
                tareWeight: parseFloat(newPass.tareWeight) || 0,
            });
            toast({ title: 'Success', description: 'Gate Pass created' });
            setIsDialogOpen(false);
            fetchPasses();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleGateOut = async () => {
        if (!selectedPassId || !outWeight) return;
        try {
            await logisticsSopApi.recordGateOut(selectedPassId, { outWeight: parseFloat(outWeight) });
            toast({ title: 'Success', description: 'Vehicle Gated Out' });
            setIsOutDialogOpen(false);
            setOutWeight('');
            fetchPasses();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handlePrint = (id: string) => {
        window.open(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/v1/logistics/print/gate-pass/${id}`, '_blank');
    };

    const filteredPasses = gatePasses.filter(p =>
        p.gatePassNumber?.toLowerCase().includes(search.toLowerCase()) ||
        p.truckNumber?.toLowerCase().includes(search.toLowerCase())
    );

    if (authLoading) return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div></div>;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Gate Management</h1>
                        <Badge variant="outline">{gatePasses.length} records</Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="bg-blue-600 hover:bg-blue-700 font-medium">
                                    <Plus className="w-4 h-4 mr-1.5" />New Entry
                                </Button>
                            </DialogTrigger>
                            <DialogContent className={`${isDark ? 'bg-[#1e2124] border-[#2d3136] text-white' : ''} sm:max-w-[550px] max-h-[95vh] overflow-y-auto p-0`}>
                                <DialogHeader className="p-4 pb-2 border-b">
                                    <DialogTitle className="text-base font-semibold">Vehicle Entry / Gate Pass</DialogTitle>
                                </DialogHeader>
                                <div className="p-4 pt-2 space-y-3">
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">Truck Number</Label>
                                            <Input className="h-9 text-sm" placeholder="RJ 14 GB 1234" value={newPass.truckNumber} onChange={e => setNewPass({...newPass, truckNumber: e.target.value.toUpperCase()})} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">Type</Label>
                                            <Select value={newPass.type} onValueChange={(v: any) => setNewPass({...newPass, type: v})}>
                                                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="INBOUND">Inbound (Purchase)</SelectItem>
                                                    <SelectItem value="OUTBOUND">Outbound (Sale)</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">Driver Name</Label>
                                            <Input className="h-9 text-sm" placeholder="Name" value={newPass.driverName} onChange={e => setNewPass({...newPass, driverName: e.target.value})} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">Driver Phone</Label>
                                            <Input className="h-9 text-sm" placeholder="Phone" value={newPass.driverPhone} onChange={e => setNewPass({...newPass, driverPhone: e.target.value})} />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">Transporter Name</Label>
                                            <Input className="h-9 text-sm" placeholder="Company Name" value={newPass.transporterName} onChange={e => setNewPass({...newPass, transporterName: e.target.value})} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">Transporter Phone</Label>
                                            <Input className="h-9 text-sm" placeholder="Phone" value={newPass.transporterPhone} onChange={e => setNewPass({...newPass, transporterPhone: e.target.value})} />
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-2 gap-3">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">Reference Type</Label>
                                            <Select value={newPass.referenceType} onValueChange={(v: any) => setNewPass({...newPass, referenceType: v})}>
                                                <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="PurchaseOrder">Purchase Order</SelectItem>
                                                    <SelectItem value="SalesOrder">Sales Order</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">{newPass.referenceType === 'SalesOrder' ? 'Sales Order' : 'Purchase Order'}</Label>
                                            <Select 
                                                value={newPass.referenceId} 
                                                onValueChange={(val) => setNewPass({ ...newPass, referenceId: val })}
                                            >
                                                <SelectTrigger className="h-9 text-sm">
                                                    <SelectValue placeholder="Select Order" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {fetchingOrders ? (
                                                        <div className="p-2 text-center text-[10px] text-gray-500">Loading...</div>
                                                    ) : availableOrders.length === 0 ? (
                                                        <div className="p-2 text-center text-[10px] text-gray-500">No orders found</div>
                                                    ) : (
                                                        availableOrders.map((order: any) => (
                                                            <SelectItem key={order.id} value={order.id || order.orderNumber || order.poNumber} className="text-xs">
                                                                {order.orderNumber || order.poNumber} ({order.customer?.name || order.vendor?.name || 'N/A'})
                                                            </SelectItem>
                                                        ))
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-3 pt-1 border-t">
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">In-Weight (kg)</Label>
                                            <Input className="h-9 text-sm" type="number" placeholder="Net" value={newPass.weightIn} onChange={e => setNewPass({...newPass, weightIn: e.target.value})} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">Gross Weight</Label>
                                            <Input className="h-9 text-sm" type="number" placeholder="Gross" value={newPass.grossWeight} onChange={e => setNewPass({...newPass, grossWeight: e.target.value})} />
                                        </div>
                                        <div className="space-y-1">
                                            <Label className="text-xs font-medium">Tare Weight</Label>
                                            <Input className="h-9 text-sm" type="number" placeholder="Empty" value={newPass.tareWeight} onChange={e => setNewPass({...newPass, tareWeight: e.target.value})} />
                                        </div>
                                    </div>
                                </div>
                                <DialogFooter className="p-4 pt-0">
                                    <Button onClick={handleCreate} className="bg-blue-600 w-full sm:w-auto h-9 text-sm">Register Entry</Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-6xl mx-auto space-y-6">
                        <div className="grid grid-cols-3 gap-4">
                            <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                                <p className="text-xs text-gray-500 uppercase">Vehicles In-Plant</p>
                                <p className="text-2xl font-bold text-blue-500">{gatePasses.filter(p => p.status === 'InPlant').length}</p>
                            </div>
                            <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                                <p className="text-xs text-gray-500 uppercase">Inbound Today</p>
                                <p className="text-2xl font-bold text-emerald-500">{gatePasses.filter(p => p.type === 'INBOUND').length}</p>
                            </div>
                            <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                                <p className="text-xs text-gray-500 uppercase">Outbound Today</p>
                                <p className="text-2xl font-bold text-indigo-500">{gatePasses.filter(p => p.type === 'OUTBOUND').length}</p>
                            </div>
                        </div>

                        <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                            <div className="p-4 border-b flex items-center gap-4">
                                <div className="relative flex-1 max-w-md">
                                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
                                    <Input placeholder="Search Truck or Pass #" value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                                </div>
                            </div>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Pass #</TableHead>
                                        <TableHead>Truck #</TableHead>
                                        <TableHead>Type</TableHead>
                                        <TableHead>Driver</TableHead>
                                        <TableHead>Weight (Net/Gross)</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead className="text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredPasses.map(p => (
                                        <TableRow key={p.id}>
                                            <TableCell className="font-mono">{p.gatePassNumber}</TableCell>
                                            <TableCell className="font-bold">{p.truckNumber}</TableCell>
                                            <TableCell>
                                                <Badge variant={p.type === 'INBOUND' ? 'default' : 'secondary'}>{p.type}</Badge>
                                            </TableCell>
                                            <TableCell>{p.driverName}</TableCell>
                                            <TableCell>{p.weightIn || 0} / {p.grossWeight || 0} kg</TableCell>
                                            <TableCell>
                                                <Badge className={p.status === 'InPlant' ? 'bg-blue-500' : 'bg-gray-500'}>{p.status}</Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                    <div className="flex items-center justify-end gap-1">
                                                        {p.status === 'InPlant' && (
                                                            <Button variant="outline" size="sm" onClick={() => { setSelectedPassId(p.id); setIsOutDialogOpen(true); }} className="text-orange-500 border-orange-500 hover:bg-orange-50">
                                                                Gate Out
                                                            </Button>
                                                        )}
                                                        <Button variant="ghost" size="sm" onClick={() => handlePrint(p.id)} className="text-gray-500">
                                                            <Printer className="w-4 h-4" />
                                                        </Button>
                                                    </div>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </main>

                <Dialog open={isOutDialogOpen} onOpenChange={setIsOutDialogOpen}>
                    <DialogContent className={`${isDark ? 'bg-[#1e2124] border-[#2d3136] text-white' : ''} sm:max-w-[425px] p-0 overflow-hidden`}>
                        <DialogHeader className="p-4 pb-2 border-b">
                            <DialogTitle className="text-base font-semibold">Vehicle Gate-Out</DialogTitle>
                        </DialogHeader>
                        <div className="p-4 space-y-3">
                            <div className="flex items-center justify-between bg-blue-50 dark:bg-blue-900/20 p-2 rounded-md border border-blue-100 dark:border-blue-800">
                                <Label className="text-xs font-semibold text-blue-700 dark:text-blue-400">Recording Mode</Label>
                                <Badge variant="outline" className="text-[10px] bg-white dark:bg-blue-950 border-blue-200">Split-Weight</Badge>
                            </div>
                            <div className="space-y-1.5">
                                <Label className="text-xs font-medium">Outbound Weight (kg)</Label>
                                <Input 
                                    className="h-10 text-base font-semibold"
                                    type="number" 
                                    placeholder="Enter weighbridge reading" 
                                    value={outWeight} 
                                    onChange={e => setOutWeight(e.target.value)} 
                                    autoFocus
                                />
                                <p className="text-[10px] text-gray-500 italic px-1">Net Weight = |Weight In - Weight Out|</p>
                            </div>
                        </div>
                        <DialogFooter className="p-4 pt-0 flex gap-2 sm:gap-0">
                            <Button variant="outline" size="sm" onClick={() => setIsOutDialogOpen(false)} className="h-9">Cancel</Button>
                            <Button onClick={handleGateOut} className="bg-orange-600 hover:bg-orange-700 h-9 px-4 text-sm">Verify & Finalize</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}
