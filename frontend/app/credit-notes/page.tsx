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
import { creditNoteApi } from '@/lib/api-client';
import { Plus, Search, FileText, Building2, Trash2, Eye, Edit } from 'lucide-react';
import { motion } from 'framer-motion';

export default function CreditNotesPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [creditNotes, setCreditNotes] = useState<any[]>([]);
    const [search, setSearch] = useState('');

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) fetchCreditNotes();
    }, [user, employee, activeCompany]);

    const fetchCreditNotes = async () => {
        setLoading(true);
        try {
            const res = await creditNoteApi.getAll();
            setCreditNotes(res.data?.creditNotes || []);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this credit note?')) return;
        try {
            await creditNoteApi.delete(id);
            toast({ title: 'Success', description: 'Credit note deleted' });
            fetchCreditNotes();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const formatCurrency = (amount: number) => `₹${(amount || 0).toLocaleString('en-IN')}`;

    const getStatusColor = (status: string) => {
        const colors: Record<string, string> = { Open: 'bg-blue-500', Closed: 'bg-green-500', Void: 'bg-gray-500' };
        return colors[status] || 'bg-gray-500';
    };

    const filteredCreditNotes = creditNotes.filter(c =>
        c.creditNoteNumber?.toLowerCase().includes(search.toLowerCase()) ||
        c.customer?.name?.toLowerCase().includes(search.toLowerCase())
    );

    const totalBalance = creditNotes.reduce((sum, c) => sum + (c.balanceAmount || 0), 0);

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-green-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Credit Notes</h1>
                        <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{creditNotes.length} notes</Badge>
                        {totalBalance > 0 && <Badge className="bg-green-500">₹{totalBalance.toLocaleString('en-IN')} Available</Badge>}
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button size="sm" onClick={() => router.push('/credit-notes/new')} className="bg-green-600 hover:bg-green-700"><Plus className="w-4 h-4 mr-1.5" />New Credit Note</Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /></div>
                    ) : (
                        <div className="max-w-6xl mx-auto space-y-6">
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="p-4 border-b flex items-center gap-4">
                                    <div className="relative flex-1 max-w-md">
                                        <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                        <Input placeholder="Search credit notes..." value={search} onChange={(e) => setSearch(e.target.value)} className={`pl-9 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="p-8 text-center"><div className="animate-spin rounded-full h-8 w-8 border-2 border-green-600 border-t-transparent mx-auto"></div></div>
                                ) : filteredCreditNotes.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Credit Note #</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Customer</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Balance</TableHead>
                                                <TableHead className={`w-16 ${isDark ? 'text-gray-400' : ''}`}></TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredCreditNotes.map((c) => (
                                                <TableRow key={c.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`}>
                                                    <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{c.creditNoteNumber}</TableCell>
                                                    <TableCell className={isDark ? 'text-white' : ''}>{c.customer?.name}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(c.date)}</TableCell>
                                                    <TableCell><Badge className={getStatusColor(c.status)}>{c.status}</Badge></TableCell>
                                                    <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(c.totalAmount)}</TableCell>
                                                    <TableCell className={`text-right font-medium ${c.balanceAmount > 0 ? 'text-green-500' : isDark ? 'text-gray-400' : 'text-gray-600'}`}>{formatCurrency(c.balanceAmount)}</TableCell>
                                                    <TableCell className="flex gap-1">
                                                        <Button variant="ghost" size="sm" onClick={() => router.push(`/credit-notes/${c.id}`)} className="text-blue-500 hover:bg-blue-500/10" title="View">
                                                            <Eye className="w-4 h-4" />
                                                        </Button>
                                                        {c.status === 'Open' && (
                                                            <Button variant="ghost" size="sm" onClick={() => router.push(`/credit-notes/edit/${c.id}`)} className="text-amber-500 hover:bg-amber-500/10" title="Edit">
                                                                <Edit className="w-4 h-4" />
                                                            </Button>
                                                        )}
                                                        <Button variant="ghost" size="sm" onClick={() => handleDelete(c.id)} className="text-red-500 hover:bg-red-500/10"><Trash2 className="w-4 h-4" /></Button>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <div className="p-12 text-center">
                                        <FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        <p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>No credit notes found</p>
                                        <Button onClick={() => router.push('/credit-notes/new')} size="sm" className="mt-3 bg-green-600 hover:bg-green-700"><Plus className="w-4 h-4 mr-1.5" />Create Credit Note</Button>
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


