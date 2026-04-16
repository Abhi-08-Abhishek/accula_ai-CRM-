'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Badge } from '@/components/ui/badge';
import { Plus, Search, Users, Phone, Mail, Edit, Trash2, Building2, Download, RefreshCcw, Key, TrendingUp, Camera, Loader2, Import } from 'lucide-react';
import { vendorApi, mediaApi } from '@/lib/api-client';
import { motion, AnimatePresence } from 'framer-motion';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

export default function VendorsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [vendors, setVendors] = useState<any[]>([]);
    const [search, setSearch] = useState('');
    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingVendor, setEditingVendor] = useState<any>(null);
    const [formData, setFormData] = useState({
        name: '', email: '', phone: '', gstin: '', addressLine1: '', city: '', state: '', zipcode: '', country: 'India', notes: '',
        tdsApplicable: false, tdsSection: '', tdsRate: 0
    });
    const [exporting, setExporting] = useState(false);
    const [uploadingId, setUploadingId] = useState<string | null>(null);

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) fetchVendors();
    }, [user, employee, activeCompany]);

    const fetchVendors = async () => {
        setLoading(true);
        try {
            const res = await vendorApi.getAll();
            setVendors(res.data?.vendors || []);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load vendors', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    // CSV Export
    const handleExportCSV = () => {
        setExporting(true);
        try {
            const data = vendors.map(v => ({
                'Vendor Code': v.vendorCode || '-',
                'Name': v.name,
                'Email': v.email || '-',
                'Phone': v.phone || '-',
                'GSTIN': v.gstin || '-',
                'City': v.city || '-',
                'State': v.state || '-',
                'Country': v.country || '-',
                'Portal Access': v.hasPortalAccess ? 'Yes' : 'No',
                'Total POs': v.purchaseOrderCount || 0,
            }));
            const headers = Object.keys(data[0] || {});
            const csvContent = [
                headers.join(','),
                ...data.map(row => headers.map(h => `"${(row as any)[h]}"`).join(','))
            ].join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `vendors-${format(new Date(), 'yyyy-MM-dd')}.csv`;
            link.click();
            toast({ title: 'Success', description: 'Vendors exported' });
        } catch (err) {
            toast({ title: 'Error', description: 'Export failed', variant: 'destructive' });
        } finally {
            setExporting(false);
        }
    };

    // Summary stats
    const stats = useMemo(() => ({
        total: vendors.length,
        withPortal: vendors.filter(v => v.hasPortalAccess).length,
        withGstin: vendors.filter(v => v.gstin).length,
    }), [vendors]);

    const handleCreate = () => { setEditingVendor(null); setFormData({ name: '', email: '', phone: '', gstin: '', addressLine1: '', city: '', state: '', zipcode: '', country: 'India', notes: '', tdsApplicable: false, tdsSection: '', tdsRate: 0 }); setDialogOpen(true); };
    const handleEdit = (v: any) => {
        setEditingVendor(v);
        setFormData({
            name: v.name,
            email: v.email || '',
            phone: v.phone || '',
            gstin: v.gstin || '',
            addressLine1: v.addressLine1 || '',
            city: v.city || '',
            state: v.state || '',
            zipcode: v.zipcode || '',
            country: v.country || 'India',
            notes: v.notes || '',
            tdsApplicable: v.tdsApplicable || false,
            tdsSection: v.tdsSection || '',
            tdsRate: v.tdsRate || 0
        });
        setDialogOpen(true);
    };

    const handleDelete = async (id: string) => {
        if (!window.confirm('Are you sure you want to delete this vendor?')) return;
        try {
            await vendorApi.delete(id);
            toast({ title: 'Success', description: 'Vendor deleted successfully' });
            fetchVendors();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to delete vendor', variant: 'destructive' });
        }
    };

    const handleSubmit = async (e: any) => {
        e.preventDefault();
        try {
            if (editingVendor) {
                await vendorApi.update(editingVendor.id, formData);
                toast({ title: 'Success', description: 'Vendor updated' });
            } else {
                await vendorApi.create(formData);
                toast({ title: 'Success', description: 'Vendor created' });
            }
            setDialogOpen(false);
            fetchVendors();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleImageUpload = async (vendorId: string, file: File) => {
        if (!file) return;

        if (!file.type.startsWith('image/')) {
            toast({ title: 'Invalid file', description: 'Please select an image file', variant: 'destructive' });
            return;
        }

        if (file.size > 5 * 1024 * 1024) {
            toast({ title: 'File too large', description: 'Image must be less than 5MB', variant: 'destructive' });
            return;
        }

        setUploadingId(vendorId);
        try {
            await mediaApi.uploadVendorImage(vendorId, file);
            toast({ title: 'Success', description: 'Profile picture updated' });
            fetchVendors();
        } catch (err: any) {
            toast({ title: 'Upload Failed', description: err.response?.data?.message || 'Error uploading image', variant: 'destructive' });
        } finally {
            setUploadingId(null);
        }
    };

    const filteredVendors = vendors.filter(v => v.name?.toLowerCase().includes(search.toLowerCase()) || v.email?.toLowerCase().includes(search.toLowerCase()));

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Vendors</h1>
                        <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{stats.total} vendors</Badge>
                        {stats.withPortal > 0 && (
                            <Badge className="bg-emerald-100 text-emerald-700 border-0">{stats.withPortal} with portal</Badge>
                        )}
                    </div>
                    <div className="flex items-center gap-2">
                        <Button size="sm" variant="outline" onClick={handleExportCSV} disabled={exporting || vendors.length === 0}
                            className={cn("h-8", isDark && "border-[#3d4148]")}>
                            <Download className={cn("w-4 h-4 mr-1", exporting && "animate-pulse")} />Export
                        </Button>
                        <Button size="sm" variant="ghost" onClick={fetchVendors} disabled={loading}>
                            <RefreshCcw className={cn("w-4 h-4", loading && "animate-spin")} />
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <Button size="sm" variant="ghost" onClick={() => router.push('/import?type=vendors')} className={cn("h-8 gap-2", isDark && "text-gray-400 hover:text-white hover:bg-[#2d3136]")}>
                            <Import className="w-4 h-4" />Import
                        </Button>
                        <ThemeToggle /><CompanySwitcher />
                        <Button size="sm" onClick={handleCreate} className="bg-blue-600 hover:bg-blue-700"><Plus className="w-4 h-4 mr-1.5" />Add Vendor</Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full">
                            <div className="text-center"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select a company</p></div>
                        </div>
                    ) : (
                        <div className="max-w-6xl mx-auto space-y-6">
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="p-4 border-b flex items-center gap-4">
                                    <div className="relative flex-1 max-w-md">
                                        <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                        <Input placeholder="Search vendors..." value={search} onChange={(e) => setSearch(e.target.value)} className={`pl-9 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                    </div>
                                </div>

                                {loading ? (
                                    <div className="p-8 text-center"><div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto"></div></div>
                                ) : filteredVendors.length > 0 ? (
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableHead className={`w-12 ${isDark ? 'text-gray-400' : ''}`}>#</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Vendor</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Contact</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>GSTIN</TableHead>
                                                <TableHead className={isDark ? 'text-gray-400' : ''}>Location</TableHead>
                                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredVendors.map((v, i) => (
                                                <TableRow key={v.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`} onClick={() => router.push(`/vendors/${v.id}`)}>
                                                    <TableCell className={isDark ? 'text-gray-500' : 'text-gray-400'}>{i + 1}</TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-3">
                                                            <div
                                                                className={`relative w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium overflow-hidden group cursor-pointer ${isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-600'}`}
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    const input = document.createElement('input');
                                                                    input.type = 'file';
                                                                    input.accept = 'image/*';
                                                                    input.onchange = (ie) => {
                                                                        const file = (ie.target as HTMLInputElement).files?.[0];
                                                                        if (file) handleImageUpload(v.id, file);
                                                                    };
                                                                    input.click();
                                                                }}
                                                            >
                                                                {uploadingId === v.id ? (
                                                                    <Loader2 className="w-4 h-4 animate-spin text-purple-500" />
                                                                ) : v.profileImageUrl ? (
                                                                    <img
                                                                        src={v.profileImageUrl}
                                                                        alt={v.name}
                                                                        className="w-full h-full object-cover group-hover:opacity-40 transition-opacity"
                                                                    />
                                                                ) : (
                                                                    v.name?.charAt(0).toUpperCase()
                                                                )}
                                                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                                                                    <Camera className="w-3 h-3 text-white" />
                                                                </div>
                                                            </div>
                                                            <div>
                                                                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{v.name}</p>
                                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{v.vendorCode}</p>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="space-y-1">
                                                            {v.email && <div className={`flex items-center gap-1.5 text-sm ${isDark ? 'text-gray-300' : ''}`}><Mail className="w-3 h-3" />{v.email}</div>}
                                                            {v.phone && <div className={`flex items-center gap-1.5 text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}><Phone className="w-3 h-3" />{v.phone}</div>}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{v.gstin || '-'}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{[v.city, v.state, v.country].filter(Boolean).join(', ') || '-'}</TableCell>
                                                    <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                                        <div className="flex justify-end gap-1">
                                                            <Button variant="ghost" size="sm" onClick={() => handleEdit(v)} className={isDark ? 'hover:bg-[#2d3136]' : ''}><Edit className="w-4 h-4" /></Button>
                                                            <Button variant="ghost" size="sm" onClick={() => handleDelete(v.id)} className={`${isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'}`}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                ) : (
                                    <div className="p-12 text-center">
                                        <Users className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                        <p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>No vendors found</p>
                                        <Button onClick={handleCreate} size="sm" className="mt-3"><Plus className="w-4 h-4 mr-1.5" />Add Vendor</Button>
                                    </div>
                                )}
                            </motion.div>
                        </div>
                    )}
                </main>
            </div>

            <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <DialogHeader><DialogTitle className={isDark ? 'text-white' : ''}>{editingVendor ? 'Edit Vendor' : 'Add Vendor'}</DialogTitle></DialogHeader>
                    <form onSubmit={handleSubmit} className="space-y-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div><Label className={isDark ? 'text-gray-300' : ''}>Name *</Label><Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                            <div><Label className={isDark ? 'text-gray-300' : ''}>Phone</Label><Input value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+91 98765 43210" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div><Label className={isDark ? 'text-gray-300' : ''}>Email</Label><Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                            <div><Label className={isDark ? 'text-gray-300' : ''}>GSTIN</Label><Input value={formData.gstin} onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })} placeholder="22AAAAA0000A1Z5" maxLength={15} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                        </div>
                        <div><Label className={isDark ? 'text-gray-300' : ''}>Address</Label><Input value={formData.addressLine1} onChange={(e) => setFormData({ ...formData, addressLine1: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                        <div className="grid grid-cols-4 gap-3">
                            <div><Label className={isDark ? 'text-gray-300' : ''}>City</Label><Input value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                            <div><Label className={isDark ? 'text-gray-300' : ''}>State</Label><Input value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                            <div><Label className={isDark ? 'text-gray-300' : ''}>Pincode</Label><Input value={formData.zipcode} onChange={(e) => setFormData({ ...formData, zipcode: e.target.value })} maxLength={6} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                            <div><Label className={isDark ? 'text-gray-300' : ''}>Country</Label><Input value={formData.country} onChange={(e) => setFormData({ ...formData, country: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                        </div>
                        <div className={`p-4 rounded-lg border space-y-3 ${isDark ? 'bg-amber-500/5 border-amber-500/20' : 'bg-amber-50 border-amber-100'}`}>
                            <div className="flex items-center justify-between">
                                <Label className={`text-sm font-bold ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>TDS Applicable</Label>
                                <input
                                    type="checkbox"
                                    checked={formData.tdsApplicable}
                                    onChange={(e) => setFormData({ ...formData, tdsApplicable: e.target.checked })}
                                    className="w-4 h-4 rounded border-gray-300 text-amber-600 focus:ring-amber-500"
                                />
                            </div>
                            {formData.tdsApplicable && (
                                <div className="grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-1 duration-200">
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>TDS Section</Label>
                                        <select
                                            value={formData.tdsSection}
                                            onChange={(e) => setFormData({ ...formData, tdsSection: e.target.value })}
                                            className={`w-full h-10 px-3 rounded-md border text-sm outline-none ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'bg-white border-gray-200'}`}
                                        >
                                            <option value="">Select Section</option>
                                            <option value="194C">194C - Contractor</option>
                                            <option value="194J">194J - Professional</option>
                                            <option value="194I">194I - Rent</option>
                                            <option value="194H">194H - Commission</option>
                                        </select>
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : ''}>Override Rate (%)</Label>
                                        <Input
                                            type="number"
                                            value={formData.tdsRate}
                                            onChange={(e) => setFormData({ ...formData, tdsRate: parseFloat(e.target.value) || 0 })}
                                            placeholder="Standard rate applies if 0"
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                        />
                                    </div>
                                </div>
                            )}
                        </div>
                        <div><Label className={isDark ? 'text-gray-300' : ''}>Notes</Label><Input value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                        <DialogFooter><Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button><Button type="submit">{editingVendor ? 'Update' : 'Create'}</Button></DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
            <ChatWidget />
        </div>
    );
}


