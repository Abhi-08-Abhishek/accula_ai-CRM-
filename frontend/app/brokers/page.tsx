'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Users, Phone, Mail, Edit, Trash2, Building2, Download, RefreshCcw, Landmark, Percent, Loader2 } from 'lucide-react';
import { brokerApi } from '@/lib/api-client';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

export default function BrokersPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [brokers, setBrokers] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingBroker, setEditingBroker] = useState<any>(null);
    const [formData, setFormData] = useState({
        name: '', email: '', phone: '', gstin: '', pan: '', address: '', 
        defaultCommissionRate: 0,
        bankName: '', accountNumber: '', ifscCode: ''
    });

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) fetchBrokers();
    }, [user, employee, activeCompany]);

    const fetchBrokers = async () => {
        setLoading(true);
        try {
            const res = await brokerApi.getAll();
            setBrokers(res.data?.brokers || res.data || []);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load brokers', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleCreate = () => { 
        setEditingBroker(null); 
        setFormData({ 
            name: '', email: '', phone: '', gstin: '', pan: '', address: '', 
            defaultCommissionRate: 0,
            bankName: '', accountNumber: '', ifscCode: ''
        }); 
        setDialogOpen(true); 
    };

    const handleEdit = (b: any) => {
        setEditingBroker(b);
        setFormData({
            name: b.name,
            email: b.email || '',
            phone: b.phone || '',
            gstin: b.gstin || '',
            pan: b.pan || '',
            address: b.address || '',
            defaultCommissionRate: b.defaultCommissionRate || 0,
            bankName: b.bankName || '',
            accountNumber: b.accountNumber || '',
            ifscCode: b.ifscCode || ''
        });
        setDialogOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this broker?')) return;
        try {
            await brokerApi.delete(id);
            toast({ title: 'Success', description: 'Broker deleted successfully' });
            fetchBrokers();
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to delete broker', variant: 'destructive' });
        }
    };

    const handleSubmit = async (e: any) => {
        e.preventDefault();
        try {
            if (editingBroker) {
                await brokerApi.update(editingBroker.id, formData);
                toast({ title: 'Success', description: 'Broker updated' });
            } else {
                await brokerApi.create(formData);
                toast({ title: 'Success', description: 'Broker created' });
            }
            setDialogOpen(false);
            fetchBrokers();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const filteredBrokers = brokers.filter(b => 
        b.name?.toLowerCase().includes(search.toLowerCase()) || 
        b.email?.toLowerCase().includes(search.toLowerCase())
    );

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><Loader2 className="animate-spin h-8 w-8 text-blue-600" /></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Brokers</h1>
                        <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{brokers.length} brokers</Badge>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" variant="ghost" onClick={fetchBrokers} disabled={loading}>
                            <RefreshCcw className={cn("w-4 h-4", loading && "animate-spin")} />
                        </Button>
                        <ThemeToggle /><CompanySwitcher />
                        <Button size="sm" onClick={handleCreate} className="bg-orange-600 hover:bg-orange-700 font-medium">
                            <Plus className="w-4 h-4 mr-1.5" />Add Broker
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full">
                            <div className="text-center"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select a company to manage brokers</p></div>
                        </div>
                    ) : (
                        <div className="max-w-6xl mx-auto space-y-6">
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border shadow-sm ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="p-4 border-b flex items-center gap-4">
                                    <div className="relative flex-1 max-w-md">
                                        <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                        <Input placeholder="Search brokers..." value={search} onChange={(e) => setSearch(e.target.value)} className={`pl-9 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="p-8 text-center"><Loader2 className="animate-spin h-8 w-8 text-orange-600 mx-auto" /></div>
                                ) : filteredBrokers.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Broker Name</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Contact Info</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Comm. Rate</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Bank Details</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredBrokers.map((b) => (
                                                <TableRow key={b.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                    <TableCell className="font-medium">
                                                        <div className="flex items-center gap-2">
                                                            <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-xs font-bold ${isDark ? 'bg-orange-500/10 text-orange-400' : 'bg-orange-100 text-orange-600'}`}>
                                                                {b.name?.charAt(0).toUpperCase()}
                                                            </div>
                                                            <span className={isDark ? 'text-white' : 'text-gray-900'}>{b.name}</span>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="text-sm space-y-0.5">
                                                            <div className="flex items-center gap-1.5 text-gray-500"><Mail className="w-3 h-3" />{b.email || 'N/A'}</div>
                                                            <div className="flex items-center gap-1.5 text-gray-500"><Phone className="w-3 h-3" />{b.phone || 'N/A'}</div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <Badge variant="secondary" className="bg-blue-100 text-blue-700 border-0">
                                                            {b.defaultCommissionRate}%
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell>
                                                        {b.bankName ? (
                                                            <div className="text-xs space-y-0.5">
                                                                <div className="font-medium text-gray-700 dark:text-gray-300">{b.bankName}</div>
                                                                <div className="text-gray-500">A/c: {b.accountNumber}</div>
                                                            </div>
                                                        ) : (
                                                            <span className="text-gray-400 text-xs italic">Not provided</span>
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex justify-end gap-1">
                                                            <Button variant="ghost" size="sm" onClick={() => handleEdit(b)}><Edit className="w-4 h-4 text-gray-500" /></Button>
                                                            <Button variant="ghost" size="sm" onClick={() => handleDelete(b.id)}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <div className="p-12 text-center text-gray-500">
                                        <Users className="w-12 h-12 mx-auto mb-4 opacity-20" />
                                        <p>No brokers found. Add your first broker to track commissions.</p>
                                    </div>
                                )}
                            </motion.div>
                        </div>
                    )}
                </main>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136] text-white' : ''}>
                    <DialogHeader><DialogTitle>{editingBroker ? 'Edit Broker' : 'Add New Broker'}</DialogTitle></DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4 pt-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Broker Name *</Label>
                                <Input required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''} />
                            </div>
                            <div className="space-y-2">
                                <Label>Commission Rate (%)</Label>
                                <Input type="number" step="0.01" value={formData.defaultCommissionRate} onChange={e => setFormData({...formData, defaultCommissionRate: parseFloat(e.target.value) || 0})} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''} />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Phone</Label>
                                <Input value={formData.phone} onChange={e => setFormData({...formData, phone: e.target.value})} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''} />
                            </div>
                            <div className="space-y-2">
                                <Label>Email</Label>
                                <Input type="email" value={formData.email} onChange={e => setFormData({...formData, email: e.target.value})} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''} />
                            </div>
                        </div>
                        
                        <div className={`p-4 rounded-xl border space-y-4 ${isDark ? 'bg-blue-500/5 border-blue-500/20' : 'bg-blue-50 border-blue-100'}`}>
                            <div className="flex items-center gap-2 text-blue-600 font-semibold text-sm">
                                <Landmark className="w-4 h-4" /> Industrial Payout Details
                            </div>
                            <div className="grid grid-cols-1 gap-4">
                                <div className="space-y-2">
                                    <Label>Bank Name</Label>
                                    <Input value={formData.bankName} onChange={e => setFormData({...formData, bankName: e.target.value})} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''} />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label>Account Number</Label>
                                        <Input value={formData.accountNumber} onChange={e => setFormData({...formData, accountNumber: e.target.value})} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''} />
                                    </div>
                                    <div className="space-y-2">
                                        <Label>IFSC Code</Label>
                                        <Input value={formData.ifscCode} onChange={e => setFormData({...formData, ifscCode: e.target.value})} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div className="space-y-2">
                            <Label>GSTIN / PAN</Label>
                            <div className="grid grid-cols-2 gap-4">
                                <Input placeholder="GSTIN" value={formData.gstin} onChange={e => setFormData({...formData, gstin: e.target.value.toUpperCase()})} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''} />
                                <Input placeholder="PAN" value={formData.pan} onChange={e => setFormData({...formData, pan: e.target.value.toUpperCase()})} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''} />
                            </div>
                        </div>

                        <DialogFooter className="pt-4">
                            <Button type="button" variant="ghost" onClick={() => setDialogOpen(false)}>Cancel</Button>
                            <Button type="submit" className="bg-orange-600 hover:bg-orange-700">
                                {editingBroker ? 'Update Broker' : 'Save Broker'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </div>
    );
}
