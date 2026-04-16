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
import { Plus, Search, ShieldCheck, Beaker, CheckCircle2, XCircle, AlertTriangle } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export default function QualityVerificationPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [verifications, setVerifications] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [isDialogOpen, setIsDialogOpen] = useState(false);
    const [newQC, setNewQC] = useState({
        referenceType: 'PurchaseOrder',
        referenceId: '',
        status: 'Passed',
        moisture: '',
        broken: '',
        polish: 'Silky',
        notes: ''
    });
    const [availableReferences, setAvailableReferences] = useState<any[]>([]);
    const [fetchingReferences, setFetchingReferences] = useState(false);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) fetchQC();
    }, [user, employee, activeCompany]);

    useEffect(() => {
        if (isDialogOpen) {
            fetchReferences(newQC.referenceType);
        }
    }, [isDialogOpen, newQC.referenceType]);

    const fetchReferences = async (type: string) => {
        setFetchingReferences(true);
        try {
            let res;
            let data = [];
            if (type === 'SalesOrder') {
                res = await salesOrderApi.getAll();
                data = res.data?.salesOrders || res.data?.data || [];
            } else if (type === 'PurchaseOrder') {
                res = await purchaseOrderApi.getAll();
                data = res.data?.purchaseOrders || res.data?.data || [];
            } else if (type === 'DispatchOrder') {
                res = await logisticsSopApi.getLoadingAdvices({ status: 'Verified' });
                data = res.data?.loadingAdvices || [];
            } else if (type === 'GRN') {
                res = await logisticsSopApi.getLoadingAdvices(); // Fetch all and filter or use specific type if backend supports
                const all = res.data?.loadingAdvices || [];
                // Simplified GRN logic: usually purchase loading advice
                data = all.filter((a: any) => a.purchaseOrderId);
            }
            setAvailableReferences(data);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to fetch references', variant: 'destructive' });
        } finally { setFetchingReferences(false); }
    };

    const fetchQC = async () => {
        setLoading(true);
        try {
            const res = await logisticsSopApi.getQualityVerifications();
            setVerifications(res.data?.data || []);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load QC records', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    const handleCreate = async () => {
        try {
            await logisticsSopApi.createQualityVerification({
                referenceType: newQC.referenceType,
                referenceId: newQC.referenceId,
                status: newQC.status,
                notes: newQC.notes,
                parameterDetails: {
                    moisture: parseFloat(newQC.moisture),
                    broken: parseFloat(newQC.broken),
                    polish: newQC.polish
                }
            });
            toast({ title: 'Success', description: 'Quality Verification recorded' });
            setIsDialogOpen(false);
            fetchQC();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const filteredQC = verifications.filter(v =>
        v.referenceId?.toLowerCase().includes(search.toLowerCase()) ||
        v.referenceType?.toLowerCase().includes(search.toLowerCase())
    );

    if (authLoading) return <div className="flex items-center justify-center min-h-screen">...</div>;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Quality Verification</h1>
                        <Badge variant="outline">{verifications.length} checks</Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Dialog open={isDialogOpen} onOpenChange={setIsDialogOpen}>
                            <DialogTrigger asChild>
                                <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700 font-medium">
                                    <Plus className="w-4 h-4 mr-1.5" />New QC Check
                                </Button>
                            </DialogTrigger>
                            <DialogContent className={isDark ? 'bg-[#1e2124] border-[#2d3136] text-white' : ''}>
                                <DialogHeader>
                                    <DialogTitle>Record Quality Parameters</DialogTitle>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <Label>Reference Type</Label>
                                            <Select value={newQC.referenceType} onValueChange={v => setNewQC({...newQC, referenceType: v})}>
                                                <SelectTrigger><SelectValue /></SelectTrigger>
                                                <SelectContent>
                                                    <SelectItem value="PurchaseOrder">Purchase Order</SelectItem>
                                                    <SelectItem value="SalesOrder">Sales Order</SelectItem>
                                                    <SelectItem value="DispatchOrder">Dispatch Order</SelectItem>
                                                    <SelectItem value="GRN">GRN</SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Reference</Label>
                                            <Select 
                                                value={newQC.referenceId} 
                                                onValueChange={(val) => setNewQC({ ...newQC, referenceId: val })}
                                            >
                                                <SelectTrigger>
                                                    <SelectValue placeholder="Select Reference" />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {fetchingReferences ? (
                                                        <div className="p-2 text-center text-xs text-gray-500">Loading...</div>
                                                    ) : availableReferences.length === 0 ? (
                                                        <div className="p-2 text-center text-xs text-gray-500">No references found</div>
                                                    ) : (
                                                        availableReferences.map((ref: any) => (
                                                            <SelectItem key={ref.id} value={ref.id || ref.orderNumber || ref.poNumber || ref.adviceNumber}>
                                                                {ref.orderNumber || ref.poNumber || ref.adviceNumber} ({ref.customer?.name || ref.vendor?.name || ref.truckNumber || 'N/A'})
                                                            </SelectItem>
                                                        ))
                                                    )}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                    <div className="grid grid-cols-3 gap-4">
                                        <div className="space-y-2">
                                            <Label>Moisture (%)</Label>
                                            <Input type="number" placeholder="12.5" value={newQC.moisture} onChange={e => setNewQC({...newQC, moisture: e.target.value})} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Broken (%)</Label>
                                            <Input type="number" placeholder="5.0" value={newQC.broken} onChange={e => setNewQC({...newQC, broken: e.target.value})} />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Polish</Label>
                                            <Input placeholder="Silky / Semi" value={newQC.polish} onChange={e => setNewQC({...newQC, polish: e.target.value})} />
                                        </div>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Status</Label>
                                        <Select value={newQC.status} onValueChange={v => setNewQC({...newQC, status: v})}>
                                            <SelectTrigger><SelectValue /></SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="Passed" className="text-emerald-500">Passed</SelectItem>
                                                <SelectItem value="Failed" className="text-rose-500">Failed</SelectItem>
                                                <SelectItem value="Rejected" className="text-gray-500">Rejected</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label>Notes</Label>
                                        <Input placeholder="Additional observations..." value={newQC.notes} onChange={e => setNewQC({...newQC, notes: e.target.value})} />
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button onClick={handleCreate} className="bg-emerald-600 w-full">Apply QC Pass</Button>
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
                                    <Input placeholder="Search Reference..." value={search} onChange={e => setSearch(e.target.value)} className="pl-9" />
                                </div>
                            </div>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Reference</TableHead>
                                        <TableHead>Parameters</TableHead>
                                        <TableHead>Status</TableHead>
                                        <TableHead>Date</TableHead>
                                        <TableHead>Verified By</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredQC.map(v => (
                                        <TableRow key={v.id}>
                                            <TableCell>
                                                <div className="flex flex-col">
                                                    <span className="text-xs text-gray-500 uppercase font-semibold">{v.referenceType}</span>
                                                    <span className="font-mono font-bold text-blue-500">{v.referenceId}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <div className="flex gap-3 items-center text-sm">
                                                    <Badge variant="outline" className="text-[10px]">M: {v.parameterDetails?.moisture}%</Badge>
                                                    <Badge variant="outline" className="text-[10px]">B: {v.parameterDetails?.broken}%</Badge>
                                                    <Badge variant="outline" className="text-[10px]">P: {v.parameterDetails?.polish}</Badge>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge className={v.status === 'Passed' ? 'bg-emerald-500' : 'bg-rose-500'}>
                                                    {v.status === 'Passed' ? <CheckCircle2 className="w-3 h-3 mr-1" /> : <XCircle className="w-3 h-3 mr-1" />}
                                                    {v.status}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-sm text-gray-500">{new Date(v.performedAt).toLocaleDateString()}</TableCell>
                                            <TableCell className="text-sm">System Admin</TableCell>
                                        </TableRow>
                                    ))}
                                    {filteredQC.length === 0 && (
                                        <TableRow><TableCell colSpan={5} className="text-center py-10 text-gray-500">No QC records found.</TableCell></TableRow>
                                    )}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
