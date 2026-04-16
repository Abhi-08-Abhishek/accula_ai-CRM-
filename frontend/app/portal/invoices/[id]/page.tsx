'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useToast } from '@/components/ui/use-toast';
import {
    ArrowLeft, Printer, CreditCard, Clock, CheckCircle, Download,
    Building2, Loader2, Calendar, Receipt, Banknote, Copy, QrCode, FileDown
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { CustomerSelfServicePanel } from '@/components/reminder';

interface InvoiceItem {
    id: string;
    description: string;
    quantity: number;
    rate: number;
    taxRate?: number;
    amount: number;
    item?: { id: string; title: string };
    title?: string;
}

interface Payment {
    id: string;
    paymentDate: string;
    amount: number;
    paymentMethod: string;
    referenceNumber?: string;
    status: string;
    receiptUrl?: string;
}

interface Invoice {
    id: string;
    invoiceNumber: string;
    issueDate: string;
    dueDate?: string;
    status: string;
    subtotal: number;
    taxAmount: number;
    totalAmount: number;
    paidAmount: number;
    balanceAmount: number;
    notes?: string;
    terms?: string;
    items: InvoiceItem[];
    payments: Payment[];
    company: {
        name: string;
        email?: string;
        phone?: string;
        gstin?: string;
        addressLine1?: string;
        city?: string;
        state?: string;
        zipcode?: string;
        logoUrl?: string;
        bankName?: string;
        accountNumber?: string;
        ifscCode?: string;
        upiId?: string;
        bankAccountNumber?: string;
        bankIfscCode?: string;
    };
    pdfUrl?: string;
    allowOnlinePayments?: boolean;
}

const getStatusBadge = (status: string, isDark: boolean) => {
    switch (status) {
        case 'Paid':
            return { color: isDark ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30' : 'bg-emerald-100 text-emerald-700 border-emerald-200' };
        case 'Unpaid':
            return { color: isDark ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-red-100 text-red-700 border-red-200' };
        case 'PartiallyPaid':
            return { color: isDark ? 'bg-amber-500/20 text-amber-400 border-amber-500/30' : 'bg-amber-100 text-amber-700 border-amber-200' };
        case 'Overdue':
            return { color: isDark ? 'bg-red-500/20 text-red-400 border-red-500/30' : 'bg-red-100 text-red-700 border-red-200' };
        default:
            return { color: isDark ? 'bg-gray-500/20 text-gray-400 border-gray-500/30' : 'bg-gray-100 text-gray-700 border-gray-200' };
    }
};

export default function PortalInvoiceDetailPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [invoice, setInvoice] = useState<Invoice | null>(null);

    // Payment submission state
    const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [paymentForm, setPaymentForm] = useState({
        method: 'UPI',
        amount: '',
        transactionId: '',
        notes: ''
    });

    const invoiceId = params?.id as string;

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated && invoiceId) fetchInvoice();
    }, [isAuthenticated, invoiceId]);

    const fetchInvoice = async () => {
        try {
            const res = await portalDataApi.getInvoice(invoiceId);
            setInvoice(res.data.invoice);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else if (err.response?.status === 404) {
                toast({ title: 'Error', description: 'Invoice not found', variant: 'destructive' });
                router.push('/portal/invoices');
            } else {
                toast({ title: 'Error', description: 'Failed to load invoice', variant: 'destructive' });
            }
        } finally {
            setLoading(false);
        }
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(amount);

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const handlePrint = () => window.print();

    const handlePaymentSubmit = async () => {
        if (!invoice) return;
        if (!paymentForm.amount || parseFloat(paymentForm.amount) <= 0) {
            toast({ title: 'Error', description: 'Please enter a valid amount', variant: 'destructive' });
            return;
        }
        setSubmitting(true);
        try {
            await portalDataApi.submitPayment({
                invoiceId: invoice.id,
                amount: parseFloat(paymentForm.amount),
                method: paymentForm.method as 'Cash' | 'BankTransfer' | 'UPI',
                transactionId: paymentForm.transactionId || undefined,
                notes: paymentForm.notes || undefined
            });
            toast({
                title: '✅ Payment Submitted',
                description: 'Your payment has been submitted for verification. You will be notified once confirmed.'
            });
            setPaymentDialogOpen(false);
            setPaymentForm({ method: 'UPI', amount: '', transactionId: '', notes: '' });
            fetchInvoice(); // Refresh invoice data
        } catch (error: any) {
            toast({ title: 'Error', description: error.response?.data?.message || 'Failed to submit payment', variant: 'destructive' });
        } finally {
            setSubmitting(false);
        }
    };

    // Open payment dialog with pre-filled amount
    const openPaymentDialog = () => {
        if (invoice) {
            setPaymentForm({
                ...paymentForm,
                amount: invoice.balanceAmount?.toString() || ''
            });
        }
        setPaymentDialogOpen(true);
    };

    const isOverdue = invoice?.dueDate && new Date(invoice.dueDate) < new Date() && invoice.status !== 'Paid';
    const hasPendingPayment = invoice?.payments?.some(p => p.status === 'Pending');

    const getPaymentStatusBadge = (status: string) => {
        switch (status) {
            case 'Success':
                return { label: 'Confirmed', color: isDark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-100 text-emerald-700' };
            case 'Failed':
                return { label: 'Rejected', color: isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700' };
            case 'Pending':
                return { label: 'Pending', color: isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700' };
            default:
                return { label: status, color: isDark ? 'bg-gray-500/20 text-gray-400' : 'bg-gray-100 text-gray-700' };
        }
    };

    if (authLoading || loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }
    if (!isAuthenticated || !invoice) return null;

    return (
        <div className={`flex h-screen print:h-auto ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden print:overflow-visible print:h-auto">
                <header className={`h-14 px-6 flex items-center justify-between border-b print:hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-3">
                        <Link href="/portal/invoices">
                            <Button variant="ghost" size="sm" className={isDark ? 'text-gray-400 hover:text-white' : ''}>
                                <ArrowLeft className="w-4 h-4 mr-1" />
                                Back
                            </Button>
                        </Link>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Invoice {invoice.invoiceNumber}
                        </h1>
                        <Badge variant="outline" className={getStatusBadge(isOverdue ? 'Overdue' : invoice.status, isDark).color}>
                            {isOverdue ? 'Overdue' : invoice.status}
                        </Badge>
                    </div>
                    <div className="flex items-center gap-2">
                        {invoice.pdfUrl && (
                            <a href={invoice.pdfUrl} target="_blank" rel="noopener noreferrer">
                                <Button variant="outline" size="sm" className={isDark ? 'border-[#3d4148]' : ''}>
                                    <Download className="w-4 h-4 mr-1" />
                                    Download
                                </Button>
                            </a>
                        )}
                        <Button variant="outline" size="sm" onClick={handlePrint} className={isDark ? 'border-[#3d4148]' : ''}>
                            <Printer className="w-4 h-4 mr-1" />
                            Print
                        </Button>
                        {/* {invoice.status !== 'Paid' && (
                            <Link href={`/portal/pay/${invoice.id}`}>
                                <Button size="sm" className="bg-blue-600 hover:bg-blue-700">
                                    <CreditCard className="w-4 h-4 mr-1" />
                                    Pay Now
                                </Button>
                            </Link>
                        )} */}
                        <ThemeToggle />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6 print:p-0">
                    <div className="max-w-4xl mx-auto space-y-4">
                        {/* Invoice Header */}
                        <div className={cn("p-6 rounded-xl border print:border-none print:shadow-none", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                            <div className="flex justify-between items-start mb-6">
                                <div>
                                    {invoice.company.logoUrl ? (
                                        <img src={invoice.company.logoUrl} alt={invoice.company.name} className="h-12 mb-2" />
                                    ) : (
                                        <div className={cn("p-3 rounded-lg inline-flex mb-2", isDark ? 'bg-blue-500/20' : 'bg-blue-100')}>
                                            <Building2 className={`w-6 h-6 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                        </div>
                                    )}
                                    <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{invoice.company.name}</h2>
                                    {invoice.company.addressLine1 && (
                                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                            {invoice.company.addressLine1}, {invoice.company.city}, {invoice.company.state} {invoice.company.zipcode}
                                        </p>
                                    )}
                                    {invoice.company.gstin && (
                                        <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>GSTIN: {invoice.company.gstin}</p>
                                    )}
                                </div>
                                <div className="text-right">
                                    <h3 className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>INVOICE</h3>
                                    <p className={`text-lg font-mono ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>{invoice.invoiceNumber}</p>
                                    <div className="mt-2 space-y-1">
                                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                            <Calendar className="w-3 h-3 inline mr-1" />
                                            Issue: {formatDate(invoice.issueDate)}
                                        </p>
                                        {invoice.dueDate && (
                                            <p className={`text-sm ${isOverdue ? 'text-red-500' : (isDark ? 'text-gray-400' : 'text-gray-500')}`}>
                                                <Clock className="w-3 h-3 inline mr-1" />
                                                Due: {formatDate(invoice.dueDate)}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Line Items */}
                            <div className={cn("rounded-lg border overflow-hidden mb-4", isDark ? 'border-[#2d3136]' : 'border-gray-200')}>
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136] bg-[#2d3136]/50' : 'bg-gray-50'}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Item</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Qty</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Rate</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>GST</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Total</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {invoice.items.map((item, i) => (
                                            <TableRow key={item.id || i} className={isDark ? 'border-[#2d3136]' : ''}>
                                                <TableCell className={cn("font-medium", isDark ? 'text-gray-200' : 'text-gray-900')}>
                                                    {item.title || item.item?.title || item.description}
                                                </TableCell>
                                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{item.quantity}</TableCell>
                                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{formatCurrency(item.rate)}</TableCell>
                                                <TableCell className={`text-right ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{item.taxRate || 0}%</TableCell>
                                                <TableCell className={`text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(item.amount)}</TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            {/* Totals */}
                            <div className="flex justify-end">
                                <div className="w-64 space-y-2">
                                    <div className="flex justify-between">
                                        <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Subtotal</span>
                                        <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{formatCurrency(invoice.subtotal)}</span>
                                    </div>
                                    <div className="flex justify-between">
                                        <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>GST</span>
                                        <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>{formatCurrency(invoice.taxAmount)}</span>
                                    </div>
                                    <div className={cn("flex justify-between pt-2 border-t", isDark ? 'border-[#2d3136]' : 'border-gray-200')}>
                                        <span className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Total</span>
                                        <span className={`font-bold text-lg ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>{formatCurrency(invoice.totalAmount)}</span>
                                    </div>
                                    {invoice.paidAmount > 0 && (
                                        <div className="flex justify-between text-green-500">
                                            <span>Paid</span>
                                            <span>-{formatCurrency(invoice.paidAmount)}</span>
                                        </div>
                                    )}
                                    {invoice.balanceAmount > 0 && (
                                        <div className={cn("flex justify-between pt-2 border-t", isDark ? 'border-[#2d3136]' : 'border-gray-200')}>
                                            <span className={`font-semibold ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>Balance Due</span>
                                            <span className={`font-bold ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>{formatCurrency(invoice.balanceAmount)}</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Notes */}
                            {invoice.notes && (
                                <div className={cn("mt-6 p-4 rounded-lg", isDark ? 'bg-[#2d3136]' : 'bg-gray-50')}>
                                    <p className={`text-xs uppercase mb-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Notes</p>
                                    <p className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{invoice.notes}</p>
                                </div>
                            )}
                        </div>

                        {/* Payment Options - Show for unpaid invoices */}
                        {invoice.status !== 'Paid' && (
                            <div className={cn("p-5 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                <h3 className={`font-semibold mb-4 flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    <Banknote className="w-4 h-4 text-green-500" />
                                    Payment Options
                                </h3>
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                    {/* Bank Transfer Details */}
                                    {invoice.company.bankName && (
                                        <div className={cn("p-4 rounded-lg border", isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-blue-50 border-blue-200')}>
                                            <div className="flex items-center gap-2 mb-3">
                                                <Building2 className={`w-4 h-4 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                                <span className={`font-medium ${isDark ? 'text-blue-400' : 'text-blue-700'}`}>Bank Transfer</span>
                                            </div>
                                            <div className="space-y-2 text-sm">
                                                <div className="flex justify-between">
                                                    <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Bank Name</span>
                                                    <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{invoice.company.bankName}</span>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>A/C Number</span>
                                                    <div className="flex items-center gap-2">
                                                        <span className={`font-mono font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                            {invoice.company.accountNumber || invoice.company.bankAccountNumber}
                                                        </span>
                                                        <button
                                                            onClick={() => {
                                                                navigator.clipboard.writeText(invoice.company.accountNumber || invoice.company.bankAccountNumber || '');
                                                                toast({ title: 'Copied!', description: 'Account number copied' });
                                                            }}
                                                            className={`p-1 rounded hover:bg-opacity-20 ${isDark ? 'hover:bg-white' : 'hover:bg-gray-500'}`}
                                                        >
                                                            <Copy className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                                <div className="flex justify-between items-center">
                                                    <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>IFSC Code</span>
                                                    <div className="flex items-center gap-2">
                                                        <span className={`font-mono font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                            {invoice.company.ifscCode || invoice.company.bankIfscCode}
                                                        </span>
                                                        <button
                                                            onClick={() => {
                                                                navigator.clipboard.writeText(invoice.company.ifscCode || invoice.company.bankIfscCode || '');
                                                                toast({ title: 'Copied!', description: 'IFSC code copied' });
                                                            }}
                                                            className={`p-1 rounded hover:bg-opacity-20 ${isDark ? 'hover:bg-white' : 'hover:bg-gray-500'}`}
                                                        >
                                                            <Copy className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    )}

                                    {/* UPI Payment */}
                                    {invoice.company.upiId && (
                                        <div className={cn("p-4 rounded-lg border", isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-green-50 border-green-200')}>
                                            <div className="flex items-center gap-2 mb-3">
                                                <QrCode className={`w-4 h-4 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
                                                <span className={`font-medium ${isDark ? 'text-green-400' : 'text-green-700'}`}>UPI Payment</span>
                                            </div>
                                            <div className="space-y-3">
                                                <div className="flex justify-between items-center">
                                                    <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>UPI ID</span>
                                                    <div className="flex items-center gap-2">
                                                        <span className={`font-mono font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                            {invoice.company.upiId}
                                                        </span>
                                                        <button
                                                            onClick={() => {
                                                                navigator.clipboard.writeText(invoice.company.upiId || '');
                                                                toast({ title: 'Copied!', description: 'UPI ID copied' });
                                                            }}
                                                            className={`p-1 rounded hover:bg-opacity-20 ${isDark ? 'hover:bg-white' : 'hover:bg-gray-500'}`}
                                                        >
                                                            <Copy className="w-3 h-3" />
                                                        </button>
                                                    </div>
                                                </div>
                                                {/* UPI QR Code */}
                                                <div className="flex justify-center pt-2">
                                                    <img
                                                        src={`https://api.qrserver.com/v1/create-qr-code/?size=120x120&data=upi://pay?pa=${encodeURIComponent(invoice.company.upiId)}&pn=${encodeURIComponent(invoice.company.name)}&am=${invoice.balanceAmount}&cu=INR`}
                                                        alt="UPI QR Code"
                                                        className="rounded-lg"
                                                    />
                                                </div>
                                                <p className={`text-xs text-center ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                    Scan to pay ₹{invoice.balanceAmount?.toLocaleString('en-IN')}
                                                </p>
                                            </div>
                                        </div>
                                    )}
                                </div>
                                <p className={`text-xs mt-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                    💡 After payment, click the button below to notify the company.
                                </p>

                                {hasPendingPayment ? (
                                    <div className={cn("p-4 mt-4 rounded-lg border border-dashed text-center", isDark ? "bg-[#2d3136] border-amber-500/50" : "bg-amber-50 border-amber-200")}>
                                        <Clock className="w-5 h-5 text-amber-500 mx-auto mb-2 animate-pulse" />
                                        <p className={`font-medium ${isDark ? 'text-amber-400' : 'text-amber-700'}`}>⏳ Verification in Progress</p>
                                        <p className={`text-xs mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                            We've received your payment confirmation. It's currently being verified by our team.
                                        </p>
                                    </div>
                                ) : (
                                    <Button
                                        onClick={openPaymentDialog}
                                        className="w-full mt-4 bg-green-600 hover:bg-green-700"
                                    >
                                        ✅ I Made Payment
                                    </Button>
                                )}
                            </div>
                        )}

                        {/* Payment History */}
                        {invoice.payments && invoice.payments.length > 0 && (
                            <div className={cn("p-5 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}>
                                <h3 className={`font-semibold mb-4 flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                    <Receipt className="w-4 h-4" />
                                    Payment History
                                </h3>
                                <div className="space-y-3">
                                    {invoice.payments.map((payment) => {
                                        const statusBadge = getPaymentStatusBadge(payment.status);
                                        return (
                                            <div key={payment.id} className={cn("p-4 rounded-lg flex items-center justify-between", isDark ? 'bg-[#2d3136]' : 'bg-gray-50')}>
                                                <div className="flex items-center gap-3">
                                                    <div className={cn("p-2 rounded-lg", statusBadge.color)}>
                                                        {payment.status === 'Success' ? (
                                                            <CheckCircle className="w-4 h-4" />
                                                        ) : payment.status === 'Failed' ? (
                                                            <Clock className="w-4 h-4" />
                                                        ) : (
                                                            <Clock className="w-4 h-4 animate-pulse" />
                                                        )}
                                                    </div>
                                                    <div>
                                                        <div className="flex items-center gap-2">
                                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(payment.amount)}</p>
                                                            <span className={cn("text-[10px] px-1.5 py-0.5 rounded-full font-semibold uppercase tracking-wider border", statusBadge.color, isDark ? "border-white/10" : "border-black/5")}>
                                                                {statusBadge.label}
                                                            </span>
                                                        </div>
                                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                            {formatDate(payment.paymentDate)} · {payment.paymentMethod}
                                                            {payment.referenceNumber && ` · Ref: ${payment.referenceNumber}`}
                                                        </p>
                                                    </div>
                                                </div>
                                                {payment.receiptUrl && (
                                                    <a
                                                        href={payment.receiptUrl}
                                                        target="_blank"
                                                        rel="noopener noreferrer"
                                                    >
                                                        <Button variant="ghost" size="sm" className={cn("gap-1.5 h-8", isDark ? "text-blue-400 hover:text-blue-300 hover:bg-blue-500/10" : "text-blue-600 hover:text-blue-700 hover:bg-blue-50")}>
                                                            <FileDown className="w-3.5 h-3.5" />
                                                            <span className="text-xs">Receipt</span>
                                                        </Button>
                                                    </a>
                                                )}
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}

                        {/* Self-Service Options for Unpaid Invoices */}
                        {invoice.status !== 'Paid' && (
                            <CustomerSelfServicePanel
                                invoiceId={invoice.id}
                                invoiceNumber={invoice.invoiceNumber}
                                amountDue={invoice.balanceAmount}
                                dueDate={invoice.dueDate || invoice.issueDate}
                                isPortal={true}
                            />
                        )}
                    </div>
                </main>
            </div>

            {/* Payment Submission Dialog */}
            <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
                <DialogContent className={cn("max-w-md p-0 overflow-hidden flex flex-col max-h-[90vh]", isDark ? 'bg-[#232629] border-[#2d3136] text-white' : '')}>
                    <DialogHeader className="p-6 pb-2 border-b border-transparent">
                        <DialogTitle className="flex items-center gap-2 text-lg">
                            <CheckCircle className="w-5 h-5 text-green-500" />
                            Confirm Payment Details
                        </DialogTitle>
                    </DialogHeader>

                    <div className="flex-1 overflow-y-auto p-6 pt-2 space-y-4">
                        {/* Quick Summary Card */}
                        {invoice && (
                            <div className={cn("p-4 rounded-lg border", isDark ? "bg-blue-500/10 border-blue-500/20" : "bg-blue-50 border-blue-100")}>
                                <div className="flex justify-between items-center mb-1">
                                    <span className={cn("text-xs font-medium uppercase tracking-wider", isDark ? "text-blue-400" : "text-blue-600")}>Invoice</span>
                                    <span className="font-mono font-bold">{invoice.invoiceNumber}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className={cn("text-xs font-medium uppercase tracking-wider", isDark ? "text-blue-400" : "text-blue-600")}>Total Due</span>
                                    <span className="font-bold">{formatCurrency(invoice.balanceAmount)}</span>
                                </div>
                            </div>
                        )}

                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                            Let the company know that you've made a payment. They will verify and confirm it.
                        </p>

                        {/* Payment Method */}
                        <div className="space-y-2">
                            <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Payment Method *</label>
                            <Select
                                value={paymentForm.method}
                                onValueChange={(v) => setPaymentForm({ ...paymentForm, method: v })}
                            >
                                <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                    <SelectValue placeholder="Select method" />
                                </SelectTrigger>
                                <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                    <SelectItem value="UPI" disabled>📱 UPI Payment</SelectItem>
                                    <SelectItem value="BankTransfer" disabled>🏦 Bank Transfer</SelectItem>
                                    <SelectItem value="Cash">💵 Cash Payment</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>

                        {/* Amount */}
                        <div className="space-y-2">
                            <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Amount (₹) *</label>
                            <Input
                                type="number"
                                step="any"
                                placeholder="Enter amount"
                                value={paymentForm.amount}
                                onChange={(e) => setPaymentForm({ ...paymentForm, amount: e.target.value })}
                                className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                            />
                            {invoice && (
                                <div className="flex justify-between items-center mt-1">
                                    <p className={cn("text-[10px]", isDark ? 'text-gray-500' : 'text-gray-400')}>
                                        Balance due: ₹{invoice.balanceAmount?.toLocaleString('en-IN')}
                                    </p>
                                    {paymentForm.amount && parseFloat(paymentForm.amount) > 0 && (
                                        <p className={cn("text-[10px] font-bold",
                                            parseFloat(paymentForm.amount) >= invoice.balanceAmount ? "text-green-500" : "text-amber-500"
                                        )}>
                                            Remaining: ₹{(Math.max(0, invoice.balanceAmount - parseFloat(paymentForm.amount))).toLocaleString('en-IN')}
                                        </p>
                                    )}
                                </div>
                            )}
                        </div>

                        {/* Transaction ID / UTR */}
                        <div className="space-y-2">
                            <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>
                                {paymentForm.method === 'UPI' ? 'UTR / Transaction ID' : paymentForm.method === 'BankTransfer' ? 'UTR Number' : 'Reference (optional)'}
                            </label>
                            <Input
                                placeholder={paymentForm.method === 'Cash' ? 'Optional reference' : 'Enter UTR/Transaction ID'}
                                value={paymentForm.transactionId}
                                onChange={(e) => setPaymentForm({ ...paymentForm, transactionId: e.target.value })}
                                className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                            />
                        </div>

                        {/* Notes */}
                        <div className="space-y-2">
                            <label className={`text-sm font-medium ${isDark ? 'text-gray-300' : ''}`}>Notes (optional)</label>
                            <Input
                                placeholder="Any additional info..."
                                value={paymentForm.notes}
                                onChange={(e) => setPaymentForm({ ...paymentForm, notes: e.target.value })}
                                className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                            />
                        </div>

                        <div className={cn("p-3 rounded border border-dashed flex items-start gap-2", isDark ? "bg-amber-500/5 border-amber-500/20" : "bg-amber-50 border-amber-200")}>
                            <Clock className="w-4 h-4 text-amber-500 mt-0.5" />
                            <p className={cn("text-[10px]", isDark ? "text-gray-400" : "text-gray-500")}>
                                <span className="font-semibold text-amber-600">Note:</span> Your payment will be verified by the accounts team manually. Status will update once confirmed.
                            </p>
                        </div>
                    </div>

                    <DialogFooter className="p-6 border-t border-transparent bg-inherit">
                        <div className="flex justify-end gap-2 w-full">
                            <Button variant="outline" onClick={() => setPaymentDialogOpen(false)} className={isDark ? 'border-[#3d4148]' : ''}>
                                Cancel
                            </Button>
                            <Button
                                onClick={handlePaymentSubmit}
                                disabled={submitting || !paymentForm.amount || parseFloat(paymentForm.amount) <= 0}
                                className="bg-green-600 hover:bg-green-700"
                            >
                                {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <CheckCircle className="w-4 h-4 mr-2" />}
                                Confirm & Submit
                            </Button>
                        </div>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
