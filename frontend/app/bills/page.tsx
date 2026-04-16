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
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { billApi, billApprovalApi } from '@/lib/api-client'; // Import billApprovalApi
import { cn } from '@/lib/utils';
import { Plus, Search, FileText, Building2, Trash2, Clock, CheckCircle2, AlertCircle, IndianRupee, RefreshCw, Import } from 'lucide-react';
import { motion } from 'framer-motion';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';

export default function BillsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [bills, setBills] = useState<any[]>([]);
    const [pendingBills, setPendingBills] = useState<any[]>([]); // New state
    const [activeTab, setActiveTab] = useState('approved'); // Tab state
    const [search, setSearch] = useState('');
    const [actionLoading, setActionLoading] = useState(false); // Action loading state
    const [refreshing, setRefreshing] = useState(false);

    // Dialog states
    const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const [selectedBillId, setSelectedBillId] = useState<string | null>(null);
    const [rejectReason, setRejectReason] = useState('');

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            fetchBills();
            fetchPendingBills();
        }
    }, [user, employee, activeCompany]);

    const fetchBills = async () => {
        setLoading(true);
        try {
            const res = await billApi.getAll();
            setBills(res.data?.bills || []);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load bills', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    // Fetch Pending Bills
    const fetchPendingBills = async () => {
        try {
            const res = await billApprovalApi.getPendingBills();
            setPendingBills(res.data?.bills || []);
        } catch (err: any) {
            console.error('Failed to load pending bills', err);
        }
    };

    // 3-Way Match Process
    const handleProcessMatch = async (id: string) => {
        setActionLoading(true);
        try {
            const res = await billApprovalApi.processBill(id);
            if (res.data.autoApproved) {
                toast({ title: '✅ Auto-Approved!', description: '3-Way Match successful. Bill approved.' });
            } else {
                toast({ title: '⚠️ Match Variance', description: '3-Way Match variance found. Manual approval required.', variant: 'destructive' });
            }
            fetchPendingBills();
            fetchBills();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Process failed', variant: 'destructive' });
        } finally { setActionLoading(false); }
    };

    // Refresh all data
    const handleRefresh = async () => {
        setRefreshing(true);
        await Promise.all([fetchBills(), fetchPendingBills()]);
        setRefreshing(false);
        toast({ title: 'Refreshed', description: 'Data updated successfully' });
    };

    const handleApprove = async (id: string) => {
        setActionLoading(true);
        try {
            await billApprovalApi.approveBill(id, { notes: 'Manual approval via portal' });
            toast({ title: 'Success', description: 'Bill approved successfully' });
            fetchPendingBills();
            fetchBills();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Approval failed', variant: 'destructive' });
        } finally { setActionLoading(false); }
    };

    // Open reject dialog
    const openRejectDialog = (id: string) => {
        setSelectedBillId(id);
        setRejectReason('');
        setRejectDialogOpen(true);
    };

    // Confirm reject with reason
    const confirmReject = async () => {
        if (!selectedBillId || !rejectReason.trim()) {
            toast({ title: 'Error', description: 'Please enter a rejection reason', variant: 'destructive' });
            return;
        }
        setActionLoading(true);
        try {
            await billApprovalApi.rejectBill(selectedBillId, { reason: rejectReason });
            toast({ title: 'Rejected', description: 'Bill rejected' });
            setRejectDialogOpen(false);
            setSelectedBillId(null);
            setRejectReason('');
            fetchPendingBills();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Rejection failed', variant: 'destructive' });
        } finally { setActionLoading(false); }
    };

    // Open delete dialog
    const openDeleteDialog = (id: string) => {
        setSelectedBillId(id);
        setDeleteDialogOpen(true);
    };

    // Confirm delete
    const confirmDelete = async () => {
        if (!selectedBillId) return;
        try {
            await billApi.delete(selectedBillId);
            toast({ title: 'Success', description: 'Bill deleted' });
            setDeleteDialogOpen(false);
            setSelectedBillId(null);
            fetchBills();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const formatCurrency = (amount: number) => `₹${(amount || 0).toLocaleString('en-IN')}`;

    const getStatusColor = (status: string) => {
        switch (status?.toLowerCase()) {
            case 'paid': return 'bg-green-500';
            case 'partial': return 'bg-yellow-500';
            default: return isDark ? 'border-red-500 text-red-400' : 'border-red-500 text-red-600';
        }
    };

    const filteredBills = bills.filter(b =>
        b.referenceNumber?.toLowerCase().includes(search.toLowerCase()) ||
        b.vendor?.name?.toLowerCase().includes(search.toLowerCase())
    );

    const filteredPendingBills = pendingBills.filter(b =>
        b.invoiceNumber?.toLowerCase().includes(search.toLowerCase()) ||
        b.vendor?.name?.toLowerCase().includes(search.toLowerCase())
    );

    // Stats computation
    const getBillStatus = (bill: any) => {
        if (bill.status === 'Paid') return 'Paid';
        if (bill.dueDate) {
            const today = new Date(); today.setHours(0, 0, 0, 0);
            const due = new Date(bill.dueDate); due.setHours(0, 0, 0, 0);
            if (due < today) return 'Overdue';
        }
        return bill.status || 'Unpaid';
    };

    const stats = {
        total: bills.length,
        paid: bills.filter(b => getBillStatus(b) === 'Paid').length,
        unpaid: bills.filter(b => ['Unpaid', 'Partial'].includes(getBillStatus(b))).length,
        overdue: bills.filter(b => getBillStatus(b) === 'Overdue').length,
        totalAmount: bills.reduce((sum, b) => sum + (b.totalAmount || 0), 0),
        paidAmount: bills.filter(b => getBillStatus(b) === 'Paid').reduce((sum, b) => sum + (b.totalAmount || 0), 0),
        outstanding: bills.reduce((sum, b) => sum + (b.balanceAmount || 0), 0),
    };

    const formatAmount = (amount: number) => {
        if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
        if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
        return `₹${amount.toLocaleString('en-IN')}`;
    };

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-purple-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Bills</h1>
                        <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{bills.length} bills</Badge>
                        {pendingBills.length > 0 && <Badge className="bg-amber-500 animate-pulse">{pendingBills.length} Pending Approval</Badge>}
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleRefresh}
                            disabled={refreshing}
                            className={isDark ? 'hover:bg-[#2d3136]' : ''}
                        >
                            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin' : ''}`} />
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <Button variant="ghost" size="sm" onClick={() => router.push('/import?type=bills')} className={`h-8 gap-2 ${isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : ''}`}>
                            <Import className="w-4 h-4" /> Import
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle /><CompanySwitcher />
                        <Button size="sm" onClick={() => router.push('/bills/new')} className="bg-purple-600 hover:bg-purple-700"><Plus className="w-4 h-4 mr-1.5" />New Bill</Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /></div>
                    ) : (
                        <div className="max-w-6xl mx-auto space-y-6">

                            {/* Tabs for Pending vs Approved */}
                            <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                                <TabsList className={cn("grid w-full max-w-md grid-cols-2 mb-6", isDark ? 'bg-[#232629]' : '')}>
                                    <TabsTrigger value="approved">Approved Bills</TabsTrigger>
                                    <TabsTrigger value="pending" className="relative">
                                        Pending Approvals
                                        {pendingBills.length > 0 && <span className="absolute -top-1 -right-1 flex h-3 w-3"><span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75"></span><span className="relative inline-flex rounded-full h-3 w-3 bg-amber-500"></span></span>}
                                    </TabsTrigger>
                                </TabsList>

                                <TabsContent value="pending" className="space-y-4">
                                    {/* Pending Bills Table */}
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <div className="p-4 border-b flex items-center justify-between">
                                            <h3 className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>Pending Vendor Submissions</h3>
                                            <Input placeholder="Search..." value={search} onChange={(e) => setSearch(e.target.value)} className={`max-w-xs ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                        </div>
                                        <Table>
                                            <TableHeader>
                                                <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Vendor</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Invoice #</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>PO #</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Match Status</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {filteredPendingBills.length > 0 ? filteredPendingBills.map((b) => (
                                                    <TableRow key={b.id} className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableCell className={isDark ? 'text-white' : ''}>{b.vendor?.name}</TableCell>
                                                        <TableCell>{b.invoiceNumber}</TableCell>
                                                        <TableCell>{b.purchaseOrder?.poNumber || '-'}</TableCell>
                                                        <TableCell>{formatDate(b.invoiceDate)}</TableCell>
                                                        <TableCell>
                                                            <Badge variant="outline" className={b.matchStatus === 'Matched' ? 'border-green-500 text-green-500' : 'border-amber-500 text-amber-500'}>
                                                                {b.matchStatus || 'Pending Match'}
                                                            </Badge>
                                                        </TableCell>
                                                        <TableCell className={`text-right font-medium ${isDark ? 'text-white' : ''}`}>{formatCurrency(b.totalAmount)}</TableCell>
                                                        <TableCell className="text-right">
                                                            <div className="flex items-center justify-end gap-2">
                                                                <Button size="sm" variant="outline" onClick={() => handleProcessMatch(b.id)} disabled={actionLoading} className="h-8 text-blue-500 hover:text-blue-600 border-blue-200 hover:bg-blue-50">
                                                                    <RefreshCw className="w-3.5 h-3.5 mr-1" /> Process
                                                                </Button>
                                                                <Button size="sm" onClick={() => handleApprove(b.id)} disabled={actionLoading} className="h-8 bg-green-600 hover:bg-green-700">
                                                                    <CheckCircle2 className="w-3.5 h-3.5 mr-1" /> Approve
                                                                </Button>
                                                                <Button size="sm" variant="ghost" onClick={() => openRejectDialog(b.id)} disabled={actionLoading} className="h-8 text-red-500 hover:bg-red-500/10">
                                                                    Reject
                                                                </Button>
                                                            </div>
                                                        </TableCell>
                                                    </TableRow>
                                                )) : (
                                                    <TableRow>
                                                        <TableCell colSpan={7} className="text-center py-8 text-gray-500">No pending bills found</TableCell>
                                                    </TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    </motion.div>
                                </TabsContent>

                                <TabsContent value="approved" className="space-y-6">
                                    {/* Stats Cards */}
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-4 gap-4">
                                        <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Bills</p>
                                                    <p className={`text-2xl font-bold mt-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatAmount(stats.totalAmount)}</p>
                                                    <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stats.total} bills</p>
                                                </div>
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-purple-600/20' : 'bg-purple-100'}`}>
                                                    <IndianRupee className="w-6 h-6 text-purple-600" />
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Paid</p>
                                                    <p className="text-2xl font-bold mt-1 text-emerald-600">{formatAmount(stats.paidAmount)}</p>
                                                    <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stats.paid} bills</p>
                                                </div>
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-emerald-600/20' : 'bg-emerald-100'}`}>
                                                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Outstanding</p>
                                                    <p className="text-2xl font-bold mt-1 text-amber-600">{formatAmount(stats.outstanding)}</p>
                                                    <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stats.unpaid} pending</p>
                                                </div>
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-amber-600/20' : 'bg-amber-100'}`}>
                                                    <Clock className="w-6 h-6 text-amber-600" />
                                                </div>
                                            </div>
                                        </div>
                                        <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Overdue</p>
                                                    <p className="text-2xl font-bold mt-1 text-red-600">{stats.overdue}</p>
                                                    <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Requires payment</p>
                                                </div>
                                                <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-red-600/20' : 'bg-red-100'}`}>
                                                    <AlertCircle className="w-6 h-6 text-red-600" />
                                                </div>
                                            </div>
                                        </div>
                                    </motion.div>

                                    {/* Table Card */}
                                    <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <div className="p-4 border-b flex items-center gap-4">
                                            <div className="relative flex-1 max-w-md">
                                                <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                <Input placeholder="Search bills..." value={search} onChange={(e) => setSearch(e.target.value)} className={`pl-9 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                            </div>
                                        </div>

                                        {loading ? (
                                            <div className="p-8 text-center"><div className="animate-spin rounded-full h-8 w-8 border-2 border-purple-600 border-t-transparent mx-auto"></div></div>
                                        ) : filteredBills.length > 0 ? (
                                            <Table>
                                                <TableHeader>
                                                    <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Bill #</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Vendor</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Due Date</TableHead>
                                                        <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Balance</TableHead>
                                                        <TableHead className={`w-16 ${isDark ? 'text-gray-400' : ''}`}></TableHead>
                                                    </TableRow>
                                                </TableHeader>
                                                <TableBody>
                                                    {filteredBills.map((b) => (
                                                        <TableRow key={b.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`} onClick={() => router.push(`/bills/${b.id}`)}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{b.referenceNumber}</TableCell>
                                                            <TableCell>
                                                                <div className="flex items-center gap-2">
                                                                    <div className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium ${isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-600'}`}>{b.vendor?.name?.charAt(0)}</div>
                                                                    <span className={isDark ? 'text-white' : ''}>{b.vendor?.name}</span>
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(b.date)}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{b.dueDate ? formatDate(b.dueDate) : '-'}</TableCell>
                                                            <TableCell><Badge variant={b.status === 'Paid' ? 'default' : 'outline'} className={getStatusColor(b.status)}>{b.status}</Badge></TableCell>
                                                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(b.totalAmount)}</TableCell>
                                                            <TableCell className={`text-right font-medium ${b.balanceAmount > 0 ? 'text-red-500' : isDark ? 'text-green-400' : 'text-green-600'}`}>{formatCurrency(b.balanceAmount)}</TableCell>
                                                            <TableCell onClick={(e) => e.stopPropagation()}><Button variant="ghost" size="sm" onClick={() => openDeleteDialog(b.id)} className="text-red-500 hover:bg-red-500/10"><Trash2 className="w-4 h-4" /></Button></TableCell>
                                                        </TableRow>
                                                    ))}
                                                </TableBody>
                                            </Table>
                                        ) : (
                                            <div className="p-12 text-center">
                                                <FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                                <p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>No bills found</p>
                                                <Button onClick={() => router.push('/bills/new')} size="sm" className="mt-3 bg-purple-600 hover:bg-purple-700"><Plus className="w-4 h-4 mr-1.5" />Create Bill</Button>
                                            </div>
                                        )}
                                    </motion.div>
                                </TabsContent>
                            </Tabs>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />

            {/* Delete Confirmation Dialog */}
            <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
                <AlertDialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <AlertDialogHeader>
                        <AlertDialogTitle className={isDark ? 'text-white' : ''}>Delete Bill</AlertDialogTitle>
                        <AlertDialogDescription className={isDark ? 'text-gray-400' : ''}>
                            Are you sure you want to delete this bill? This action cannot be undone.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmDelete} className="bg-red-600 hover:bg-red-700">Delete</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Reject Reason Dialog */}
            <AlertDialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <AlertDialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <AlertDialogHeader>
                        <AlertDialogTitle className={isDark ? 'text-white' : ''}>Reject Bill</AlertDialogTitle>
                        <AlertDialogDescription className={isDark ? 'text-gray-400' : ''}>
                            Please provide a reason for rejecting this bill.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <div className="py-4">
                        <Input
                            placeholder="Enter rejection reason..."
                            value={rejectReason}
                            onChange={(e) => setRejectReason(e.target.value)}
                            className={isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : ''}
                        />
                    </div>
                    <AlertDialogFooter>
                        <AlertDialogCancel className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>Cancel</AlertDialogCancel>
                        <AlertDialogAction onClick={confirmReject} disabled={!rejectReason.trim()} className="bg-red-600 hover:bg-red-700">Reject</AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}


