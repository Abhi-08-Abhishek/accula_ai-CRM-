'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Download, FileText, CheckCircle, XCircle, Clock, Loader2, CreditCard, ArrowUpRight, RefreshCw, Sparkles } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { useTheme } from '@/contexts/theme-context';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { SubscriptionUsage } from '@/components/SubscriptionUsage';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
    fetchSubscription, fetchBillingInvoices, downloadBillingInvoiceThunk,
    selectSubscription, selectBillingInvoices, selectBillingLoading, selectIsLoading
} from '@/store/slices/subscriptionSlice';

export default function BillingHistoryPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const dispatch = useAppDispatch();
    const invoices = useAppSelector(selectBillingInvoices);
    const billingLoading = useAppSelector(selectBillingLoading);
    const subscription = useAppSelector(selectSubscription) as any;
    const subscriptionLoading = useAppSelector(selectIsLoading);
    const loading = billingLoading || subscriptionLoading;

    useEffect(() => {
        loadData();
    }, [dispatch]);

    const loadData = () => {
        dispatch(fetchSubscription({}));
        dispatch(fetchBillingInvoices());
    };

    const downloadInvoice = async (invoiceId: string, invoiceNumber: string) => {
        try {
            await dispatch(downloadBillingInvoiceThunk({ invoiceId, invoiceNumber })).unwrap();
        } catch (error: any) {
            alert('Failed to download invoice: ' + (error || 'Unknown error'));
        }
    };

    const getStatusBadge = (status: string) => {
        const config: Record<string, { color: string; icon: any; label: string }> = {
            Trialing: { color: 'blue', icon: Clock, label: 'Free Trial' },
            Active: { color: 'emerald', icon: CheckCircle, label: 'Active' },
            Paid: { color: 'emerald', icon: CheckCircle, label: 'Paid' },
            Pending: { color: 'amber', icon: Clock, label: 'Pending' },
            PastDue: { color: 'red', icon: XCircle, label: 'Past Due' },
            Failed: { color: 'red', icon: XCircle, label: 'Failed' },
            Cancelled: { color: 'gray', icon: XCircle, label: 'Cancelled' },
        };

        const { color, icon: Icon, label } = config[status] || config.Pending;

        return (
            <Badge
                variant="outline"
                className={cn(
                    "flex items-center gap-1 w-fit font-medium",
                    color === 'emerald' && "border-emerald-500/30 text-emerald-500 bg-emerald-500/10",
                    color === 'blue' && "border-blue-500/30 text-blue-500 bg-blue-500/10",
                    color === 'amber' && "border-amber-500/30 text-amber-500 bg-amber-500/10",
                    color === 'red' && "border-red-500/30 text-red-500 bg-red-500/10",
                    color === 'gray' && "border-gray-500/30 text-gray-500 bg-gray-500/10"
                )}
            >
                <Icon className="w-3 h-3" />
                {label}
            </Badge>
        );
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(amount);
    };

    return (
        <div className={cn("flex h-screen", isDark ? "bg-[#1a1d21]" : "bg-[#f4f5f7]")}>
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={cn(
                    "h-14 px-6 flex items-center justify-between border-b",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                )}>
                    <div className="flex items-center gap-4">
                        <h1 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
                            Billing & Invoices
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={loadData}
                            disabled={loading}
                            className={cn("h-8", isDark ? "text-gray-300 hover:bg-[#2d3136]" : "")}
                        >
                            <RefreshCw className={cn("w-4 h-4 mr-1.5", loading && "animate-spin")} />
                            Refresh
                        </Button>
                        <div className={cn("h-5 w-px", isDark ? "bg-[#2d3136]" : "bg-gray-200")} />
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                {/* Main Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-6xl mx-auto space-y-6">

                        {/* Current Subscription Card */}
                        {loading ? (
                            <div className={cn(
                                "rounded-xl border p-8 flex items-center justify-center",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                            )}>
                                <Loader2 className={cn("h-8 w-8 animate-spin", isDark ? "text-gray-500" : "text-gray-400")} />
                            </div>
                        ) : subscription && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={cn(
                                    "rounded-xl border overflow-hidden",
                                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200 shadow-sm"
                                )}
                            >
                                <div className={cn(
                                    "px-6 py-4 border-b flex items-center justify-between",
                                    isDark ? "border-[#2d3136]" : "border-gray-100"
                                )}>
                                    <div className="flex items-center gap-3">
                                        <div className="w-10 h-10 rounded-lg bg-[#0078d4]/10 flex items-center justify-center">
                                            <CreditCard className="w-5 h-5 text-[#0078d4]" />
                                        </div>
                                        <div>
                                            <h2 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                                Current Subscription
                                            </h2>
                                            <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                                Your active plan details
                                            </p>
                                        </div>
                                    </div>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() => router.push('/subscription/plans')}
                                        className={cn(
                                            isDark ? "border-[#3d4148] text-gray-300 hover:bg-[#2d3136]" : ""
                                        )}
                                    >
                                        <ArrowUpRight className="w-4 h-4 mr-1.5" />
                                        {subscription.status === 'Trialing' ? 'Upgrade Plan' : 'Manage Plan'}
                                    </Button>
                                </div>

                                <div className="p-6">
                                    <div className="grid md:grid-cols-4 gap-6">
                                        <div>
                                            <p className={cn("text-xs uppercase tracking-wide font-medium mb-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                                Plan
                                            </p>
                                            <p className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                                {subscription?.planName || (subscription?.status === 'Trialing' ? 'Free Trial' : 'Unknown Plan')}
                                            </p>
                                        </div>
                                        <div>
                                            <p className={cn("text-xs uppercase tracking-wide font-medium mb-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                                Status
                                            </p>
                                            <div className="pt-0.5">{getStatusBadge(subscription.status)}</div>
                                        </div>
                                        <div>
                                            <p className={cn("text-xs uppercase tracking-wide font-medium mb-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                                {subscription.status === 'Trialing' ? 'Trial Ends' : 'Next Billing'}
                                            </p>
                                            <p className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                                {new Date(
                                                    subscription.status === 'Trialing'
                                                        ? subscription.trialEnd
                                                        : subscription.currentPeriodEnd
                                                ).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                            </p>
                                        </div>
                                        <div>
                                            <p className={cn("text-xs uppercase tracking-wide font-medium mb-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                                Monthly Price
                                            </p>
                                            <p className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                                {subscription?.price ? formatCurrency(subscription.price) : 'Free'}
                                            </p>
                                        </div>
                                    </div>

                                    {subscription.status === 'Trialing' && (
                                        <div className={cn(
                                            "mt-6 p-4 rounded-lg flex items-center gap-3",
                                            isDark ? "bg-blue-500/10 border border-blue-500/20" : "bg-blue-50 border border-blue-100"
                                        )}>
                                            <Sparkles className="w-5 h-5 text-blue-500 flex-shrink-0" />
                                            <p className={cn("text-sm", isDark ? "text-blue-300" : "text-blue-700")}>
                                                You're currently on a free trial. Upgrade to continue using all features after your trial ends.
                                            </p>
                                        </div>
                                    )}
                                </div>
                            </motion.div>
                        )}

                        {/* Subscription Usage */}
                        <SubscriptionUsage />

                        {/* Billing History */}
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            transition={{ delay: 0.1 }}
                            className={cn(
                                "rounded-xl border overflow-hidden",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200 shadow-sm"
                            )}
                        >
                            <div className={cn(
                                "px-6 py-4 border-b",
                                isDark ? "border-[#2d3136]" : "border-gray-100"
                            )}>
                                <div className="flex items-center gap-3">
                                    <div className="w-10 h-10 rounded-lg bg-violet-500/10 flex items-center justify-center">
                                        <FileText className="w-5 h-5 text-violet-500" />
                                    </div>
                                    <div>
                                        <h2 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                            Billing History
                                        </h2>
                                        <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                            View and download your invoices
                                        </p>
                                    </div>
                                </div>
                            </div>

                            <div className="p-6">
                                {loading ? (
                                    <div className="flex items-center justify-center py-12">
                                        <Loader2 className={cn("h-8 w-8 animate-spin", isDark ? "text-gray-500" : "text-gray-400")} />
                                    </div>
                                ) : invoices.length === 0 ? (
                                    <div className="text-center py-12">
                                        <FileText className={cn("w-12 h-12 mx-auto mb-4", isDark ? "text-gray-600" : "text-gray-300")} />
                                        <p className={cn("font-medium", isDark ? "text-gray-400" : "text-gray-500")}>
                                            No invoices yet
                                        </p>
                                        <p className={cn("text-sm mt-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                            Your billing history will appear here once you subscribe
                                        </p>
                                    </div>
                                ) : (
                                    <div className={cn("rounded-lg border overflow-hidden", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                                        <Table>
                                            <TableHeader>
                                                <TableRow className={isDark ? "bg-[#2d3136] border-[#3d4148]" : "bg-gray-50"}>
                                                    <TableHead className={isDark ? "text-gray-400" : "text-gray-500"}>Invoice #</TableHead>
                                                    <TableHead className={isDark ? "text-gray-400" : "text-gray-500"}>Date</TableHead>
                                                    <TableHead className={isDark ? "text-gray-400" : "text-gray-500"}>Amount</TableHead>
                                                    <TableHead className={isDark ? "text-gray-400" : "text-gray-500"}>Status</TableHead>
                                                    <TableHead className={isDark ? "text-gray-400" : "text-gray-500"}>Period</TableHead>
                                                    <TableHead className={cn("text-right", isDark ? "text-gray-400" : "text-gray-500")}>Actions</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {invoices.map((invoice: any) => (
                                                    <TableRow
                                                        key={invoice.id}
                                                        className={cn(
                                                            "transition-colors",
                                                            isDark
                                                                ? "border-[#2d3136] hover:bg-[#2d3136]/50"
                                                                : "hover:bg-gray-50"
                                                        )}
                                                    >
                                                        <TableCell className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                            {invoice.invoiceNumber}
                                                        </TableCell>
                                                        <TableCell className={isDark ? "text-gray-300" : "text-gray-600"}>
                                                            {new Date(invoice.createdAt).toLocaleDateString('en-IN', {
                                                                day: 'numeric',
                                                                month: 'short',
                                                                year: 'numeric'
                                                            })}
                                                        </TableCell>
                                                        <TableCell className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                                            {formatCurrency(invoice.totalAmount)}
                                                        </TableCell>
                                                        <TableCell>{getStatusBadge(invoice.status)}</TableCell>
                                                        <TableCell className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                                            {new Date(invoice.billingPeriodStart).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                                                            {' - '}
                                                            {new Date(invoice.billingPeriodEnd).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                                                        </TableCell>
                                                        <TableCell className="text-right">
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => downloadInvoice(invoice.id, invoice.invoiceNumber)}
                                                                className={cn(
                                                                    "h-8",
                                                                    isDark ? "text-gray-300 hover:bg-[#2d3136]" : ""
                                                                )}
                                                            >
                                                                <Download className="w-4 h-4 mr-1.5" />
                                                                Download
                                                            </Button>
                                                        </TableCell>
                                                    </TableRow>
                                                ))}
                                            </TableBody>
                                        </Table>
                                    </div>
                                )}
                            </div>
                        </motion.div>
                    </div>
                </main>
            </div>
        </div>
    );
}
