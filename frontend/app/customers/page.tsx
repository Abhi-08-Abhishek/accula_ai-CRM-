'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { usePermissions } from '@/hooks/usePermissions';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import CanDisable from "@/components/CanDisable";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchCustomers, createCustomer, updateCustomer, deleteCustomer, Customer } from '@/store/slices/customerSlice';
import {
  fetchEmployeeCustomers, createEmployeeCustomer, updateEmployeeCustomer, deleteEmployeeCustomer,
  selectEmployeeCustomers, selectEmployeeCustomersLoading
} from '@/store/slices/employeeSlice';
import { Plus, Users, Edit, Trash2, Search, RefreshCw, Building2, Mail, Phone, MapPin, Camera, Loader2, Import } from 'lucide-react';
import { mediaApi } from '@/lib/api-client';
import { motion, AnimatePresence } from 'framer-motion';
import { Switch } from '@/components/ui/switch';
import { Separator } from '@/components/ui/separator';

export default function CustomersPage() {
  const router = useRouter();
  const { toast } = useToast();
  const { user, employee, activeCompany, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { can } = usePermissions();
  const dispatch = useAppDispatch();

  // Redux state for admin users
  const { customers: reduxCustomers, loading: reduxLoading } = useAppSelector((state) => state.customers);

  // Redux state for employee users
  const employeeCustomers = useAppSelector(selectEmployeeCustomers);
  const employeeLoading = useAppSelector(selectEmployeeCustomersLoading);

  // Use appropriate customers based on user type
  const customers = employee ? employeeCustomers : reduxCustomers;
  const loading = employee ? employeeLoading : reduxLoading;

  const [search, setSearch] = useState('');
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<any>(null);
  const [formData, setFormData] = useState({
    name: '', email: '', phone: '', gstin: '', address: '', city: '', state: '', pincode: '', country: 'India', preferredLanguage: 'en-IN',
    tcsApplicable: false, tcsSection: '', tcsRate: 0
  });
  const [uploadingId, setUploadingId] = useState<string | null>(null);

  useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);
  useEffect(() => { if (employee && !can('customer', 'view')) { toast({ title: 'Access Denied', variant: 'destructive' }); router.push('/dashboard'); } }, [employee, can]);
  useEffect(() => { if ((user || employee) && activeCompany) fetchCustomersData(); }, [user, employee, activeCompany]);

  const fetchCustomersData = async () => {
    if (employee) {
      // Employee: use Redux employeeSlice
      dispatch(fetchEmployeeCustomers({ force: true }));
    } else {
      // Admin: use Redux customerSlice
      dispatch(fetchCustomers({ force: true }));
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this customer?')) return;
    try {
      if (employee) {
        await dispatch(deleteEmployeeCustomer(id)).unwrap();
        toast({ title: 'Deleted' });
        dispatch(fetchEmployeeCustomers({ force: true }));
      } else {
        await dispatch(deleteCustomer(id)).unwrap();
        toast({ title: 'Deleted' });
      }
    }
    catch (e: any) { toast({ title: 'Error', description: e || 'Failed', variant: 'destructive' }); }
  };

  const handleCreate = () => {
    setEditingCustomer(null);
    setFormData({
      name: '', email: '', phone: '', gstin: '', address: '', city: '', state: '', pincode: '', country: 'India', preferredLanguage: 'en-IN',
      tcsApplicable: false, tcsSection: '', tcsRate: 0
    });
    setDialogOpen(true);
  };
  const handleEdit = (c: any) => {
    setEditingCustomer(c);
    setFormData({
      name: c.name, email: c.email || '', phone: c.phone || '', gstin: c.gstin || '', address: c.address || '', city: c.city || '', state: c.state || '', pincode: c.pincode || '', country: c.country || 'India', preferredLanguage: c.preferredLanguage || 'en-IN',
      tcsApplicable: c.tcsApplicable || false,
      tcsSection: c.tcsSection || '',
      tcsRate: c.tcsRate || 0
    });
    setDialogOpen(true);
  };

  const handleSubmit = async (e: any) => {
    e.preventDefault();
    try {
      if (employee) {
        // Employee: use Redux employeeSlice
        if (editingCustomer) {
          await dispatch(updateEmployeeCustomer({ id: editingCustomer.id, data: formData })).unwrap();
          toast({ title: 'Updated' });
        } else {
          await dispatch(createEmployeeCustomer(formData)).unwrap();
          toast({ title: 'Created' });
        }
        dispatch(fetchEmployeeCustomers({ force: true }));
      } else {
        // Admin: use Redux customerSlice
        if (editingCustomer) {
          await dispatch(updateCustomer({ id: editingCustomer.id, data: formData })).unwrap();
          toast({ title: 'Updated' });
        } else {
          await dispatch(createCustomer(formData)).unwrap();
          toast({ title: 'Created' });
        }
      }
      setDialogOpen(false);
    } catch (e: any) {
      toast({ title: 'Error', description: e || 'Failed', variant: 'destructive' });
    }
  };

  const handleImageUpload = async (customerId: string, file: File) => {
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      toast({ title: 'Invalid file', description: 'Please select an image file', variant: 'destructive' });
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      toast({ title: 'File too large', description: 'Image must be less than 5MB', variant: 'destructive' });
      return;
    }

    setUploadingId(customerId);
    try {
      await mediaApi.uploadCustomerImage(customerId, file);
      toast({ title: 'Success', description: 'Profile picture updated' });
      fetchCustomersData();
    } catch (err: any) {
      toast({ title: 'Upload Failed', description: err.response?.data?.message || 'Error uploading image', variant: 'destructive' });
    } finally {
      setUploadingId(null);
    }
  };


  const filteredCustomers = customers.filter(c => c.name?.toLowerCase().includes(search.toLowerCase()) || c.email?.toLowerCase().includes(search.toLowerCase()));

  if (authLoading || loading) {
    return (
      <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
        <div className="text-center"><div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div><p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading...</p></div>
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
            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Customers</h1>
            <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Manage customer database</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={fetchCustomersData} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}><RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh</Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <Button variant="ghost" size="sm" onClick={() => router.push('/import?type=customers')} className={`h-8 gap-2 ${isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : ''}`}>
              <Import className="w-4 h-4" /> Import
            </Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <ThemeToggle /><CompanySwitcher />
            <CanDisable resource="customer" action="create">{(disabled) => (<Button onClick={handleCreate} disabled={disabled} size="sm" className="bg-blue-600 hover:bg-blue-700"><Plus className="h-4 w-4 mr-1.5" /> New Customer</Button>)}</CanDisable>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {!activeCompany ? (
            <div className="flex items-center justify-center h-full"><div className="text-center"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select a company</p></div></div>
          ) : (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="grid grid-cols-2 gap-4">
                {[{ label: 'Total Customers', value: customers.length, icon: Users, color: 'blue' }].map((stat, i) => (
                  <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
                    <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                      <div className="flex items-center justify-between mb-3">
                        <span className={`text-xs font-medium uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stat.label}</span>
                        <div className="p-1.5 rounded-lg bg-blue-500/20"><stat.icon className="w-4 h-4 text-blue-500" /></div>
                      </div>
                      <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              <div className={`p-4 rounded-xl border flex items-center gap-4 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <div className="flex-1 relative">
                  <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                  <Input placeholder="Search customers..." value={search} onChange={(e) => setSearch(e.target.value)} className={`pl-10 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                </div>
              </div>

              <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                {filteredCustomers.length > 0 ? (
                  <Table>
                    <TableHeader>
                      <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>#</TableHead>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Name</TableHead>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Contact</TableHead>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Location</TableHead>
                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {filteredCustomers.map((c, i) => (
                        <TableRow key={c.id} className={`cursor-pointer ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`} onClick={() => router.push(`/customers/${c.id}`)}>
                          <TableCell className={isDark ? 'text-gray-500' : 'text-gray-400'}>{i + 1}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-3">
                              <div
                                className={`relative w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium overflow-hidden group cursor-pointer ${isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-600'}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  const input = document.createElement('input');
                                  input.type = 'file';
                                  input.accept = 'image/*';
                                  input.onchange = (ie) => {
                                    const file = (ie.target as HTMLInputElement).files?.[0];
                                    if (file) handleImageUpload(c.id, file);
                                  };
                                  input.click();
                                }}
                              >
                                {uploadingId === c.id ? (
                                  <Loader2 className="w-4 h-4 animate-spin text-blue-500" />
                                ) : c.profileImageUrl ? (
                                  <img
                                    src={c.profileImageUrl}
                                    alt={c.name}
                                    className="w-full h-full object-cover group-hover:opacity-40 transition-opacity"
                                  />
                                ) : (
                                  c.name?.charAt(0).toUpperCase()
                                )}
                                <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/20">
                                  <Camera className="w-3 h-3 text-white" />
                                </div>
                              </div>
                              <div>
                                <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{c.name}</p>
                              </div>
                            </div>
                          </TableCell>
                          <TableCell><div className="space-y-1"><div className={`flex items-center gap-1.5 text-sm ${isDark ? 'text-gray-300' : ''}`}><Mail className="w-3 h-3" />{c.email}</div>{c.phone && <div className={`flex items-center gap-1.5 text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}><Phone className="w-3 h-3" />{c.phone}</div>}</div></TableCell>
                          <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{[(c as any).city, (c as any).state, (c as any).country].filter(Boolean).join(', ') || '-'}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <CanDisable resource="customer" action="edit">{(d) => (<Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleEdit(c); }} disabled={d} className={isDark ? 'hover:bg-[#2d3136]' : ''}><Edit className="w-4 h-4" /></Button>)}</CanDisable>
                              <CanDisable resource="customer" action="delete">{(d) => (<Button variant="ghost" size="sm" onClick={(e) => { e.stopPropagation(); handleDelete(c.id); }} disabled={d} className={`${isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'}`}><Trash2 className="w-4 h-4 text-red-500" /></Button>)}</CanDisable>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                ) : (
                  <div className="p-12 text-center"><Users className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>No customers found</p>{can('customer', 'create') && <Button onClick={handleCreate} size="sm" className="mt-3"><Plus className="w-4 h-4 mr-1.5" /> Add Customer</Button>}</div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
      <ChatWidget />

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className={`max-w-lg ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
          <DialogHeader><DialogTitle className={isDark ? 'text-white' : ''}>{editingCustomer ? 'Edit' : 'Add'} Customer</DialogTitle></DialogHeader>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div><Label className={isDark ? 'text-gray-300' : ''}>Name *</Label><Input value={formData.name} onChange={(e) => setFormData({ ...formData, name: e.target.value })} required className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
              <div><Label className={isDark ? 'text-gray-300' : ''}>Phone</Label><Input value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} placeholder="+91 98765 43210" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div><Label className={isDark ? 'text-gray-300' : ''}>Email</Label><Input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} placeholder="Optional" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
              <div><Label className={isDark ? 'text-gray-300' : ''}>GSTIN</Label><Input value={formData.gstin} onChange={(e) => setFormData({ ...formData, gstin: e.target.value.toUpperCase() })} placeholder="22AAAAA0000A1Z5" maxLength={15} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <Label className={isDark ? 'text-gray-300' : ''}>Preferred Voice Language</Label>
                <Select value={formData.preferredLanguage} onValueChange={(v) => setFormData({ ...formData, preferredLanguage: v })}>
                  <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                    <SelectValue placeholder="Select Language" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="en-IN">English (India)</SelectItem>
                    <SelectItem value="hi-IN">Hindi</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div><Label className={isDark ? 'text-gray-300' : ''}>Address</Label><Input value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <div className="grid grid-cols-4 gap-3">
              <div><Label className={isDark ? 'text-gray-300' : ''}>City</Label><Input value={formData.city} onChange={(e) => setFormData({ ...formData, city: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
              <div><Label className={isDark ? 'text-gray-300' : ''}>State</Label><Input value={formData.state} onChange={(e) => setFormData({ ...formData, state: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
              <div><Label className={isDark ? 'text-gray-300' : ''}>Pincode</Label><Input value={formData.pincode} onChange={(e) => setFormData({ ...formData, pincode: e.target.value })} maxLength={6} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
              <div><Label className={isDark ? 'text-gray-300' : ''}>Country</Label><Input value={formData.country} onChange={(e) => setFormData({ ...formData, country: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            </div>

            <Separator className={isDark ? 'bg-gray-700' : ''} />

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <Label className={isDark ? 'text-gray-200' : ''}>TCS Compliance</Label>
                  <p className="text-xs text-gray-500">Enable Tax Collected at Source for this customer</p>
                </div>
                <Switch
                  checked={formData.tcsApplicable}
                  onCheckedChange={(checked) => setFormData({ ...formData, tcsApplicable: checked })}
                />
              </div>

              {formData.tcsApplicable && (
                <div className="grid grid-cols-2 gap-4 animate-in fade-in slide-in-from-top-2">
                  <div>
                    <Label className={isDark ? 'text-gray-300' : ''}>TCS Section</Label>
                    <Select value={formData.tcsSection} onValueChange={(v) => {
                      // Auto-set rate based on common sections
                      let rate = formData.tcsRate;
                      if (v === '206C(1H)') rate = 0.1;
                      if (v === '206C(1)') rate = 1.0;
                      setFormData({ ...formData, tcsSection: v, tcsRate: rate });
                    }}>
                      <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                        <SelectValue placeholder="Select Section" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="206C(1H)">206C(1H) - Sale of Goods (0.1%)</SelectItem>
                        <SelectItem value="206C(1)">206C(1) - Liquor/Scrap/Timber (1%)</SelectItem>
                        <SelectItem value="206C(1F)">206C(1F) - Motor Vehicles (1%)</SelectItem>
                        <SelectItem value="206C(1G)">206C(1G) - Overseas Remittance (5%/20%)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className={isDark ? 'text-gray-300' : ''}>TCS Rate (%)</Label>
                    <Input
                      type="number"
                      step="0.01"
                      value={formData.tcsRate}
                      onChange={(e) => setFormData({ ...formData, tcsRate: parseFloat(e.target.value) || 0 })}
                      className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                    />
                  </div>
                </div>
              )}
            </div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button><Button type="submit">{editingCustomer ? 'Update' : 'Create'}</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}


