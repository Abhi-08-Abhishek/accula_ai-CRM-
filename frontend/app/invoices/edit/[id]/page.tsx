'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { fetchInvoiceById, updateInvoice } from '@/store/slices/invoiceSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useToast } from '@/components/ui/use-toast';
import { Loader2, ArrowLeft, Save, Plus, Trash2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';
import { itemApi } from '@/lib/api-client';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';

export default function EditInvoicePage() {
  const { id } = useParams();
  const { user, employee, activeCompany } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const { toast } = useToast();
  const dispatch = useAppDispatch();
  const { selectedInvoice, loading: sliceLoading } = useAppSelector((state) => state.invoices);

  const [loading, setLoading] = useState(false);
  const [formData, setFormData] = useState<any>(null);

  const [products, setProducts] = useState<any[]>([]);

  // Load invoice and products
  useEffect(() => {
    if ((user || employee) && activeCompany && id) {
      // Fetch invoice
      dispatch(fetchInvoiceById(id as string)).then((action) => {
        if (fetchInvoiceById.fulfilled.match(action)) {
          const invoice = action.payload;
          if (invoice.status?.toLowerCase() === 'paid') {
            toast({ title: 'Access Denied', description: 'Paid invoices cannot be edited.', variant: 'destructive' });
            router.push(`/invoices/${id}`);
            return;
          }

          // Map backend items to frontend structure
          const mappedItems = (invoice.items || []).map((item: any) => ({
            id: item.id || Math.random().toString(36).substr(2, 9),
            itemId: item.itemId || 'custom',
            title: item.title || item.description || '',
            quantity: item.quantity || 1,
            rate: item.rate || item.unitPrice || 0,
            taxRate: item.gstRate ?? item.taxRate ?? 0,
            discount: item.discount || 0,
            amount: item.amount || 0,
            hsnCode: item.hsnCode || '',
            unit: item.unit || 'pcs'
          }));

          setFormData({
            ...invoice,
            items: mappedItems.length > 0 ? mappedItems : [{ id: '1', title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, discount: 0 }]
          });
        }
      });

      // Fetch products for dropdown
      itemApi.getAll().then(res => {
        setProducts(res.data?.items || []);
      }).catch(err => console.error("Failed to fetch products", err));
    }
  }, [user, employee, activeCompany, id, dispatch, router, toast]);

  // Removed local fetchInvoice as dispatch handles it and we set formData from result
  // const fetchInvoice = ...

  const handleChange = (e: any) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const addItem = () => {
    const newItem = { id: Math.random().toString(36).substr(2, 9), title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, discount: 0 };
    setFormData({ ...formData, items: [...formData.items, newItem] });
  };

  const removeItem = (id: string) => {
    const newItems = formData.items.filter((item: any) => item.id !== id);
    setFormData({ ...formData, items: newItems.length > 0 ? newItems : [{ id: '1', title: '', quantity: 1, rate: 0, taxRate: 0, amount: 0, discount: 0 }] });
  };

  const updateItem = (id: string, field: string, value: any) => {
    const newItems = formData.items.map((item: any) => {
      if (item.id === id) {
        const updated = { ...item, [field]: value };

        // Auto-fill from product
        if (field === 'itemId' && value !== 'custom') {
          const product = products.find(p => p.id === value);
          if (product) {
            updated.title = product.title;
            updated.rate = product.rate || 0;
            updated.taxRate = product.gstRate ?? 0;
            updated.unit = product.unit || 'pcs';
          }
        }

        const sub = updated.quantity * updated.rate;
        const disc = Number(updated.discount) || 0;
        updated.amount = (sub - disc) * (1 + (updated.taxRate || 0) / 100);
        return updated;
      }
      return item;
    });
    setFormData({ ...formData, items: newItems });
  };

  const calculateTotals = () => {
    if (!formData?.items) return { subtotal: 0, totalTax: 0, total: 0 };
    const baseTotals = formData.items.reduce((acc: any, item: any) => {
      const sub = item.quantity * item.rate;
      const disc = Number(item.discount) || 0;
      const base = sub - disc;
      const tax = base * ((item.taxRate || 0) / 100);
      return {
        subtotal: acc.subtotal + sub,
        totalTax: acc.totalTax + tax,
        total: acc.total + (base + tax)
      };
    }, { subtotal: 0, totalTax: 0, total: 0 });

    const tcsRate = formData.customer?.tcsApplicable ? (formData.customer.tcsRate || 0) : 0;
    const tcsAmount = baseTotals.total * (tcsRate / 100);

    return {
      ...baseTotals,
      tcsAmount,
      tcsRate,
      grandTotal: baseTotals.total + tcsAmount
    };
  };

  const handleUpdate = async (e: any) => {
    e.preventDefault();
    setLoading(true);
    try {
      if (!activeCompany) return;

      const totals = calculateTotals();
      const payload = {
        ...formData,
        companyId: activeCompany.id,
        subtotal: totals.subtotal,
        totalTax: totals.totalTax,
        totalAmount: totals.grandTotal, // Send grand total including TCS
        tcsAmount: totals.tcsAmount,      // Pass estimated TCS
        items: formData.items.filter((i: any) => i.title).map((i: any) => ({
          itemId: i.itemId === 'custom' ? undefined : i.itemId,
          title: i.title,
          description: i.title, // Also map to description if separate UI field not present
          quantity: Number(i.quantity),
          rate: Number(i.rate),
          discount: Number(i.discount || 0),
          taxRate: Number(i.taxRate || 0),
          hsnCode: i.hsnCode || undefined,
          unit: i.unit || 'pcs'
        }))
      };

      await dispatch(updateInvoice({ id: id as string, data: payload })).unwrap();
      toast({ title: 'Success', description: 'Invoice updated!' });
      router.push(`/invoices/${id}`);
    } catch (err: any) {
      toast({ title: 'Error', description: err?.message || err || 'Failed', variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  const totals = calculateTotals();

  if (!formData) return (
    <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Loader2 className="animate-spin h-10 w-10 text-blue-600" />
    </div>
  );

  return (
    <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => router.push(`/invoices/${id}`)} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Edit Invoice {formData.invoiceNumber}</h1>
          </div>
          <div className="flex items-center gap-3"><ThemeToggle /><CompanySwitcher /></div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-4xl mx-auto">
            <form onSubmit={handleUpdate} className="space-y-6">
              <div className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Invoice Details</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Status</Label>
                    <Select value={formData.status || ''} onValueChange={(v) => setFormData({ ...formData, status: v })}>
                      <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="Select status" /></SelectTrigger>
                      <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                        <SelectItem value="UNPAID">Unpaid</SelectItem>
                        <SelectItem value="PAID">Paid</SelectItem>
                        <SelectItem value="OVERDUE">Overdue</SelectItem>
                        <SelectItem value="DRAFT">Draft</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Due Date</Label>
                    <Input name="dueDate" type="date" value={formData.dueDate ? new Date(formData.dueDate).toISOString().split('T')[0] : ''} onChange={handleChange} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="md:col-span-2 space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Notes</Label>
                    <textarea name="notes" value={formData.notes || ''} onChange={handleChange} className={`w-full rounded-md border px-3 py-2 text-sm min-h-[80px] ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'bg-white border-gray-200'}`} placeholder="Add notes..." />
                  </div>
                </div>
              </div>

              {/* Items Section */}
              <div className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Line Items</h3>
                  <Button type="button" variant="outline" size="sm" onClick={addItem} className={isDark ? 'border-[#3d4148] text-gray-300 hover:bg-[#2d3136]' : ''}>
                    <Plus className="w-4 h-4 mr-2" />Add Item
                  </Button>
                </div>

                <div className="space-y-4">
                  {formData.items.map((item: any, index: number) => (
                    <div key={item.id} className={`p-4 rounded-xl border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'} shadow-sm`}>
                      <div className="space-y-4">
                        {/* Row 1: Item Selection, Title & Quantity */}
                        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                          <div className="col-span-1 md:col-span-4">
                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Select Item</Label>
                            <Select value={item.itemId || 'custom'} onValueChange={(val) => updateItem(item.id, 'itemId', val)}>
                              <SelectTrigger className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}>
                                <SelectValue placeholder="Select item" />
                              </SelectTrigger>
                              <SelectContent className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                <SelectItem value="custom">Custom Item</SelectItem>
                                {products.map(p => (
                                  <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="col-span-1 md:col-span-4">
                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Description / Title *</Label>
                            <Input
                              className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                              value={item.title}
                              onChange={(e) => updateItem(item.id, 'title', e.target.value)}
                              placeholder="Enter item description"
                            />
                          </div>
                          <div className="col-span-1 md:col-span-2">
                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Quantity *</Label>
                            <Input
                              type="number"
                              min="0.01"
                              step="any"
                              value={item.quantity}
                              onChange={(e) => updateItem(item.id, 'quantity', Number(e.target.value))}
                              className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                            />
                          </div>
                          <div className="col-span-1 md:col-span-2 flex justify-end">
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon"
                              onClick={() => removeItem(item.id)}
                              className="text-red-500 hover:text-red-600 hover:bg-red-50 h-10 w-10 mt-6"
                            >
                              <Trash2 className="w-5 h-5" />
                            </Button>
                          </div>
                        </div>

                        {/* Row 2: Numeric Fields */}
                        <div className="grid grid-cols-2 md:grid-cols-12 gap-4 items-end">
                          <div className="col-span-1 md:col-span-2">
                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Rate *</Label>
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={item.rate}
                              onChange={(e) => updateItem(item.id, 'rate', Number(e.target.value))}
                              className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                            />
                          </div>
                          <div className="col-span-1 md:col-span-2">
                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Unit</Label>
                            <Input
                              value={item.unit || 'pcs'}
                              onChange={(e) => updateItem(item.id, 'unit', e.target.value)}
                              className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                            />
                          </div>
                          <div className="col-span-1 md:col-span-2">
                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>HSN/SAC</Label>
                            <Input
                              value={item.hsnCode || ''}
                              onChange={(e) => updateItem(item.id, 'hsnCode', e.target.value)}
                              className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                            />
                          </div>
                          <div className="col-span-1 md:col-span-2">
                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Discount</Label>
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={item.discount || 0}
                              onChange={(e) => updateItem(item.id, 'discount', Number(e.target.value))}
                              className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                            />
                          </div>
                          <div className="col-span-1 md:col-span-2">
                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Tax%</Label>
                            <Input
                              type="number"
                              min="0"
                              step="any"
                              value={item.taxRate}
                              onChange={(e) => updateItem(item.id, 'taxRate', Number(e.target.value))}
                              className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}
                            />
                          </div>
                          <div className="col-span-1 md:col-span-2 text-right">
                            <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Amount</Label>
                            <div className={`h-10 flex items-center justify-end px-3 rounded-md border ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'bg-gray-100 border-gray-200 text-gray-900'} font-bold`}>
                              ₹{item.amount.toFixed(2)}
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-6 flex justify-end">
                  <div className="w-64 space-y-3">
                    <div className="flex justify-between text-sm">
                      <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Subtotal</span>
                      <span className={isDark ? 'text-white' : 'text-gray-900'}>₹{totals.subtotal.toFixed(2)}</span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Tax</span>
                      <span className={isDark ? 'text-white' : 'text-gray-900'}>₹{totals.totalTax.toFixed(2)}</span>
                    </div>
                    {totals.tcsAmount > 0 && (
                      <div className="flex justify-between text-sm">
                        <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>TCS ({totals.tcsRate}%)</span>
                        <span className={isDark ? 'text-white' : 'text-gray-900'}>₹{totals.tcsAmount.toFixed(2)}</span>
                      </div>
                    )}
                    <div className={`flex justify-between border-t pt-3 font-bold ${isDark ? 'border-[#2d3136] text-white' : 'border-gray-200 text-gray-900'}`}>
                      <span>Total</span>
                      <span>₹{totals.grandTotal.toFixed(2)}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Transport Details Section (Collapsible) */}
              <details className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <summary className={`px-6 py-4 cursor-pointer font-medium ${isDark ? 'text-green-400' : 'text-green-700'}`}>
                  🚚 Transport Details (Optional)
                </summary>
                <div className="px-6 pb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Vehicle Number</Label>
                    <Input name="vehicleNumber" value={formData.vehicleNumber || ''} onChange={handleChange} placeholder="MP09XY1234" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Driver Name</Label>
                    <Input name="driverName" value={formData.driverName || ''} onChange={handleChange} placeholder="Driver name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Driver Mobile</Label>
                    <Input name="driverMobile" value={formData.driverMobile || ''} onChange={handleChange} placeholder="9876543210" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Driver License</Label>
                    <Input name="driverLicense" value={formData.driverLicense || ''} onChange={handleChange} placeholder="DL-XXXXX" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Truck Owner</Label>
                    <Input name="truckOwner" value={formData.truckOwner || ''} onChange={handleChange} placeholder="Owner name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Engine Number</Label>
                    <Input name="engineNumber" value={formData.engineNumber || ''} onChange={handleChange} placeholder="Engine #" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Chassis Number</Label>
                    <Input name="chassisNumber" value={formData.chassisNumber || ''} onChange={handleChange} placeholder="Chassis #" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Transporter Name</Label>
                    <Input name="transporterName" value={formData.transporterName || ''} onChange={handleChange} placeholder="Transport company" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Transporter Phone</Label>
                    <Input name="transporterPhone" value={formData.transporterPhone || ''} onChange={handleChange} placeholder="9876543210" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Bilty/LR Number</Label>
                    <Input name="biltyNumber" value={formData.biltyNumber || ''} onChange={handleChange} placeholder="LR-12345" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Sales Person Name</Label>
                    <Input name="salesPersonName" value={formData.salesPersonName || ''} onChange={handleChange} placeholder="Sales person name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Sale Order Ref #</Label>
                    <Input name="saleOrderNumber" value={formData.saleOrderNumber || ''} onChange={handleChange} placeholder="SO-12345 (Optional)" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="flex items-center gap-2 pt-6">
                    <input type="checkbox" name="reverseCharge" checked={formData.reverseCharge || false} onChange={(e) => setFormData({ ...formData, reverseCharge: e.target.checked })} className="w-4 h-4 rounded" />
                    <Label className={isDark ? 'text-gray-300' : ''}>Reverse Charge</Label>
                  </div>
                </div>
              </details>

              {/* Shipping Address Section (Collapsible) */}
              <details className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <summary className={`px-6 py-4 cursor-pointer font-medium ${isDark ? 'text-purple-400' : 'text-purple-700'}`}>
                  📦 Shipping Address (Optional)
                </summary>
                <div className="px-6 pb-6 grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Shipping Name</Label>
                    <Input name="shippingName" value={formData.shippingName || ''} onChange={handleChange} placeholder="Recipient name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Shipping Address</Label>
                    <Input name="shippingAddress" value={formData.shippingAddress || ''} onChange={handleChange} placeholder="Full address" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>City</Label>
                    <Input name="shippingCity" value={formData.shippingCity || ''} onChange={handleChange} placeholder="City" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>State</Label>
                    <Input name="shippingState" value={formData.shippingState || ''} onChange={handleChange} placeholder="State" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Pincode</Label>
                    <Input name="shippingPincode" value={formData.shippingPincode || ''} onChange={handleChange} placeholder="400001" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>GSTIN</Label>
                    <Input name="shippingGstin" value={formData.shippingGstin || ''} onChange={handleChange} placeholder="27XXXXX" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                  <div className="space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Phone</Label>
                    <Input name="shippingPhone" value={formData.shippingPhone || ''} onChange={handleChange} placeholder="9876543210" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                  </div>
                </div>
              </details>

              <div className="flex justify-end gap-3">
                <Button type="button" variant="outline" onClick={() => router.back()} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>Cancel</Button>
                <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700">
                  {loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : <><Save className="w-4 h-4 mr-2" />Save Changes</>}
                </Button>
              </div>
            </form>
          </motion.div>
        </main>
      </div>
      <ChatWidget />
    </div>
  );
}
