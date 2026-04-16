'use client';

import { useState, useEffect } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    ArrowLeft, Loader2, CreditCard, Building2, Banknote, QrCode,
    Copy, CheckCircle, FileText, AlertCircle, Wallet
} from 'lucide-react';
import portalApi, { portalPaymentApi } from '@/lib/portal-api';
import { cn } from '@/lib/utils';
import Link from 'next/link';
import { motion } from 'framer-motion';
import { useRazorpay } from '@/hooks/useRazorpay';

interface Invoice {
    id: string;
    invoiceNumber: string;
    totalAmount: number;
    paidAmount: number;
    balanceAmount: number;
    dueDate?: string;
    status: string;
    company: {
        name: string;
        bankName?: string;
        bankAccountNumber?: string;
        bankIfscCode?: string;
        bankBranchName?: string;
        upiId?: string;
    };
    allowOnlinePayments?: boolean;
}

export default function PortalPayPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [invoice, setInvoice] = useState<Invoice | null>(null);
    const [copied, setCopied] = useState<string | null>(null);
    const [paymentLoading, setPaymentLoading] = useState(false);

    // Use production-ready Razorpay hook
    const { isLoaded: razorpayLoaded, error: razorpayError } = useRazorpay();

    const invoiceId = params?.id as string;

    // Show error if Razorpay fails to load
    useEffect(() => {
        if (razorpayError) {
            toast({
                title: 'Payment Gateway Error',
                description: razorpayError,
                variant: 'destructive'
            });
        }
    }, [razorpayError, toast]);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated && invoiceId) fetchInvoice();
    }, [isAuthenticated, invoiceId]);

    const fetchInvoice = async () => {
        try {
            const res = await portalApi.get(`/v1/customer-portal/invoices/${invoiceId}`);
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
        new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0 }).format(amount);

    const copyToClipboard = (text: string, field: string) => {
        navigator.clipboard.writeText(text);
        setCopied(field);
        toast({ title: 'Copied!', description: `${field} copied to clipboard` });
        setTimeout(() => setCopied(null), 2000);
    };

    const handlePayOnline = async () => {
        if (!invoice || !razorpayLoaded) return;

        setPaymentLoading(true);
        try {
            // Initiate payment
            const res = await portalPaymentApi.initiatePayment(invoice.id);
            const { orderId, amount, razorpayKeyId, customer, company } = res.data.data;

            // Open Razorpay checkout
            const options = {
                key: razorpayKeyId,
                amount: Math.round(amount * 100),
                currency: 'INR',
                name: company.name,
                description: `Payment for Invoice ${invoice.invoiceNumber}`,
                order_id: orderId,
                prefill: {
                    name: customer.name,
                    email: customer.email || '',
                    contact: customer.phone || ''
                },
                theme: { color: '#3b82f6' },
                handler: async (response: any) => {
                    try {
                        await portalPaymentApi.verifyPayment({
                            razorpay_order_id: response.razorpay_order_id,
                            razorpay_payment_id: response.razorpay_payment_id,
                            razorpay_signature: response.razorpay_signature
                        });
                        toast({
                            title: 'Payment Submitted!',
                            description: 'Your payment has been submitted and is pending confirmation.',
                        });
                        router.push('/portal/invoices');
                    } catch (err: any) {
                        toast({
                            title: 'Verification Failed',
                            description: err.response?.data?.message || 'Payment verification failed',
                            variant: 'destructive'
                        });
                    }
                },
                modal: {
                    ondismiss: () => {
                        setPaymentLoading(false);
                    }
                }
            };

            const rzp = new (window as any).Razorpay(options);
            rzp.open();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to initiate payment',
                variant: 'destructive'
            });
        } finally {
            setPaymentLoading(false);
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

    // Calculate balance amount if not provided (fallback)
    const balanceAmount = invoice.balanceAmount ?? ((invoice.totalAmount || 0) - (invoice.paidAmount || 0));
    const isAlreadyPaid = invoice.status === 'Paid' || balanceAmount <= 0;

    return (
        <>
            <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <PortalSidebar />
                <div className="flex-1 flex flex-col overflow-hidden">
                    <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                        <div className="flex items-center gap-3">
                            <Link href={`/portal/invoices/${invoiceId}`}>
                                <Button variant="ghost" size="sm" className={isDark ? 'text-gray-400 hover:text-white' : ''}>
                                    <ArrowLeft className="w-4 h-4 mr-1" />Back
                                </Button>
                            </Link>
                            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                Pay Invoice {invoice.invoiceNumber}
                            </h1>
                        </div>
                        <ThemeToggle />
                    </header>

                    <main className="flex-1 overflow-y-auto p-6">
                        <div className="max-w-2xl mx-auto space-y-6">
                            {/* Invoice Summary */}
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={cn("p-6 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}
                            >
                                <div className="flex items-center justify-between mb-4">
                                    <div className="flex items-center gap-3">
                                        <div className={cn("p-3 rounded-lg", isDark ? "bg-blue-500/20" : "bg-blue-100")}>
                                            <FileText className={isDark ? "text-blue-400" : "text-blue-600"} />
                                        </div>
                                        <div>
                                            <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Invoice</p>
                                            <p className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>{invoice.invoiceNumber}</p>
                                        </div>
                                    </div>
                                    {isAlreadyPaid ? (
                                        <div className={cn("px-3 py-1.5 rounded-full flex items-center gap-1.5", isDark ? "bg-green-500/20 text-green-400" : "bg-green-100 text-green-700")}>
                                            <CheckCircle className="w-4 h-4" />
                                            <span className="text-sm font-medium">Paid</span>
                                        </div>
                                    ) : (
                                        <div className={cn("text-right")}>
                                            <p className={cn("text-xs uppercase", isDark ? "text-gray-500" : "text-gray-400")}>Amount Due</p>
                                            <p className={cn("text-2xl font-bold", isDark ? "text-green-400" : "text-green-600")}>
                                                {formatCurrency(balanceAmount)}
                                            </p>
                                        </div>
                                    )}
                                </div>

                                {invoice.dueDate && !isAlreadyPaid && (
                                    <div className={cn(
                                        "p-3 rounded-lg flex items-center gap-2",
                                        new Date(invoice.dueDate) < new Date()
                                            ? (isDark ? "bg-red-500/10 text-red-400" : "bg-red-50 text-red-600")
                                            : (isDark ? "bg-amber-500/10 text-amber-400" : "bg-amber-50 text-amber-600")
                                    )}>
                                        <AlertCircle className="w-4 h-4" />
                                        <span className="text-sm">
                                            {new Date(invoice.dueDate) < new Date()
                                                ? `This invoice is overdue (was due ${new Date(invoice.dueDate).toLocaleDateString()})`
                                                : `Due on ${new Date(invoice.dueDate).toLocaleDateString()}`
                                            }
                                        </span>
                                    </div>
                                )}
                            </motion.div>

                            {isAlreadyPaid ? (
                                <motion.div
                                    initial={{ opacity: 0, y: 10 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.1 }}
                                    className={cn("p-8 rounded-xl border text-center", isDark ? 'bg-green-500/10 border-green-500/30' : 'bg-green-50 border-green-200')}
                                >
                                    <CheckCircle className={cn("w-16 h-16 mx-auto mb-4", isDark ? "text-green-400" : "text-green-600")} />
                                    <h2 className={cn("text-xl font-bold mb-2", isDark ? "text-green-400" : "text-green-700")}>
                                        Invoice Already Paid
                                    </h2>
                                    <p className={cn("text-sm mb-6", isDark ? "text-green-300/70" : "text-green-600")}>
                                        This invoice has been fully paid. Thank you!
                                    </p>
                                    <Link href="/portal/invoices">
                                        <Button className="bg-green-600 hover:bg-green-700">
                                            Back to Invoices
                                        </Button>
                                    </Link>
                                </motion.div>
                            ) : (
                                <>
                                    {/* Payment Methods */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.1 }}
                                        className={cn("p-6 rounded-xl border", isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200')}
                                    >
                                        <h2 className={cn("font-semibold mb-4 flex items-center gap-2", isDark ? "text-white" : "text-gray-900")}>
                                            <CreditCard className="w-5 h-5" />
                                            Payment Options
                                        </h2>

                                        <div className="space-y-4">
                                            {/* Online Payment */}
                                            {invoice.allowOnlinePayments && (
                                                <div className={cn("p-4 rounded-lg border", isDark ? 'bg-gradient-to-r from-blue-900/30 to-purple-900/30 border-blue-500/30' : 'bg-gradient-to-r from-blue-50 to-purple-50 border-blue-200')}>
                                                    <div className="flex items-center justify-between">
                                                        <div className="flex items-center gap-2">
                                                            <Wallet className={cn("w-5 h-5", isDark ? "text-blue-400" : "text-blue-600")} />
                                                            <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>Pay Online</span>
                                                        </div>
                                                        <Button
                                                            onClick={handlePayOnline}
                                                            disabled={paymentLoading || !razorpayLoaded}
                                                            className="bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700"
                                                        >
                                                            {paymentLoading ? (
                                                                <><Loader2 className="w-4 h-4 mr-2 animate-spin" />Processing...</>
                                                            ) : (
                                                                <><CreditCard className="w-4 h-4 mr-2" />Pay {formatCurrency(balanceAmount)}</>
                                                            )}
                                                        </Button>
                                                    </div>
                                                    <p className={cn("text-xs mt-2", isDark ? "text-gray-400" : "text-gray-500")}>
                                                        Pay securely using UPI, Cards, Net Banking, or Wallets
                                                    </p>
                                                </div>
                                            )}
                                            {/* Bank Transfer */}
                                            {(invoice.company.bankAccountNumber || invoice.company.bankName) && (
                                                <div className={cn("p-4 rounded-lg border", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-gray-50 border-gray-200')}>
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <Building2 className={cn("w-5 h-5", isDark ? "text-blue-400" : "text-blue-600")} />
                                                        <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>Bank Transfer (NEFT/IMPS/RTGS)</span>
                                                    </div>
                                                    <div className="grid grid-cols-2 gap-3">
                                                        {invoice.company.bankName && (
                                                            <div>
                                                                <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>Bank Name</p>
                                                                <p className={cn("font-medium", isDark ? "text-gray-300" : "text-gray-700")}>{invoice.company.bankName}</p>
                                                            </div>
                                                        )}
                                                        {invoice.company.bankAccountNumber && (
                                                            <div className="flex items-center gap-2">
                                                                <div>
                                                                    <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>Account Number</p>
                                                                    <p className={cn("font-mono font-medium", isDark ? "text-gray-300" : "text-gray-700")}>{invoice.company.bankAccountNumber}</p>
                                                                </div>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => copyToClipboard(invoice.company.bankAccountNumber!, 'Account Number')}
                                                                >
                                                                    {copied === 'Account Number' ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                                                                </Button>
                                                            </div>
                                                        )}
                                                        {invoice.company.bankIfscCode && (
                                                            <div className="flex items-center gap-2">
                                                                <div>
                                                                    <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>IFSC Code</p>
                                                                    <p className={cn("font-mono font-medium", isDark ? "text-gray-300" : "text-gray-700")}>{invoice.company.bankIfscCode}</p>
                                                                </div>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    onClick={() => copyToClipboard(invoice.company.bankIfscCode!, 'IFSC Code')}
                                                                >
                                                                    {copied === 'IFSC Code' ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4" />}
                                                                </Button>
                                                            </div>
                                                        )}
                                                        {invoice.company.bankBranchName && (
                                                            <div>
                                                                <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>Branch</p>
                                                                <p className={cn("font-medium", isDark ? "text-gray-300" : "text-gray-700")}>{invoice.company.bankBranchName}</p>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            )}

                                            {/* UPI */}
                                            {invoice.company.upiId && (
                                                <div className={cn("p-4 rounded-lg border", isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-gray-50 border-gray-200')}>
                                                    <div className="flex items-center gap-2 mb-3">
                                                        <QrCode className={cn("w-5 h-5", isDark ? "text-purple-400" : "text-purple-600")} />
                                                        <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>UPI Payment</span>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        <div className={cn("px-3 py-2 rounded-lg font-mono", isDark ? "bg-[#2d3136]" : "bg-white border")}>
                                                            {invoice.company.upiId}
                                                        </div>
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => copyToClipboard(invoice.company.upiId!, 'UPI ID')}
                                                            className={isDark ? "border-[#3d4148]" : ""}
                                                        >
                                                            {copied === 'UPI ID' ? <CheckCircle className="w-4 h-4 text-green-500" /> : <Copy className="w-4 h-4 mr-1" />}
                                                            {copied === 'UPI ID' ? 'Copied' : 'Copy'}
                                                        </Button>
                                                    </div>
                                                </div>
                                            )}

                                            {/* No payment options configured */}
                                            {!invoice.company.bankAccountNumber && !invoice.company.upiId && (
                                                <div className={cn("p-6 rounded-lg text-center", isDark ? 'bg-[#1a1d21]' : 'bg-gray-50')}>
                                                    <Banknote className={cn("w-12 h-12 mx-auto mb-3", isDark ? "text-gray-600" : "text-gray-400")} />
                                                    <p className={cn("font-medium mb-1", isDark ? "text-gray-300" : "text-gray-700")}>Contact for Payment Details</p>
                                                    <p className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-500")}>
                                                        Please contact {invoice.company.name} for payment instructions.
                                                    </p>
                                                </div>
                                            )}
                                        </div>
                                    </motion.div>

                                    {/* Payment Note */}
                                    <motion.div
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.2 }}
                                        className={cn("p-4 rounded-xl border", isDark ? 'bg-blue-500/10 border-blue-500/30' : 'bg-blue-50 border-blue-200')}
                                    >
                                        <p className={cn("text-sm", isDark ? "text-blue-300" : "text-blue-700")}>
                                            <strong>Note:</strong> After making the payment, please share the payment reference number with us.
                                            Your payment will be reflected within 24-48 hours after confirmation.
                                        </p>
                                    </motion.div>
                                </>
                            )}
                        </div>
                    </main>
                </div>
            </div>
        </>
    );
}
