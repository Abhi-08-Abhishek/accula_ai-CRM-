'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { fetchInvoiceById, downloadInvoice, sendInvoice } from '@/store/slices/invoiceSlice';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
  Loader2, ArrowLeft, Edit, Download, Building2, User2, Send, FileText,
  CreditCard, Calendar, Clock, FileDown, Printer, MessageSquare, AlertTriangle
} from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { motion } from 'framer-motion';
import { invoiceApi } from '@/lib/api-client';
import { cn } from '@/lib/utils';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Separator } from '@/components/ui/separator';
import { Alert, AlertTitle, AlertDescription } from '@/components/ui/alert';
import { ShareInvoiceModal } from '@/components/invoices/ShareInvoiceModal';

/* ── Key-Value Row Component ── */
const KVRow = ({ label, value, isDark }: { label: string; value: string | number | null | undefined; isDark: boolean }) => (
  <div className="flex items-start py-[5px] text-[13px]">
    <span className={`font-medium min-w-[140px] flex-shrink-0 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{label}</span>
    <span className={`mx-2 flex-shrink-0 ${isDark ? 'text-gray-600' : 'text-gray-300'}`}>:</span>
    <span className={`font-medium ${value ? (isDark ? 'text-white' : 'text-gray-900') : (isDark ? 'text-gray-700' : 'text-gray-300')}`}>
      {value || '—'}
    </span>
  </div>
);

export default function ViewInvoicePage() {
  const { id } = useParams();
  const { user, employee, activeCompany } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const { toast } = useToast();
  const dispatch = useAppDispatch();
  const { selectedInvoice: invoice, loading } = useAppSelector((state) => state.invoices);

  // Payment Form State
  const [recordingPayment, setRecordingPayment] = useState(false);
  const [paymentAmount, setPaymentAmount] = useState('');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState('Cash');
  const [paymentReference, setPaymentReference] = useState('');
  const [paymentNotes, setPaymentNotes] = useState('');
  const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
  const [shareDialogOpen, setShareDialogOpen] = useState(false);

  const formatCurrency = (v: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2 }).format(v || 0);
  const fmtDate = (d: string | null | undefined) => {
    if (!d) return '';
    return new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' });
  };
  const fmtDateTime = (d: string | null | undefined) => {
    if (!d) return '';
    const dt = new Date(d);
    return dt.toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' }) + ' ' +
      dt.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true });
  };

  useEffect(() => { if ((user || employee) && activeCompany && id) fetchInvoice(); }, [user, employee, activeCompany, id]);

  const fetchInvoice = async () => {
    try { await dispatch(fetchInvoiceById(id as string)).unwrap(); }
    catch (err: any) { toast({ title: 'Failed to Load Invoice', description: err || 'Something went wrong', variant: 'destructive' }); }
  };

  const handleDownload = async () => {
    try { await dispatch(downloadInvoice(id as string)).unwrap(); }
    catch (err: any) { toast({ title: 'Error', description: 'Failed to download', variant: 'destructive' }); }
  };

  const handleSend = async () => {
    // This will now be handled by the ShareInvoiceModal
    setShareDialogOpen(true);
  };

  const handleRecordPayment = async () => {
    if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
      toast({ title: 'Error', description: 'Please enter a valid amount', variant: 'destructive' });
      return;
    }

    setRecordingPayment(true);
    try {
      await invoiceApi.recordPayment(id as string, {
        amount: parseFloat(paymentAmount),
        paymentDate,
        paymentMethod,
        reference: paymentReference,
        notes: paymentNotes
      });
      toast({ title: 'Success', description: 'Payment recorded successfully' });
      setPaymentDialogOpen(false);
      fetchInvoice();
    } catch (err: any) {
      toast({ title: 'Error', description: err.response?.data?.message || 'Failed to record payment', variant: 'destructive' });
    } finally {
      setRecordingPayment(false);
    }
  };

  if (loading) return (
    <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <div className="text-center"><Loader2 className="animate-spin h-10 w-10 text-blue-600 mx-auto" /><p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading invoice...</p></div>
    </div>
  );

  if (!invoice) return (
    <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <div className="text-center"><FileText className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Invoice not found</p></div>
    </div>
  );

  const statusColors: Record<string, string> = { PAID: 'bg-emerald-500/20 text-emerald-500 border-emerald-500/30', UNPAID: 'bg-amber-500/20 text-amber-500 border-amber-500/30', OVERDUE: 'bg-red-500/20 text-red-500 border-red-500/30', DRAFT: 'bg-gray-500/20 text-gray-400 border-gray-500/30' };
  const company = activeCompany as any;
  const customer = invoice.customer || {};

  return (
    <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="sm" onClick={() => router.push('/invoices')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}><ArrowLeft className="w-4 h-4 mr-2" />Back</Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Invoice {invoice.invoiceNumber}</h1>
            <Badge variant="outline" className={statusColors[invoice.status] || statusColors.DRAFT}>{invoice.status}</Badge>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle /><CompanySwitcher />

            {invoice && invoice.status?.toLowerCase() !== 'paid' && (
              <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
                <DialogTrigger asChild>
                  <Button className="bg-emerald-600 hover:bg-emerald-700 text-white">
                    <CreditCard className="w-4 h-4 mr-2" />
                    Record Payment
                  </Button>
                </DialogTrigger>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136] text-white' : ''}>
                  <DialogHeader>
                    <DialogTitle>Record Payment</DialogTitle>
                    <DialogDescription>Record a manual payment received for this invoice.</DialogDescription>
                  </DialogHeader>
                  <div className="grid gap-4 py-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div className="space-y-2">
                        <Label>Amount</Label>
                        <div className="relative">
                          <span className="absolute left-3 top-2.5 text-gray-500">₹</span>
                          <Input type="number" step="any" value={paymentAmount} onChange={(e) => setPaymentAmount(e.target.value)} className={`pl-8 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} placeholder={((invoice?.totalAmount || 0) - (invoice?.paidAmount || 0)).toString()} />
                        </div>
                      </div>
                      <div className="space-y-2">
                        <Label>Date</Label>
                        <Input type="date" value={paymentDate} onChange={(e) => setPaymentDate(e.target.value)} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                      </div>
                    </div>
                    <div className="space-y-2">
                      <Label>Mode</Label>
                      <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                        <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="BankTransfer" disabled>Bank Transfer</SelectItem>
                          <SelectItem value="Cash">Cash</SelectItem>
                          <SelectItem value="Cheque" disabled>Cheque</SelectItem>
                          <SelectItem value="UPI" disabled>UPI</SelectItem>
                          <SelectItem value="Card" disabled>Card</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label>Reference#</Label>
                      <Input value={paymentReference} onChange={(e) => setPaymentReference(e.target.value)} placeholder="e.g. Transaction ID, UTR" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                    </div>
                    <div className="space-y-2">
                      <Label>Notes</Label>
                      <Textarea value={paymentNotes} onChange={(e) => setPaymentNotes(e.target.value)} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                    </div>
                  </div>
                  <DialogFooter>
                    <Button variant="outline" onClick={() => setPaymentDialogOpen(false)}>Cancel</Button>
                    <Button onClick={handleRecordPayment} disabled={recordingPayment} className="bg-emerald-600 hover:bg-emerald-700">
                      {recordingPayment ? 'Recording...' : 'Save Payment'}
                    </Button>
                  </DialogFooter>
                </DialogContent>
              </Dialog>
            )}
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          <div className="max-w-5xl mx-auto space-y-5">
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>

                {/* ═══════ INVOICE HEADER SECTION ═══════ */}
                <div className={`px-8 py-6 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                  <div className="flex justify-between items-start">
                    {/* Company Info */}
                    <div className="flex items-start gap-4">
                      <div className={`w-14 h-14 rounded-lg flex items-center justify-center overflow-hidden flex-shrink-0 ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                        {company?.logoUrl ? (
                          <img src={company.logoUrl} alt="Logo" className="w-full h-full object-contain" />
                        ) : (
                          <Building2 className={`w-6 h-6 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                        )}
                      </div>
                      <div>
                        <h3 className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{company?.name || 'Company'}</h3>
                        <div className={`text-xs mt-1 space-y-0.5 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                          <p>{[company?.addressLine1, company?.city, company?.state].filter(Boolean).join(', ')}</p>
                          {company?.gstin && <p>GSTIN: {company.gstin}</p>}
                          {company?.phone && <p>Ph: {company.phone}</p>}
                        </div>
                      </div>
                    </div>
                    {/* Invoice Number Badge */}
                    <div className="text-right">
                      <div className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{invoice.invoiceNumber}</div>
                      <Badge variant="outline" className={`mt-1 ${statusColors[invoice.status] || statusColors.DRAFT}`}>{invoice.status}</Badge>
                    </div>
                  </div>
                </div>

                {/* ═══════ INVOICE DETAILS + TRANSPORT DETAILS ═══════ */}
                <div className={`px-8 py-5 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12">
                    {/* Left Column - Invoice Details */}
                    <div>
                      <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Invoice Details</h4>
                      <KVRow label="Invoice No." value={invoice.invoiceNumber} isDark={isDark} />
                      <KVRow label="Date" value={fmtDateTime(invoice.issueDate)} isDark={isDark} />
                      <KVRow label="Due Date" value={fmtDate(invoice.dueDate)} isDark={isDark} />
                      <KVRow label="Place of Supply" value={invoice.placeOfSupply || company?.placeOfSupply || company?.state} isDark={isDark} />
                      <KVRow label="Currency" value={invoice.currency || 'INR'} isDark={isDark} />
                      {invoice.referenceNumber && <KVRow label="Reference No." value={invoice.referenceNumber} isDark={isDark} />}
                      <KVRow label="Reverse Charge" value={invoice.reverseCharge ? 'Yes' : 'No'} isDark={isDark} />
                      <KVRow label="Sales Person" value={invoice.salesPersonName} isDark={isDark} />
                    </div>
                    {/* Right Column - Transport Details */}
                    <div>
                      <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Transport Details</h4>
                      <KVRow label="Vehicle No." value={invoice.vehicleNumber} isDark={isDark} />
                      <KVRow label="Driver" value={invoice.driverName} isDark={isDark} />
                      <KVRow label="License No." value={invoice.driverLicense} isDark={isDark} />
                      <KVRow label="Mobile" value={invoice.driverMobile} isDark={isDark} />
                      <KVRow label="Truck Owner" value={invoice.truckOwner} isDark={isDark} />
                      <KVRow label="Engine No." value={invoice.engineNumber} isDark={isDark} />
                      <KVRow label="Chassis No." value={invoice.chassisNumber} isDark={isDark} />
                      <KVRow label="Transporter" value={invoice.transporterName} isDark={isDark} />
                      <KVRow label="Transporter Ph." value={invoice.transporterPhone} isDark={isDark} />
                      <KVRow label="Bilty Number" value={invoice.biltyNumber} isDark={isDark} />
                      <KVRow label="Sale Order No." value={invoice.saleOrderNumber} isDark={isDark} />
                    </div>
                  </div>
                </div>

                {/* ═══════ BILLED TO / SHIPPED TO ═══════ */}
                <div className={`px-8 py-5 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12">
                    {/* Billed To */}
                    <div>
                      <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Billed To</h4>
                      <div className={`font-semibold text-[14px] ${isDark ? 'text-white' : 'text-gray-900'}`}>{customer?.name || '—'}</div>
                      <div className={`text-[13px] mt-1 space-y-0.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                        {customer?.addressLine1 && <p>{customer.addressLine1}</p>}
                        {(customer?.city || customer?.state) && <p>{[customer.city, customer.state].filter(Boolean).join(', ')}</p>}
                        {customer?.phone && <p>Phone: {customer.phone}</p>}
                        {customer?.email && <p>Email: {customer.email}</p>}
                        {customer?.gstin && <p>GSTIN: {customer.gstin}</p>}
                      </div>
                    </div>
                    {/* Shipped To */}
                    <div>
                      <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Shipped To</h4>
                      {(invoice.shippingName || invoice.shippingAddress) ? (
                        <>
                          <div className={`font-semibold text-[14px] ${isDark ? 'text-white' : 'text-gray-900'}`}>{invoice.shippingName || customer?.name || '—'}</div>
                          <div className={`text-[13px] mt-1 space-y-0.5 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                            {invoice.shippingAddress && <p>{invoice.shippingAddress}</p>}
                            {(invoice.shippingCity || invoice.shippingState) && <p>{[invoice.shippingCity, invoice.shippingState, invoice.shippingPincode].filter(Boolean).join(', ')}</p>}
                            {invoice.shippingPhone && <p>Phone: {invoice.shippingPhone}</p>}
                            {invoice.shippingGstin && <p>GSTIN: {invoice.shippingGstin}</p>}
                          </div>
                        </>
                      ) : (
                        <>
                          <div className={`font-semibold text-[14px] ${isDark ? 'text-white' : 'text-gray-900'}`}>{customer?.name || '—'}</div>
                          <div className={`text-[13px] mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>(Same as billing address)</div>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                {/* Customer Remarks (Self-Service Meta) */}
                {(invoice.metadata?.dispute || invoice.metadata?.paymentPromise || invoice.metadata?.snoozeUntil) && (
                  <div className={`px-8 py-5 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                    <div className="flex items-center gap-2 mb-3">
                      <MessageSquare className={`w-4 h-4 ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
                      <span className={`text-xs uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Customer Remarks</span>
                    </div>

                    <div className="space-y-3">
                      {invoice.metadata?.dispute && (
                        <Alert variant="destructive" className={isDark ? 'bg-red-900/10 border-red-900/20' : 'bg-red-50 border-red-200'}>
                          <AlertTriangle className="h-4 w-4" />
                          <AlertTitle>Dispute Raised: {invoice.metadata.dispute.reason}</AlertTitle>
                          <AlertDescription>
                            {invoice.metadata.dispute.details || "No additional details provided."}
                            <div className="mt-1 text-xs opacity-80">
                              Raised on {new Date(invoice.metadata.dispute.raisedAt).toLocaleDateString()} • Status: {invoice.metadata.dispute.status}
                            </div>
                          </AlertDescription>
                        </Alert>
                      )}
                      {invoice.metadata?.paymentPromise && (
                        <Alert className={isDark ? 'bg-blue-900/10 border-blue-900/20 text-blue-400' : 'bg-blue-50 border-blue-200 text-blue-800'}>
                          <CreditCard className="h-4 w-4" />
                          <AlertTitle>Payment Promised</AlertTitle>
                          <AlertDescription>
                            Customer promised to pay by <strong>{new Date(invoice.metadata.paymentPromise.promiseDate).toLocaleDateString()}</strong>.
                            {invoice.metadata.paymentPromise.notes && <div className="mt-1 italic">"{invoice.metadata.paymentPromise.notes}"</div>}
                          </AlertDescription>
                        </Alert>
                      )}
                      {invoice.metadata?.snoozeUntil && (
                        <Alert className={isDark ? 'bg-purple-900/10 border-purple-900/20 text-purple-400' : 'bg-purple-50 border-purple-200 text-purple-800'}>
                          <Clock className="h-4 w-4" />
                          <AlertTitle>Reminders Snoozed</AlertTitle>
                          <AlertDescription>
                            Reminders are snoozed until <strong>{new Date(invoice.metadata.snoozeUntil).toLocaleDateString()}</strong>.
                          </AlertDescription>
                        </Alert>
                      )}
                    </div>
                  </div>
                )}

                {/* ═══════ ITEMS TABLE ═══════ */}
                <div className={`px-8 py-5 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                  <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Items</h4>
                  <div className={`rounded-lg border overflow-hidden ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                    <Table>
                      <TableHeader>
                        <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                          <TableHead className={`w-[40px] text-center ${isDark ? 'text-gray-400' : ''}`}>#</TableHead>
                          <TableHead className={isDark ? 'text-gray-400' : ''}>Item</TableHead>
                          <TableHead className={`text-center w-[70px] ${isDark ? 'text-gray-400' : ''}`}>HSN</TableHead>
                          <TableHead className={`text-center w-[60px] ${isDark ? 'text-gray-400' : ''}`}>Qty</TableHead>
                          <TableHead className={`text-center w-[50px] ${isDark ? 'text-gray-400' : ''}`}>Unit</TableHead>
                          <TableHead className={`text-right w-[90px] ${isDark ? 'text-gray-400' : ''}`}>Rate</TableHead>
                          {invoice.items?.some((it: any) => Number(it.discount || 0) > 0) && (
                            <TableHead className={`text-right w-[80px] ${isDark ? 'text-gray-400' : ''}`}>Discount</TableHead>
                          )}
                          <TableHead className={`text-center w-[60px] ${isDark ? 'text-gray-400' : ''}`}>GST</TableHead>
                          <TableHead className={`text-right w-[100px] ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {invoice.items?.map((item: any, i: number) => {
                          const lineTotal = (item.rate || 0) * (item.quantity || 0);
                          const disc = Number(item.discount || 0);
                          const amount = lineTotal - disc;
                          const hasDiscount = invoice.items?.some((x: any) => Number(x.discount || 0) > 0);
                          return (
                            <TableRow key={i} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                              <TableCell className={`text-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{i + 1}</TableCell>
                              <TableCell>
                                <div className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{item.title}</div>
                                {item.description && item.description !== item.title && <div className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{item.description}</div>}
                              </TableCell>
                              <TableCell className={`text-center ${isDark ? 'text-gray-300' : ''}`}>{item.hsnCode || '—'}</TableCell>
                              <TableCell className={`text-center ${isDark ? 'text-gray-300' : ''}`}>{item.quantity}</TableCell>
                              <TableCell className={`text-center ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{item.unit || 'Nos'}</TableCell>
                              <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{formatCurrency(item.rate)}</TableCell>
                              {hasDiscount && <TableCell className={`text-right text-red-500`}>{disc > 0 ? formatCurrency(disc) : '—'}</TableCell>}
                              <TableCell className={`text-center ${isDark ? 'text-gray-300' : ''}`}>{item.gstRate}%</TableCell>
                              <TableCell className={`text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(amount)}</TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>
                  </div>
                </div>

                {/* ═══════ TOTALS + PAYMENT STATUS ═══════ */}
                <div className={`px-8 py-5 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    {/* Payment Status */}
                    <div>
                      <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Payment Status</h4>
                      <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#1a1d21]/50 border-[#2d3136]' : 'bg-gray-50 border-gray-100'}`}>
                        <div className="space-y-2">
                          <div className="flex justify-between text-sm">
                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Amount Paid</span>
                            <span className="font-semibold text-emerald-600">{formatCurrency(invoice.paidAmount || 0)}</span>
                          </div>
                          <div className="flex justify-between text-base">
                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Balance Due</span>
                            <span className={`font-bold ${((invoice.totalAmount || 0) - (invoice.paidAmount || 0)) > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                              {formatCurrency((invoice.totalAmount || 0) - (invoice.paidAmount || 0))}
                            </span>
                          </div>
                          <div className="w-full bg-gray-200 rounded-full h-1.5 mt-3 dark:bg-gray-700">
                            <div className="bg-emerald-500 h-1.5 rounded-full transition-all duration-500"
                              style={{ width: `${Math.min(100, ((invoice.paidAmount || 0) / (invoice.totalAmount || 1)) * 100)}%` }}></div>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Totals Breakdown */}
                    <div>
                      <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Summary</h4>
                      <div className="space-y-2">
                        <div className="flex justify-between text-[13px]">
                          <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Subtotal</span>
                          <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(invoice.subTotal || 0)}</span>
                        </div>
                        {(invoice.cgst > 0 || invoice.sgst > 0) && (
                          <>
                            <div className="flex justify-between text-[13px]">
                              <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>CGST</span>
                              <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(invoice.cgst || 0)}</span>
                            </div>
                            <div className="flex justify-between text-[13px]">
                              <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>SGST</span>
                              <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(invoice.sgst || 0)}</span>
                            </div>
                          </>
                        )}
                        {(invoice.igst > 0) && (
                          <div className="flex justify-between text-[13px]">
                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>IGST</span>
                            <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(invoice.igst || 0)}</span>
                          </div>
                        )}
                        <div className="flex justify-between text-[13px]">
                          <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Total GST</span>
                          <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(invoice.totalGST || 0)}</span>
                        </div>
                        {(invoice.tcsAmount || 0) > 0 && (
                          <div className="flex justify-between text-[13px]">
                            <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>TCS ({invoice.tcsRate}%)</span>
                            <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(invoice.tcsAmount || 0)}</span>
                          </div>
                        )}
                        <div className={`border-t pt-2 mt-2 flex justify-between text-lg font-bold ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                          <span className={isDark ? 'text-white' : 'text-gray-900'}>Grand Total</span>
                          <span className="text-blue-600">{formatCurrency(invoice.totalAmount || 0)}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ═══════ NOTES ═══════ */}
                {invoice.notes && (
                  <div className={`px-8 py-5 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                    <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Notes / Terms</h4>
                    <p className={`text-[13px] whitespace-pre-wrap ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{invoice.notes}</p>
                  </div>
                )}

                {/* ═══════ BANK DETAILS ═══════ */}
                {(company?.bankName || company?.accountNumber) && (
                  <div className={`px-8 py-5 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                    <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Bank Details</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12">
                      <div>
                        <KVRow label="Bank Name" value={company?.bankName} isDark={isDark} />
                        <KVRow label="Account No." value={company?.accountNumber} isDark={isDark} />
                        <KVRow label="IFSC Code" value={company?.ifscCode} isDark={isDark} />
                      </div>
                      <div>
                        <KVRow label="Account Holder" value={company?.accountHolder} isDark={isDark} />
                        {company?.upiId && <KVRow label="UPI ID" value={company?.upiId} isDark={isDark} />}
                      </div>
                    </div>
                  </div>
                )}

                {/* ═══════ PAYMENT HISTORY ═══════ */}
                {invoice.payments && invoice.payments.length > 0 && (
                  <div className={`px-8 py-5`}>
                    <h4 className={`text-[11px] font-semibold uppercase tracking-wider mb-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Payment History</h4>
                    <div className={`rounded-lg border overflow-hidden ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                      <Table>
                        <TableHeader>
                          <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : 'bg-gray-50/50 hover:bg-transparent'}>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Mode</TableHead>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Reference</TableHead>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Receipt</TableHead>
                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {invoice.payments.map((p: any, i: number) => (
                            <TableRow key={i} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                              <TableCell className={isDark ? 'text-gray-400' : 'text-gray-600'}>{new Date(p.paymentDate || p.createdAt).toLocaleDateString()}</TableCell>
                              <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{p.paymentMethod || 'Manual'}</TableCell>
                              <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{p.reference || '-'}</TableCell>
                              <TableCell>
                                {p.receiptUrl ? (
                                  <a href={p.receiptUrl} target="_blank" rel="noopener noreferrer"
                                    className={cn("p-1.5 rounded-md transition-colors inline-block", isDark ? "hover:bg-gray-700 text-blue-400" : "hover:bg-gray-100 text-blue-600")}
                                    title="Download Receipt">
                                    <FileDown className="w-4 h-4" />
                                  </a>
                                ) : (
                                  <span className="text-gray-400 italic text-[10px]">No receipt</span>
                                )}
                              </TableCell>
                              <TableCell className={`text-right font-medium text-emerald-600`}>{formatCurrency(p.amount)}</TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )}

              </div>
            </motion.div>

            {/* ═══════ ACTION BUTTONS ═══════ */}
            <div className="flex justify-end gap-3 pb-4">
              {invoice.status?.toLowerCase() !== 'paid' && (
                <Button variant="outline" onClick={() => router.push(`/invoices/edit/${invoice.id}`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                  <Edit className="w-4 h-4 mr-2" />Edit
                </Button>
              )}
              <Button variant="outline" onClick={() => router.push(`/invoices/${invoice.id}/print?template=classic`)} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                <Printer className="w-4 h-4 mr-2" />Classic Print
              </Button>
              <Button variant="outline" onClick={() => router.push(`/invoices/${invoice.id}/print?template=modern`)} className={`${isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''} border-indigo-200 text-indigo-600 hover:bg-indigo-50`}>
                <Printer className="w-4 h-4 mr-2" />Modern Print
              </Button>
              <Button variant="outline" onClick={handleDownload} className={isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}>
                <Download className="w-4 h-4 mr-2" />Download PDF
              </Button>
              {invoice.status?.toLowerCase() !== 'paid' && (
                <ShareInvoiceModal
                  invoice={invoice}
                  open={shareDialogOpen}
                  onOpenChange={setShareDialogOpen}
                  onClose={() => {
                    setShareDialogOpen(false);
                    fetchInvoice();
                  }}
                  isDark={isDark}
                />
              )}
            </div>
          </div>
        </main>
      </div>
      <ChatWidget />
    </div>
  );
}
