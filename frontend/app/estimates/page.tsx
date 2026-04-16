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
import { estimateApi } from '@/lib/api-client';
import { formatINR, formatCompact } from '@/lib/currency';
import { Plus, Search, FileText, Building2, Trash2, ArrowRightLeft, Clock, CheckCircle2, Send, XCircle, IndianRupee, Eye, Edit, Printer } from 'lucide-react';
import { motion } from 'framer-motion';

export default function EstimatesPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [estimates, setEstimates] = useState<any[]>([]);
    const [search, setSearch] = useState('');

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) fetchEstimates();
    }, [user, employee, activeCompany]);

    const fetchEstimates = async () => {
        setLoading(true);
        try {
            const res = await estimateApi.getAll();
            setEstimates(res.data?.estimates || []);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load estimates', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    const handleConvert = async (id: string, type: 'invoice' | 'salesorder') => {
        if (type === 'salesorder') {
            router.push(`/sales-orders/new?estimateId=${id}`);
            return;
        }

        const msg = 'Convert to invoice?';
        if (!confirm(msg)) return;
        try {
            await estimateApi.convertToInvoice(id);
            toast({ title: 'Success', description: `Converted to invoice` });
            fetchEstimates();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this estimate?')) return;
        try {
            await estimateApi.delete(id);
            toast({ title: 'Success', description: 'Estimate deleted' });
            fetchEstimates();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleVerify = async (id: string) => {
        if (!confirm('Verify this quotation?')) return;
        try {
            await estimateApi.verify(id);
            toast({ title: 'Success', description: 'Quotation verified' });
            fetchEstimates();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handlePrint = async (id: string) => {
        try {
            const res = await estimateApi.download(id);
            if (res.data?.success && res.data?.downloadUrl) {
                window.open(res.data.downloadUrl, '_blank');
            } else {
                toast({
                    title: 'Error',
                    description: 'Failed to generate download URL',
                    variant: 'destructive',
                });
            }
        } catch (err) {
            console.error('Print error:', err);
            toast({
                title: 'Error',
                description: 'Failed to process print request',
                variant: 'destructive',
            });
        }
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const getStatusColor = (status: string) => {
        const colors: Record<string, string> = {
            Draft: 'bg-gray-500', Verified: 'bg-indigo-600', Sent: 'bg-blue-500', Viewed: 'bg-purple-500',
            Accepted: 'bg-green-500', Declined: 'bg-red-500', Expired: 'bg-orange-500', Converted: 'bg-teal-500'
        };
        return colors[status] || 'bg-gray-500';
    };

    const filteredEstimates = estimates.filter(e =>
        e.estimateNumber?.toLowerCase().includes(search.toLowerCase()) ||
        e.customer?.name?.toLowerCase().includes(search.toLowerCase())
    );

    // Stats
    const stats = {
        total: estimates.length,
        draft: estimates.filter(e => e.status === 'Draft').length,
        sent: estimates.filter(e => e.status === 'Sent').length,
        verified: estimates.filter(e => e.status === 'Verified').length,
        accepted: estimates.filter(e => e.status === 'Accepted').length,
        declined: estimates.filter(e => e.status === 'Declined').length,
        converted: estimates.filter(e => e.status === 'Converted').length,
        totalAmount: estimates.reduce((sum, e) => sum + (e.totalAmount || 0), 0),
        acceptedAmount: estimates.filter(e => e.status === 'Accepted').reduce((sum, e) => sum + (e.totalAmount || 0), 0),
    };

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Estimates</h1>
                        <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{estimates.length} quotes</Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button size="sm" onClick={() => router.push('/estimates/new')} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1.5" />New Estimate</Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /></div>
                    ) : (
                        <div className="max-w-6xl mx-auto space-y-6">
                            {/* Stats Cards */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-4 gap-4">
                                <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Value</p>
                                            <p className={`text-2xl font-bold mt-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCompact(stats.totalAmount)}</p>
                                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stats.total} quotes</p>
                                        </div>
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-blue-600/20' : 'bg-blue-100'}`}>
                                            <IndianRupee className="w-6 h-6 text-blue-600" />
                                        </div>
                                    </div>
                                </div>
                                <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Accepted</p>
                                            <p className="text-2xl font-bold mt-1 text-emerald-600">{formatCompact(stats.acceptedAmount)}</p>
                                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stats.accepted} won</p>
                                        </div>
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-emerald-600/20' : 'bg-emerald-100'}`}>
                                            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                                        </div>
                                    </div>
                                </div>
                                <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Pending</p>
                                            <p className="text-2xl font-bold mt-1 text-amber-600">{stats.sent + stats.draft}</p>
                                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Awaiting response</p>
                                        </div>
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-amber-600/20' : 'bg-amber-100'}`}>
                                            <Clock className="w-6 h-6 text-amber-600" />
                                        </div>
                                    </div>
                                </div>
                                <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Converted</p>
                                            <p className="text-2xl font-bold mt-1 text-teal-600">{stats.converted}</p>
                                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>To invoices</p>
                                        </div>
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-teal-600/20' : 'bg-teal-100'}`}>
                                            <ArrowRightLeft className="w-6 h-6 text-teal-600" />
                                        </div>
                                    </div>
                                </div>
                            </motion.div>

                            {/* Table Card */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="p-4 border-b flex items-center gap-4">
                                    <div className="relative flex-1 max-w-md">
                                        <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                        <Input placeholder="Search estimates..." value={search} onChange={(e) => setSearch(e.target.value)} className={`pl-9 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="p-8 text-center"><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto"></div></div>
                                ) : filteredEstimates.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Estimate #</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Customer</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Expiry</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                <TableHead className={`w-24 ${isDark ? 'text-gray-400' : ''}`}></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredEstimates.map((e) => (
                                                <TableRow key={e.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`}>
                                                    <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{e.estimateNumber}</TableCell>
                                                    <TableCell className={isDark ? 'text-white' : ''}>{e.customer?.name}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(e.date)}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : ''}>{e.expiryDate ? formatDate(e.expiryDate) : '-'}</TableCell>
                                                    <TableCell><Badge className={getStatusColor(e.status)}>{e.status}</Badge></TableCell>
                                                    <TableCell className={`text-right font-medium ${isDark ? 'text-white' : ''}`}>{formatINR(e.totalAmount)}</TableCell>
                                                    <TableCell className="flex gap-1">
                                                        <Button variant="ghost" size="sm" onClick={() => router.push(`/estimates/${e.id}`)} className="text-blue-500 hover:bg-blue-500/10" title="View">
                                                            <Eye className="w-4 h-4" />
                                                        </Button>
                                                        {e.status === 'Draft' && (
                                                            <>
                                                                <Button variant="ghost" size="sm" onClick={() => router.push(`/estimates/edit/${e.id}`)} className="text-amber-500 hover:bg-amber-500/10" title="Edit">
                                                                    <Edit className="w-4 h-4" />
                                                                </Button>
                                                                <Button variant="ghost" size="sm" onClick={() => handleVerify(e.id)} className="text-indigo-500 hover:bg-indigo-500/10" title="Verify Quotation">
                                                                    <CheckCircle2 className="w-4 h-4" />
                                                                </Button>
                                                            </>
                                                        )}
                                                        {e.status === 'Verified' && (
                                                            <Button variant="ghost" size="sm" onClick={() => handleConvert(e.id, 'salesorder')} className="text-emerald-500 hover:bg-emerald-500/10" title="Convert to Sales Order">
                                                                <ArrowRightLeft className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                        {e.status !== 'Converted' && e.status !== 'Draft' && (
                                                            <Button variant="ghost" size="sm" onClick={() => handleConvert(e.id, 'invoice')} className="text-teal-500 hover:bg-teal-500/10" title="Convert to Invoice">
                                                                <FileText className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                        <Button variant="ghost" size="sm" onClick={() => handlePrint(e.id)} className="text-gray-500 hover:bg-gray-500/10" title="Print Quotation">
                                                            <Printer className="w-4 h-4" />
                                                        </Button>
                                                        <Button variant="ghost" size="sm" onClick={() => handleDelete(e.id)} className="text-red-500 hover:bg-red-500/10"><Trash2 className="w-4 h-4" /></Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <div className="p-12 text-center">
                                        <FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        <p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>No estimates found</p>
                                        <Button onClick={() => router.push('/estimates/new')} size="sm" className="mt-3 bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1.5" />Create Estimate</Button>
                                    </div>
                                )}
                            </motion.div>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />
        </div>
    );
}


