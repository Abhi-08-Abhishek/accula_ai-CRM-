'use client';

import { useEffect, useState, useMemo } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter, useSearchParams } from 'next/navigation';
import { logisticsSopApi } from '@/lib/api-client';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { createInvoice, fetchCustomers, fetchItems } from '@/store/slices/invoiceSlice';
import { createProduct } from '@/store/slices/productSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useToast } from '@/components/ui/use-toast';
import { Plus, X, Loader2, ArrowLeft, FileText, AlertCircle } from 'lucide-react';
import { motion } from 'framer-motion';
import { getCurrencyList, formatWithSymbol, CurrencyCode } from '@/lib/currency';
import { cn } from '@/lib/utils';

interface InvoiceItem { id?: string; itemId?: string; title: string; description: string; quantity: number; rate: number; gstRate: number; availableStock?: number; hsnCode?: string; unit?: string; packagingQty?: number; packagingUnit?: string; discount?: number; variety?: string; location?: string; }

export default function NewInvoicePage() {
  const { user, activeCompany, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const { toast } = useToast();
  const dispatch = useAppDispatch();
  const searchParams = useSearchParams();
  const dispatchId = searchParams.get('dispatchId');
  const { customers, items, loading } = useAppSelector((state) => state.invoices);

  // No validation needed per user request
  // const { validate, getError, clearErrors } = useFormValidation({ schema: createInvoiceSchema });

  const [formData, setFormData] = useState({
    customer: '',
    issueDate: new Date().toISOString().split('T')[0],
    dueDate: '',
    notes: '',
    isInterState: false,
    currency: 'INR' as CurrencyCode,
    exchangeRate: 1,
    // Transport Details
    vehicleNumber: '',
    driverName: '',
    driverLicense: '',
    driverMobile: '',
    truckOwner: '',
    engineNumber: '',
    chassisNumber: '',
    transporterName: '',
    transporterPhone: '',
    biltyNumber: '',
    saleOrderNumber: '',
    reverseCharge: false,
    salesPersonName: '',
    // Shipping Address
    shippingName: '',
    shippingAddress: '',
    shippingCity: '',
    shippingState: '',
    shippingPincode: '',
    shippingGstin: '',
    shippingPhone: '',
    showShipping: false, // Toggle for shipping address section
    items: [{ id: '', title: '', description: '', quantity: 1, rate: 0, gstRate: 0, hsnCode: '', unit: 'Nos', variety: '', location: '' }] as InvoiceItem[],
    insuranceAmount: 0,
    freightAmount: 0,
  });

  useEffect(() => { if (!authLoading && !user) router.push('/login'); }, [user, authLoading, router]);
  useEffect(() => {
    if (user && activeCompany) {
      dispatch(fetchCustomers());
      dispatch(fetchItems());
      if (dispatchId) fetchDispatchDetails(dispatchId);
    }
  }, [user, activeCompany, dispatch, dispatchId]);

  const fetchDispatchDetails = async (id: string) => {
    try {
      const res = await logisticsSopApi.getLoadingAdviceById(id);
      const advice = res.data?.loadingAdvice || res.data;
      if (advice) {
        setFormData(prev => ({
          ...prev,
          customer: advice.salesOrder?.customerId || '',
          vehicleNumber: advice.truckNumber || '',
          driverName: advice.driverName || '',
          saleOrderNumber: advice.salesOrder?.orderNumber || '',
          items: advice.items?.map((item: any) => ({
            itemId: item.itemId,
            title: item.variety ? `${item.description} (${item.variety})` : (item.description || ''),
            description: item.description || '',
            quantity: advice.dispatchOrder?.actualQuantity || item.quantity || 0,
            rate: item.salesOrderItem?.rate || 0,
            gstRate: item.salesOrderItem?.gstRate || 0,
            unit: item.unit || 'Nos',
            variety: item.variety || '',
            location: item.location || '',
            weight: advice.dispatchOrder?.actualWeight || item.weight || 0
          })) || prev.items
        }));
        toast({ title: 'Success', description: 'Dispatch details auto-populated' });
      }
    } catch (err: any) {
      toast({ title: 'Error', description: 'Failed to fetch dispatch details', variant: 'destructive' });
    }
  };

  // Removed local fetchFunctions as they are now dispatched
  // const fetchCustomers = ...
  // const fetchItems = ...

  const addItem = () => setFormData({ ...formData, items: [...formData.items, { id: '', title: '', description: '', quantity: 1, rate: 0, gstRate: 0, hsnCode: '', unit: 'Nos', variety: '', location: '' }] });
  const removeItem = (i: number) => { if (confirm('Remove this item?')) setFormData({ ...formData, items: formData.items.filter((_, idx) => idx !== i) }); };
  const updateItem = (i: number, field: string, value: any) => { const newItems = [...formData.items]; if (field === '') newItems[i] = value; else newItems[i] = { ...newItems[i], [field]: value }; setFormData({ ...formData, items: newItems }); };
  const handleSelectItem = (i: number, itemId: string) => {
    const s = items.find((x) => x.id === itemId);
    if (s) updateItem(i, '', { ...formData.items[i], id: s.id, itemId: s.id, title: s.title || s.name || '', description: s.description || '', rate: s.rate || 0, gstRate: s.gstRate ?? 0, quantity: formData.items[i].quantity || 1, availableStock: s.quantity || 0, hsnCode: s.hsnCode || '', unit: s.unit || 'Nos' });
    else updateItem(i, '', { id: '', itemId: '', title: '', description: '', quantity: 1, rate: 0, gstRate: 0, availableStock: undefined, hsnCode: '', unit: 'Nos' });
  };

  const totals = useMemo(() => {
    const subtotal = formData.items.reduce((a, i) => a + (i.rate || 0) * (i.quantity || 0), 0);
    const totalDiscount = formData.items.reduce((a, i) => a + (Number(i.discount) || 0), 0);
    const taxableAmount = subtotal - totalDiscount;
    const gst = formData.items.reduce((a, i) => {
      const itemBase = ((i.rate || 0) * (i.quantity || 0)) - (Number(i.discount) || 0);
      return a + (itemBase * (i.gstRate || 0)) / 100;
    }, 0);
    const total = taxableAmount + gst;
    const insurance = Number(formData.insuranceAmount) || 0;
    const freight = Number(formData.freightAmount) || 0;
    const finalBeforeTcs = total + insurance + freight;

    // TCS Estimation
    const selectedCustomer = customers.find(c => c.id === formData.customer);
    const tcsRate = (selectedCustomer as any)?.tcsApplicable ? ((selectedCustomer as any)?.tcsRate || 0) : 0;
    const tcsAmount = finalBeforeTcs * (tcsRate / 100);
    const grandTotal = finalBeforeTcs + tcsAmount;

    const baseAmount = grandTotal * formData.exchangeRate;
    return { subtotal, totalDiscount, taxableAmount, gst, total, tcsAmount, tcsRate, grandTotal, baseAmount };
  }, [formData.items, formData.exchangeRate, formData.customer, customers]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // No validation logic here per user request


    // Fallback: basic checks if schema passes but data still invalid
    if (!formData.customer || formData.items.some((i) => !i.title || i.quantity < 0)) {
      toast({ title: 'Error', description: 'Fill all required fields', variant: 'destructive' });
      return;
    }

    try {
      // Create new items first if needed
      const preparedItems = await Promise.all(formData.items.map(async (item) => {
        if (!item.id && activeCompany) {
          // Using dispatch(createProduct).unwrap() instead of itemApi.create
          const newItem = await dispatch(createProduct({
            name: item.title,
            description: item.description,
            quantity: item.quantity,
            rate: item.rate,
            gstRate: item.gstRate, // Mapped correctly?
            type: 'services', // Defaulting or inferring? Assuming service/goods based on something or generic
            category: 'General'
          })).unwrap();
          return { ...item, id: newItem.id };
        }
        return item;
      }));

      if (activeCompany) {
        await dispatch(createInvoice({
          ...formData,
          company: activeCompany.id,
          currency: formData.currency,
          exchangeRate: formData.exchangeRate,
          baseAmount: totals.baseAmount,
          // Backend will recalculate, but we send the visual total for reference if needed
          // items...
          items: preparedItems.map(item => ({ ...item, itemId: item.id || item.itemId }))
        })).unwrap();
        toast({ title: 'Success', description: 'Invoice created!' });
        router.push('/invoices');
      }
    } catch (err: any) {
      if (err?.errorType === 'INSUFFICIENT_STOCK' && err?.stockErrors) {
        const stockMsg = err.stockErrors.map((e: any) => `${e.title}: need ${e.requested}, have ${e.available}`).join('\n');
        toast({ title: 'Out of Stock', description: stockMsg, variant: 'destructive' });
      } else {
        toast({ title: 'Error', description: err?.message || err || 'Failed', variant: 'destructive' });
      }
    }
  };

  if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><Loader2 className="animate-spin h-10 w-10 text-blue-600" /></div>;
  if (!user) return null;

  return (
    <div className={`flex h-screen overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col min-w-0 h-screen overflow-hidden relative">
        <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => router.push('/invoices')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>New Invoice</h1>
          </div>
          <div className="flex items-center gap-3"><ThemeToggle /><CompanySwitcher /></div>
        </header>

        <main className="flex-1 overflow-y-auto overflow-x-hidden p-6 custom-scrollbar">
          {!activeCompany ? (
            <div className="flex items-center justify-center h-full"><div className="text-center"><FileText className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Select a company first</p></div></div>
          ) : (
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="max-w-5xl mx-auto">
              <form onSubmit={handleSubmit} className="space-y-6 pb-24">
                {/* Customer & Dates */}
                <div className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Invoice Details</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label className={isDark ? 'text-gray-300' : ''}>Customer *</Label>
                      <Select value={formData.customer} onValueChange={(v) => setFormData({ ...formData, customer: v })}>
                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="Select customer" /></SelectTrigger>
                        <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>{customers.map((c) => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}</SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>Issue Date</Label><Input type="date" value={formData.issueDate} onChange={(e) => setFormData({ ...formData, issueDate: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                    <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>Due Date</Label><Input type="date" value={formData.dueDate} onChange={(e) => setFormData({ ...formData, dueDate: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                    <div className="flex items-center gap-2 pt-6"><input type="checkbox" checked={formData.isInterState} onChange={(e) => setFormData({ ...formData, isInterState: e.target.checked })} className="w-4 h-4 rounded" /><Label className={isDark ? 'text-gray-300' : ''}>Inter-state transaction</Label></div>
                  </div>
                  <div className="mt-4 space-y-2">
                    <Label className={isDark ? 'text-gray-300' : ''}>Notes</Label>
                    <textarea value={formData.notes} onChange={(e) => setFormData({ ...formData, notes: e.target.value })} className={`w-full rounded-md border px-3 py-2 text-sm min-h-[80px] ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'bg-white border-gray-200'}`} />
                  </div>
                  {/* Currency Section */}
                  <div className={`mt-4 p-4 rounded-lg border ${isDark ? 'bg-[#2d3136]/50 border-[#3d4148]' : 'bg-blue-50 border-blue-200'}`}>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Currency</Label>
                        <Select value={formData.currency} onValueChange={(v) => setFormData({ ...formData, currency: v as CurrencyCode, exchangeRate: v === 'INR' ? 1 : formData.exchangeRate })}>
                          <SelectTrigger className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                          <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                            {getCurrencyList().map((c) => <SelectItem key={c.code} value={c.code}>{c.symbol} {c.code} - {c.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                      {formData.currency !== 'INR' && (
                        <>
                          <div className="space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>Exchange Rate (1 {formData.currency} = ? INR)</Label>
                            <Input
                              type="number"
                              step="any"
                              min="0.0001"
                              value={formData.exchangeRate}
                              onChange={(e) => setFormData({ ...formData, exchangeRate: parseFloat(e.target.value) || 1 })}
                              className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}
                            />
                          </div>
                          <div className="space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>Base Amount (INR)</Label>
                            <div className={`h-9 px-3 py-2 rounded-md border text-sm font-medium ${isDark ? 'bg-[#232629] border-[#3d4148] text-white' : 'bg-gray-100 border-gray-200'}`}>
                              ₹{totals.baseAmount.toFixed(2)}
                            </div>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Transport Details Section (Collapsible) */}
                  <details className={`mt-4 rounded-lg border ${isDark ? 'bg-[#2d3136]/50 border-[#3d4148]' : 'bg-green-50 border-green-200'}`}>
                    <summary className={`px-4 py-3 cursor-pointer font-medium ${isDark ? 'text-green-400' : 'text-green-700'}`}>
                      🚚 Transport Details (Optional)
                    </summary>
                    <div className="p-4 pt-0 grid grid-cols-1 md:grid-cols-3 gap-4">
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Vehicle Number</Label>
                        <Input value={formData.vehicleNumber} onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })} placeholder="MP09XY1234" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Driver Name</Label>
                        <Input value={formData.driverName} onChange={(e) => setFormData({ ...formData, driverName: e.target.value })} placeholder="Driver name" className={isDark ? 'bg-[#232629] border-[#3d4136]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Driver License</Label>
                        <Input value={formData.driverLicense} onChange={(e) => setFormData({ ...formData, driverLicense: e.target.value })} placeholder="DL Number" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Driver Mobile</Label>
                        <Input value={formData.driverMobile} onChange={(e) => setFormData({ ...formData, driverMobile: e.target.value })} placeholder="9876543210" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Truck Owner</Label>
                        <Input value={formData.truckOwner} onChange={(e) => setFormData({ ...formData, truckOwner: e.target.value })} placeholder="Owner Name" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Engine Number</Label>
                        <Input value={formData.engineNumber} onChange={(e) => setFormData({ ...formData, engineNumber: e.target.value })} placeholder="Engine Number" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Chassis Number</Label>
                        <Input value={formData.chassisNumber} onChange={(e) => setFormData({ ...formData, chassisNumber: e.target.value })} placeholder="Chassis Number" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Transporter Name</Label>
                        <Input value={formData.transporterName} onChange={(e) => setFormData({ ...formData, transporterName: e.target.value })} placeholder="Transport company" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Transporter Phone</Label>
                        <Input value={formData.transporterPhone} onChange={(e) => setFormData({ ...formData, transporterPhone: e.target.value })} placeholder="9876543210" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Bilty/LR Number</Label>
                        <Input value={formData.biltyNumber} onChange={(e) => setFormData({ ...formData, biltyNumber: e.target.value })} placeholder="LR-12345" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Sales Person</Label>
                        <Input value={formData.salesPersonName} onChange={(e) => setFormData({ ...formData, salesPersonName: e.target.value })} placeholder="Sales person name" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Sale Order Number</Label>
                        <Input value={formData.saleOrderNumber} onChange={(e) => setFormData({ ...formData, saleOrderNumber: e.target.value })} placeholder="SO-12345" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                      </div>
                      <div className="flex items-center gap-2 pt-6">
                        <input type="checkbox" checked={formData.reverseCharge} onChange={(e) => setFormData({ ...formData, reverseCharge: e.target.checked })} className="w-4 h-4 rounded" />
                        <Label className={isDark ? 'text-gray-300' : ''}>Reverse Charge</Label>
                      </div>
                    </div>
                  </details>

                  {/* Shipping Address Section (Toggle) */}
                  <div className="mt-4">
                    <div className="flex items-center gap-2 mb-2">
                      <input type="checkbox" checked={formData.showShipping} onChange={(e) => setFormData({ ...formData, showShipping: e.target.checked })} className="w-4 h-4 rounded" />
                      <Label className={isDark ? 'text-gray-300' : ''}>Different Shipping Address</Label>
                    </div>
                    {formData.showShipping && (
                      <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136]/50 border-[#3d4148]' : 'bg-purple-50 border-purple-200'}`}>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                          <div className="space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>Shipping Name</Label>
                            <Input value={formData.shippingName} onChange={(e) => setFormData({ ...formData, shippingName: e.target.value })} placeholder="Recipient name" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                          </div>
                          <div className="md:col-span-2 space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>Shipping Address</Label>
                            <Input value={formData.shippingAddress} onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })} placeholder="Full address" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                          </div>
                          <div className="space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>City</Label>
                            <Input value={formData.shippingCity} onChange={(e) => setFormData({ ...formData, shippingCity: e.target.value })} placeholder="City" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                          </div>
                          <div className="space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>State</Label>
                            <Input value={formData.shippingState} onChange={(e) => setFormData({ ...formData, shippingState: e.target.value })} placeholder="State" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                          </div>
                          <div className="space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>Pincode</Label>
                            <Input value={formData.shippingPincode} onChange={(e) => setFormData({ ...formData, shippingPincode: e.target.value })} placeholder="400001" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                          </div>
                          <div className="space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>GSTIN</Label>
                            <Input value={formData.shippingGstin} onChange={(e) => setFormData({ ...formData, shippingGstin: e.target.value })} placeholder="27XXXXX" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                          </div>
                          <div className="space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>Phone</Label>
                            <Input value={formData.shippingPhone} onChange={(e) => setFormData({ ...formData, shippingPhone: e.target.value })} placeholder="9876543210" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''} />
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Financial Extras (Insurance/Freight) */}
                  <div className={`mt-4 p-4 rounded-lg border ${isDark ? 'bg-[#2d3136]/50 border-[#3d4148]' : 'bg-orange-50 border-orange-200'}`}>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Insurance Amount (₹)</Label>
                        <Input
                          type="number"
                          step="any"
                          value={formData.insuranceAmount}
                          onChange={(e) => setFormData({ ...formData, insuranceAmount: parseFloat(e.target.value) || 0 })}
                          className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}
                        />
                      </div>
                      <div className="space-y-2">
                        <Label className={isDark ? 'text-gray-300' : ''}>Freight Amount (₹)</Label>
                        <Input
                          type="number"
                          step="any"
                          value={formData.freightAmount}
                          onChange={(e) => setFormData({ ...formData, freightAmount: parseFloat(e.target.value) || 0 })}
                          className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Items */}
                <div className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Items *</h3>
                    <Button type="button" variant="outline" size="sm" onClick={addItem} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}><Plus className="w-4 h-4 mr-2" />Add Item</Button>
                  </div>

                  {/* Column Headers - Removed for two-row layout */}

                  <div className="space-y-4">
                    {formData.items.map((item, i) => (
                      <div key={i} className={`p-4 rounded-xl border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'} shadow-sm`}>
                        <div className="space-y-4">
                          {/* Row 1: Item Selection & Title */}
                          <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
                            <div className="col-span-1 md:col-span-4">
                              <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Select Item</Label>
                              <Select value={item.id || '__new__'} onValueChange={(v) => handleSelectItem(i, v === '__new__' ? '' : v)}>
                                <SelectTrigger className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`}><SelectValue placeholder="+ New item" /></SelectTrigger>
                                <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}><SelectItem value="__new__">+ New item</SelectItem>{items.map((x) => <SelectItem key={x.id} value={x.id}>{x.title || x.name}</SelectItem>)}</SelectContent>
                              </Select>
                            </div>
                            <div className="col-span-1 md:col-span-4">
                              <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Item Title / Description *</Label>
                              <Input value={item.title} onChange={(e) => updateItem(i, 'title', e.target.value)} className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`} required />
                            </div>
                            <div className="col-span-1 md:col-span-2">
                              <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Quantity *</Label>
                              <Input
                                type="number"
                                min="0"
                                step="any"
                                value={item.quantity}
                                onChange={(e) => updateItem(i, 'quantity', parseFloat(e.target.value))}
                                className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'} ${item.availableStock !== undefined && item.quantity > item.availableStock ? 'border-red-500 ring-1 ring-red-500' : ''}`}
                                required
                              />
                              {item.availableStock !== undefined && <div className={`text-[10px] mt-1.5 font-medium ${item.quantity > item.availableStock ? 'text-red-500' : 'text-green-500'}`}>Available: {item.availableStock}</div>}
                            </div>

                          </div>

                          {/* Row 2: Numeric Fields & Actions */}
                          <div className="grid grid-cols-2 md:grid-cols-12 gap-4 items-end">
                            <div className="col-span-1 md:col-span-2">
                              <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Rate *</Label>
                              <Input type="number" min="0" step="any" value={item.rate} onChange={(e) => updateItem(i, 'rate', parseFloat(e.target.value))} className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`} />
                            </div>

                            <div className="col-span-1 md:col-span-2">
                              <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Unit</Label>
                              <Input value={item.unit || 'Nos'} onChange={(e) => updateItem(i, 'unit', e.target.value)} className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`} />
                            </div>
                            <div className="col-span-1 md:col-span-2">
                              <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>HSN/SAC</Label>
                              <Input value={item.hsnCode || ''} onChange={(e) => updateItem(i, 'hsnCode', e.target.value)} className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`} />
                            </div>
                            <div className="col-span-1 md:col-span-2">
                              <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Discount</Label>
                              <Input type="number" min="0" step="any" value={item.discount || 0} onChange={(e) => updateItem(i, 'discount', parseFloat(e.target.value) || 0)} className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`} />
                            </div>
                            {activeCompany?.enableGst !== false && (
                              <div className="col-span-1 md:col-span-2">
                                <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>GST%</Label>
                                <Input type="number" min="0" max="100" value={item.gstRate} onChange={(e) => updateItem(i, 'gstRate', parseFloat(e.target.value))} className={`h-10 ${isDark ? 'bg-[#232629] border-[#3d4148]' : 'bg-white border-gray-200'}`} />
                              </div>
                            )}
                            <div className={`col-span-1 ${activeCompany?.enableGst !== false ? 'md:col-span-2' : 'md:col-span-3'} text-right`}>
                              <Label className={`text-xs font-semibold mb-1.5 block ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Amount</Label>
                              <div className={`h-10 flex items-center justify-end px-3 rounded-md border ${isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white' : 'bg-gray-100 border-gray-200 text-gray-900'} font-bold`}>
                                {formatWithSymbol(((item.quantity || 0) * (item.rate || 0) - (item.discount || 0)) * (1 + (item.gstRate || 0) / 100), formData.currency)}
                              </div>
                            </div>
                            <div className="col-span-1 md:col-span-1 flex justify-end">
                              {formData.items.length > 1 && (
                                <Button type="button" variant="ghost" size="icon" onClick={() => removeItem(i)} className="text-red-500 hover:text-red-600 hover:bg-red-50 h-10 w-10">
                                  <X className="w-5 h-5" />
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Totals & Submit */}
                <div className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <div className="flex justify-between items-end">
                    <div className="space-y-1">
                      <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Subtotal: <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatWithSymbol(totals.subtotal, formData.currency)}</span></div>
                      {totals.totalDiscount > 0 && (
                        <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Discount: <span className="font-medium text-red-500">-{formatWithSymbol(totals.totalDiscount, formData.currency)}</span></div>
                      )}
                      {totals.totalDiscount > 0 && (
                        <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Taxable Amount: <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatWithSymbol(totals.taxableAmount, formData.currency)}</span></div>
                      )}
                      {activeCompany?.enableGst !== false && (
                        <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>GST: <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatWithSymbol(totals.gst, formData.currency)}</span></div>
                      )}
                      {totals.tcsAmount > 0 && (
                        <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                          TCS ({totals.tcsRate}%): <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatWithSymbol(totals.tcsAmount, formData.currency)}</span>
                          <span className="text-[10px] ml-1 text-orange-500">(Est)</span>
                        </div>
                      )}
                      {(Number(formData.insuranceAmount) > 0 || Number(formData.freightAmount) > 0) && (
                        <>
                          {Number(formData.insuranceAmount) > 0 && <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Insurance: <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatWithSymbol(formData.insuranceAmount, formData.currency)}</span></div>}
                          {Number(formData.freightAmount) > 0 && <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Freight: <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatWithSymbol(formData.freightAmount, formData.currency)}</span></div>}
                        </>
                      )}
                      <div className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>Total: <span className="text-blue-600">{formatWithSymbol(totals.grandTotal, formData.currency)}</span></div>
                      {formData.currency !== 'INR' && <div className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>≈ ₹{totals.baseAmount.toFixed(2)} INR</div>}
                    </div>
                    <div className="flex gap-3">
                      <Button type="button" variant="outline" onClick={() => router.back()} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>Cancel</Button>
                      <Button type="submit" disabled={loading} className="bg-blue-600 hover:bg-blue-700">{loading ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Creating...</> : 'Create Invoice'}</Button>
                    </div>
                  </div>
                </div>
              </form>
            </motion.div>
          )}
        </main>
      </div>
      <ChatWidget />
    </div>
  );
}


