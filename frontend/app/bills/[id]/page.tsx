'use client';

import { useEffect, useState } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { billApi } from '@/lib/api-client';
import {
    ArrowLeft, Calendar, FileText, CheckCircle2, AlertCircle, XCircle,
    Trash2, Edit, IndianRupee, Building2, Download, CreditCard, Clock, Zap
} from 'lucide-react';
import { motion } from 'framer-motion';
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

export default function BillDetailsPage() {
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const { user, employee, activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const id = params.id as string;

    const [loading, setLoading] = useState(true);
    const [bill, setBill] = useState<any>(null);
    const [recordingPayment, setRecordingPayment] = useState(false);

    // Payment Form State
    const [paymentAmount, setPaymentAmount] = useState('');
    const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
    const [paymentMethod, setPaymentMethod] = useState('Cash'); // Fixed: matched with valid option
    const [paymentReference, setPaymentReference] = useState('');
    const [paymentNotes, setPaymentNotes] = useState('');
    const [paymentDialogOpen, setPaymentDialogOpen] = useState(false);

    useEffect(() => {
        if (id && activeCompany) fetchBill();
    }, [id, activeCompany]);

    const fetchBill = async () => {
        setLoading(true);
        try {
            const res = await billApi.getById(id);
            setBill(res.data.bill);
            // Pre-fill payment amount with outstanding balance
            if (res.data.bill) {
                setPaymentAmount(res.data.bill.balanceAmount.toString());
            }
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load bill', variant: 'destructive' });
            router.push('/bills');
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm('Are you sure you want to delete this bill?')) return;
        try {
            await billApi.delete(id);
            toast({ title: 'Success', description: 'Bill deleted successfully' });
            router.push('/bills');
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to delete bill', variant: 'destructive' });
        }
    };

    const handleRecordPayment = async () => {
        if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
            toast({ title: 'Error', description: 'Please enter a valid amount', variant: 'destructive' });
            return;
        }

        setRecordingPayment(true);
        try {
            await billApi.recordPayment(id, {
                amount: parseFloat(paymentAmount),
                paymentDate,
                paymentMethod,
                reference: paymentReference,
                notes: paymentNotes
            });
            toast({ title: 'Success', description: 'Payment recorded successfully' });
            setPaymentDialogOpen(false);
            fetchBill(); // Refresh data
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to record payment', variant: 'destructive' });
        } finally {
            setRecordingPayment(false);
        }
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });
    const formatCurrency = (amount: number) => `₹${(amount || 0).toLocaleString('en-IN')}`;

    const getStatusColor = (status: string) => {
        switch (status?.toLowerCase()) {
            case 'paid': return 'bg-green-500 hover:bg-green-600';
            case 'partial': return 'bg-yellow-500 hover:bg-yellow-600';
            case 'overdue': return 'bg-red-500 hover:bg-red-600';
            case 'awaitingapproval': return 'bg-amber-500 hover:bg-amber-600';
            case 'disputed': return 'bg-red-600 hover:bg-red-700';
            default: return 'bg-gray-500 hover:bg-gray-600';
        }
    };

    if (loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-purple-600 border-t-transparent"></div>
            </div>
        );
    }

    if (!bill) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.push('/bills')} className="-ml-2">
                            <ArrowLeft className="w-4 h-4 mr-2" />
                            Back
                        </Button>
                        <Separator orientation="vertical" className="h-6" />
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{bill.referenceNumber}</h1>
                        <Badge variant="secondary" className={`${getStatusColor(bill.status)} text-white border-0`}>{bill.status}</Badge>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle />
                        <CompanySwitcher />

                        {bill.status !== 'Paid' && (
                            <Dialog open={paymentDialogOpen} onOpenChange={setPaymentDialogOpen}>
                                <DialogTrigger asChild>
                                    <Button
                                        className="bg-emerald-600 hover:bg-emerald-700 text-white"
                                        disabled={bill.status === 'AwaitingApproval' || bill.status === 'Disputed'}
                                        title={bill.status === 'AwaitingApproval' ? 'Awaiting Vendor Approval' : bill.status === 'Disputed' ? 'Bill is Disputed' : ''}
                                    >
                                        <CreditCard className="w-4 h-4 mr-2" />
                                        {bill.status === 'AwaitingApproval' ? 'Awaiting Vendor' : bill.status === 'Disputed' ? 'Disputed' : 'Record Payment'}
                                    </Button>
                                </DialogTrigger>
                                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136] text-white' : ''}>
                                    <DialogHeader>
                                        <DialogTitle>Record Payment</DialogTitle>
                                        <DialogDescription>Record a payment made for this bill.</DialogDescription>
                                    </DialogHeader>
                                    <div className="grid gap-4 py-4">
                                        <div className="grid grid-cols-2 gap-4">
                                            <div className="space-y-2">
                                                <Label>Amount</Label>
                                                <div className="relative">
                                                    <span className="absolute left-3 top-2.5 text-gray-500">₹</span>
                                                    <Input
                                                        type="number"
                                                        step="any"
                                                        min="0.01"
                                                        value={paymentAmount}
                                                        onChange={(e) => setPaymentAmount(e.target.value)}
                                                        className={`pl-8 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`}
                                                    />
                                                </div>
                                            </div>
                                            <div className="space-y-2">
                                                <Label>Date</Label>
                                                <Input
                                                    type="date"
                                                    value={paymentDate}
                                                    onChange={(e) => setPaymentDate(e.target.value)}
                                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                                />
                                            </div>
                                        </div>
                                        <div className="space-y-2">
                                            <Label className="flex items-center gap-2">
                                                <CreditCard className="w-4 h-4 text-emerald-500" />
                                                Payment Mode
                                            </Label>
                                            <Select value={paymentMethod} onValueChange={setPaymentMethod}>
                                                <SelectTrigger className={cn("transition-all h-11", isDark ? 'bg-[#2d3136] border-[#3d4148] hover:border-emerald-500/50' : 'hover:border-emerald-500/50')}>
                                                    <SelectValue placeholder="Select Payment Mode" />
                                                </SelectTrigger>
                                                <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                                    <div className="px-2 py-1.5 text-[10px] uppercase font-bold text-muted-foreground tracking-wider">Manual Payments</div>
                                                    <SelectItem value="Cash">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-lg bg-emerald-100 dark:bg-emerald-900/30 flex items-center justify-center">
                                                                <IndianRupee className="w-4 h-4 text-emerald-600" />
                                                            </div>
                                                            <span>Cash Payment</span>
                                                        </div>
                                                    </SelectItem>
                                                    <SelectItem value="BankTransfer" disabled>
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-lg bg-blue-100 dark:bg-blue-900/30 flex items-center justify-center text-gray-400">
                                                                <Building2 className="w-4 h-4" />
                                                            </div>
                                                            <span>Manual Bank Transfer (NEFT/IMPS)</span>
                                                        </div>
                                                    </SelectItem>
                                                    <SelectItem value="Cheque">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-lg bg-orange-100 dark:bg-orange-900/30 flex items-center justify-center">
                                                                <FileText className="w-4 h-4 text-orange-600" />
                                                            </div>
                                                            <span>Cheque</span>
                                                        </div>
                                                    </SelectItem>

                                                    <Separator className="my-2" />
                                                    <div className="px-2 py-1.5 text-[10px] uppercase font-bold text-muted-foreground tracking-wider text-blue-500">Online Gateway (Instant)</div>

                                                    <SelectItem value="BankTransfer_Gateway" disabled>
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-lg bg-blue-500/50 text-white flex items-center justify-center">
                                                                <CreditCard className="w-4 h-4" />
                                                            </div>
                                                            <span>Netbanking (Automatic Sync)</span>
                                                        </div>
                                                    </SelectItem>
                                                    <SelectItem value="UPI_Gateway" disabled>
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-lg bg-purple-500/50 text-white flex items-center justify-center">
                                                                <Zap className="w-4 h-4" />
                                                            </div>
                                                            <span>UPI / QR Code</span>
                                                        </div>
                                                    </SelectItem>
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Reference#</Label>
                                            <Input
                                                value={paymentReference}
                                                onChange={(e) => setPaymentReference(e.target.value)}
                                                placeholder={paymentMethod.includes('Gateway') ? "Auto-generated" : "e.g. UTR Number, Cheque No"}
                                                disabled={paymentMethod.includes('Gateway')}
                                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <Label>Notes</Label>
                                            <Textarea
                                                value={paymentNotes}
                                                onChange={(e) => setPaymentNotes(e.target.value)}
                                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                            />
                                        </div>
                                    </div>
                                    <DialogFooter>
                                        <Button variant="outline" onClick={() => setPaymentDialogOpen(false)}>Cancel</Button>
                                        <Button onClick={async () => {
                                            if (!paymentAmount || parseFloat(paymentAmount) <= 0) {
                                                toast({ title: 'Error', description: 'Please enter a valid amount', variant: 'destructive' });
                                                return;
                                            }

                                            setRecordingPayment(true);
                                            try {
                                                // Determine mode and clean method
                                                const isGateway = paymentMethod.includes('Gateway');
                                                const cleanMethod = paymentMethod.split('_')[0];

                                                const res = await billApi.recordPayment(id, {
                                                    amount: parseFloat(paymentAmount),
                                                    paymentDate,
                                                    paymentMethod: cleanMethod, // Send clean method
                                                    reference: paymentReference,
                                                    notes: paymentNotes,
                                                    mode: isGateway ? 'online' : 'manual' // Send mode
                                                });

                                                if (res.data.isGateway && res.data.paymentLink) {
                                                    // Handle Gateway Flow
                                                    window.open(res.data.paymentLink, '_blank');
                                                    toast({
                                                        title: 'Payment Initiated',
                                                        description: 'Payment link opened in new tab. Please complete the payment.',
                                                        className: "bg-blue-50 border-blue-200"
                                                    });
                                                } else {
                                                    toast({ title: 'Success', description: 'Payment recorded successfully' });
                                                }

                                                setPaymentDialogOpen(false);
                                                fetchBill(); // Refresh data
                                            } catch (err: any) {
                                                toast({ title: 'Error', description: err.response?.data?.message || 'Failed to record payment', variant: 'destructive' });
                                            } finally {
                                                setRecordingPayment(false);
                                            }
                                        }} disabled={recordingPayment} className="bg-emerald-600 hover:bg-emerald-700">
                                            {recordingPayment ? 'Processing...' : (paymentMethod.includes('Gateway') ? 'Proceed to Pay' : 'Save Payment')}
                                        </Button>
                                    </DialogFooter>
                                </DialogContent>
                            </Dialog>
                        )}

                        <Button variant="outline" size="icon" className="text-red-500 hover:text-red-600 hover:bg-red-50" onClick={handleDelete}>
                            <Trash2 className="w-4 h-4" />
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-6">
                        {/* Status Alerts */}
                        {/* Self-Pay Link removed as merged into Record Payment */}
                        {bill.status === 'Disputed' && (
                            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                                <div className={cn(
                                    "p-4 rounded-xl border flex items-start gap-4",
                                    isDark ? 'bg-red-500/10 border-red-500/20' : 'bg-red-50 border-red-100'
                                )}>
                                    <div className="p-2 rounded-lg bg-red-500/20">
                                        <XCircle className="w-5 h-5 text-red-500" />
                                    </div>
                                    <div className="flex-1">
                                        <h3 className={cn("font-bold text-red-600", isDark ? 'text-red-400' : '')}>Bill Disputed by Vendor</h3>
                                        <p className={cn("text-sm mt-1", isDark ? 'text-red-400/80' : 'text-red-600/80')}>
                                            Reason: <span className="font-semibold italic">"{bill.disputeReason || 'No reason provided'}"</span>
                                        </p>
                                        <p className="text-xs mt-2 opacity-70">Please resolve the dispute with the vendor before proceeding with payment.</p>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {bill.status === 'AwaitingApproval' && (
                            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}>
                                <div className={cn(
                                    "p-4 rounded-xl border flex items-start gap-4",
                                    isDark ? 'bg-amber-500/10 border-amber-500/20' : 'bg-amber-50 border-amber-100'
                                )}>
                                    <div className="p-2 rounded-lg bg-amber-500/20">
                                        <Clock className="w-5 h-5 text-amber-500" />
                                    </div>
                                    <div className="flex-1">
                                        <h3 className={cn("font-bold text-amber-600", isDark ? 'text-amber-400' : '')}>Awaiting Vendor Acknowledgement</h3>
                                        <p className={cn("text-sm mt-1", isDark ? 'text-amber-400/80' : 'text-amber-600/80')}>
                                            This bill was created by the company and is awaiting approval from the vendor portal.
                                        </p>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Top Info Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm font-medium text-muted-foreground">Vendor Details</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="flex items-center gap-3 mb-2">
                                        <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isDark ? 'bg-purple-900/30 text-purple-400' : 'bg-purple-100 text-purple-600'}`}>
                                            <Building2 className="w-5 h-5" />
                                        </div>
                                        <div>
                                            <div className="font-semibold text-lg">{bill.vendor?.name}</div>
                                            <div className="text-sm text-muted-foreground">{bill.vendor?.email}</div>
                                        </div>
                                    </div>
                                    {bill.vendor?.phone && <div className="text-sm text-muted-foreground mt-2">Ph: {bill.vendor.phone}</div>}
                                </CardContent>
                            </Card>

                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm font-medium text-muted-foreground">Payment Status</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="flex justify-between items-end mb-2">
                                        <div>
                                            <div className="text-3xl font-bold">{formatCurrency(bill.totalAmount)}</div>
                                            <div className="text-sm text-muted-foreground mt-1">Total Amount</div>
                                        </div>
                                        <div className="text-right">
                                            <div className={`text-xl font-semibold ${bill.balanceAmount > 0 ? 'text-red-500' : 'text-green-500'}`}>
                                                {formatCurrency(bill.balanceAmount)}
                                            </div>
                                            <div className="text-sm text-muted-foreground">Balance Due</div>
                                        </div>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-2 mt-2 dark:bg-gray-700">
                                        <div
                                            className="bg-emerald-500 h-2 rounded-full transition-all duration-500"
                                            style={{ width: `${Math.min(100, (bill.paidAmount / bill.totalAmount) * 100)}%` }}
                                        ></div>
                                    </div>
                                </CardContent>
                            </Card>

                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                <CardHeader className="pb-2">
                                    <CardTitle className="text-sm font-medium text-muted-foreground">Dates</CardTitle>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    <div className="flex justify-between items-center">
                                        <div className="flex items-center gap-2 text-sm">
                                            <Calendar className="w-4 h-4 text-muted-foreground" />
                                            <span>Bill Date</span>
                                        </div>
                                        <span className="font-medium">{formatDate(bill.date)}</span>
                                    </div>
                                    <div className="flex justify-between items-center">
                                        <div className="flex items-center gap-2 text-sm">
                                            <Clock className="w-4 h-4 text-muted-foreground" />
                                            <span>Due Date</span>
                                        </div>
                                        <span className={`font-medium ${new Date(bill.dueDate) < new Date() && bill.status !== 'Paid' ? 'text-red-500' : ''}`}>
                                            {bill.dueDate ? formatDate(bill.dueDate) : '-'}
                                        </span>
                                    </div>
                                </CardContent>
                            </Card>
                        </div>

                        {/* Items Table */}
                        <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                            <CardHeader>
                                <CardTitle>Bill Items</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-4">
                                    {/* Use description if no items, or list items if metadata has them */}
                                    {bill.metadata?.items && Array.isArray(bill.metadata.items) && bill.metadata.items.length > 0 ? (
                                        <div className="relative overflow-x-auto">
                                            <table className="w-full text-sm text-left">
                                                <thead className={`text-xs uppercase ${isDark ? 'bg-[#2d3136] text-gray-400' : 'bg-gray-50 text-gray-700'}`}>
                                                    <tr>
                                                        <th className="px-4 py-3 rounded-l-lg">Item</th>
                                                        <th className="px-4 py-3 text-right">Qty</th>
                                                        <th className="px-4 py-3 text-right">Rate</th>
                                                        <th className="px-4 py-3 text-right rounded-r-lg">Amount</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {bill.metadata.items.map((item: any, i: number) => (
                                                        <tr key={i} className={`border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                                            <td className="px-4 py-3 font-medium">{item.details || item.description || 'Item ' + (i + 1)}</td>
                                                            <td className="px-4 py-3 text-right">{item.quantity}</td>
                                                            <td className="px-4 py-3 text-right">{formatCurrency(item.rate)}</td>
                                                            <td className="px-4 py-3 text-right font-semibold">
                                                                {formatCurrency((item.quantity || 0) * (item.rate || 0))}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        </div>
                                    ) : (
                                        <div className={`p-4 rounded-lg flex gap-3 ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                                            <FileText className="w-5 h-5 text-muted-foreground mt-0.5" />
                                            <div>
                                                <p className="font-medium">Description</p>
                                                <p className="text-muted-foreground text-sm mt-1">{bill.description || 'No description provided'}</p>
                                            </div>
                                        </div>
                                    )}

                                    {/* Financial Summary */}
                                    <div className="flex justify-end pt-4">
                                        <div className="w-full max-w-xs space-y-2">
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">Subtotal</span>
                                                <span>{formatCurrency(bill.totalAmount - (bill.gstAmount || 0))}</span>
                                            </div>
                                            <div className="flex justify-between">
                                                <span className="text-muted-foreground">GST</span>
                                                <span>{formatCurrency(bill.gstAmount || 0)}</span>
                                            </div>
                                            <Separator />
                                            <div className="flex justify-between text-lg font-bold">
                                                <span>Total</span>
                                                <span>{formatCurrency(bill.totalAmount)}</span>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>

                        {/* Payment History */}
                        {bill.payments && bill.payments.length > 0 && (
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                <CardHeader>
                                    <CardTitle className="text-sm font-medium text-muted-foreground uppercase tracking-wider">Payment Activity</CardTitle>
                                </CardHeader>
                                <CardContent>
                                    <div className="relative overflow-x-auto">
                                        <table className="w-full text-sm text-left">
                                            <thead className={`text-xs uppercase ${isDark ? 'bg-[#2d3136] text-gray-400' : 'bg-gray-50 text-gray-700'}`}>
                                                <tr>
                                                    <th className="px-4 py-2">Date</th>
                                                    <th className="px-4 py-2">Mode</th>
                                                    <th className="px-4 py-2">Reference</th>
                                                    <th className="px-4 py-2 text-right">Amount</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {bill.payments.map((p: any, i: number) => (
                                                    <tr key={i} className={`border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                                        <td className="px-4 py-3">{formatDate(p.paymentDate || p.createdAt)}</td>
                                                        <td className="px-4 py-3">{p.paymentMethod || 'Manual'}</td>
                                                        <td className="px-4 py-3 text-muted-foreground">{p.reference || '-'}</td>
                                                        <td className="px-4 py-3 text-right font-semibold text-emerald-600">{formatCurrency(p.amount)}</td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </main>
            </div>
            <ChatWidget />
        </div>
    );
}
