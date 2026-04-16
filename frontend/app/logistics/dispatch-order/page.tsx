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
import { logisticsSopApi } from '@/lib/api-client';
import { Search, ShieldCheck, FileText, Truck, Weight, CheckCircle2, Printer } from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogTrigger } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";

export default function DispatchOrderPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [dispatches, setDispatches] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [isVerifyOpen, setIsVerifyOpen] = useState(false);
    const [selectedDispatch, setSelectedDispatch] = useState<any>(null);
    const [verification, setVerification] = useState({
        status: 'PASSED' as 'PASSED' | 'FAILED' | 'REJECTED',
        notes: '',
        moisture: '',
        broken: '',
        polish: 'Silky'
    });

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) fetchDispatches();
    }, [user, employee, activeCompany]);

    const fetchDispatches = async () => {
        setLoading(true);
        try {
            // Reusing loading advice endpoint for now or adding a new one
            const res = await logisticsSopApi.getLoadingAdvices({ status: 'Verified' });
            // In a real scenario, this would be a dedicated Dispatch Order API
            setDispatches(res.data?.loadingAdvices || []);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load dispatch orders', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    const handleQualityVerify = async () => {
        if (!selectedDispatch) return;
        try {
            await logisticsSopApi.verifyQuality(selectedDispatch.id, {
                notes: verification.notes,
                parameterDetails: {
                    moisture: parseFloat(verification.moisture) || 0,
                    broken: parseFloat(verification.broken) || 0,
                    polish: verification.polish
                }
            });
            toast({ title: 'Success', description: 'Quality Verification recorded' });
            setIsVerifyOpen(false);
            fetchDispatches();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handlePrint = (id: string) => {
        window.open(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000'}/v1/logistics/print/dispatch-order/${id}`, '_blank');
    };

    const filteredDispatches = dispatches.filter(d =>
        d.adviceNumber?.toLowerCase().includes(search.toLowerCase()) ||
        d.truckNumber?.toLowerCase().includes(search.toLowerCase())
    );

    if (authLoading) return <div className="flex items-center justify-center min-h-screen"><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div></div>;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Dispatch Orders</h1>
                        <Badge variant="outline">{dispatches.length} active</Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button size="sm" onClick={() => router.push('/invoices/new')} className="bg-emerald-600 hover:bg-emerald-700">
                            <FileText className="w-4 h-4 mr-1.5" />Billed & Weight Verified
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-6xl mx-auto space-y-6">
                        <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white'}`}>
                            <div className="p-4 border-b flex items-center gap-4">
                                <Search className="w-4 h-4 text-gray-400" />
                                <Input placeholder="Search Truck or Order #" value={search} onChange={e => setSearch(e.target.value)} className="max-w-md" />
                            </div>
                            <Table>
                                <TableHeader>
                                    <TableRow>
                                        <TableHead>Order # (DO)</TableHead>
                                        <TableHead>Truck #</TableHead>
                                        <TableHead>Reference SO</TableHead>
                                        <TableHead>Actual Weight</TableHead>
                                        <TableHead>Quality Status</TableHead>
                                        <TableHead className="text-right">Action</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {filteredDispatches.map(d => (
                                        <TableRow key={d.id}>
                                            <TableCell className="font-mono">DO-{d.adviceNumber?.split('-')[2]}</TableCell>
                                            <TableCell className="font-bold">{d.truckNumber}</TableCell>
                                            <TableCell>{d.salesOrder?.orderNumber || 'SO-1012'}</TableCell>
                                            <TableCell>
                                                <div className="flex items-center gap-1.5">
                                                    <Weight className="w-3.5 h-3.5 text-gray-400" />
                                                    {d.actualWeight || d.plannedWeight} kg
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge className={d.qualityStatus === 'Verified' ? 'bg-emerald-500' : 'bg-amber-500'}>
                                                    {d.qualityStatus || 'Pending QC'}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="text-right">
                                                {!d.qualityStatus ? (
                                                    <Button variant="outline" size="sm" onClick={() => { setSelectedDispatch(d); setIsVerifyOpen(true); }} className="text-amber-600 border-amber-600">
                                                        <ShieldCheck className="w-4 h-4 mr-1.5" />
                                                        Verify Quality
                                                    </Button>
                                                ) : (
                                                    <>
                                                        <Button variant="ghost" size="sm" className="text-emerald-600" onClick={() => router.push(`/invoices/new?dispatchId=${d.id}`)}>
                                                            <CheckCircle2 className="w-4 h-4 mr-1.5" />
                                                            Generate Invoice
                                                        </Button>
                                                        <Button variant="ghost" size="sm" onClick={() => handlePrint(d.id)} className="text-gray-500 ml-1">
                                                            <Printer className="w-4 h-4" />
                                                        </Button>
                                                    </>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                </main>

                <Dialog open={isVerifyOpen} onOpenChange={setIsVerifyOpen}>
                    <DialogContent className={isDark ? 'bg-[#1e2124] border-[#2d3136] text-white' : ''}>
                        <DialogHeader>
                            <DialogTitle>Quality Verification Check</DialogTitle>
                        </DialogHeader>
                        <div className="space-y-4 py-4">
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Moisture (%)</Label>
                                    <Input type="number" placeholder="12.5" value={verification.moisture} onChange={e => setVerification({...verification, moisture: e.target.value})} />
                                </div>
                                <div className="space-y-2">
                                    <Label>Broken (%)</Label>
                                    <Input type="number" placeholder="5.0" value={verification.broken} onChange={e => setVerification({...verification, broken: e.target.value})} />
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <Label>Polish Type</Label>
                                    <Input placeholder="Silky / Semi" value={verification.polish} onChange={e => setVerification({...verification, polish: e.target.value})} />
                                </div>
                                <div className="space-y-2">
                                    <Label>Overall Status</Label>
                                    <Select value={verification.status} onValueChange={(v: any) => setVerification({...verification, status: v})}>
                                        <SelectTrigger><SelectValue /></SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="PASSED">Passed (Meets Standard)</SelectItem>
                                            <SelectItem value="FAILED">Failed (Requires Rework)</SelectItem>
                                            <SelectItem value="REJECTED">Rejected (Return to Source)</SelectItem>
                                        </SelectContent>
                                    </Select>
                                </div>
                            </div>
                            <div className="space-y-2">
                                <Label>Inspection Notes / Lab Findings</Label>
                                <Textarea placeholder="Enter detailed quality assessment..." value={verification.notes} onChange={e => setVerification({...verification, notes: e.target.value})} />
                            </div>
                        </div>
                        <DialogFooter>
                            <Button onClick={handleQualityVerify} className="bg-emerald-600">Complete QC</Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}
