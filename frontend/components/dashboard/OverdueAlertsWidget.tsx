'use client';

import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useRouter } from 'next/navigation';
import {
    AlertCircle, Clock, ChevronRight, Send, Bell, RefreshCw, Phone
} from 'lucide-react';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';
import { invoiceApi, reminderApi } from '@/lib/api-client';

interface OverdueAlertsWidgetProps {
    isDark?: boolean;
}

interface OverdueInvoice {
    id: string;
    invoiceNumber: string;
    customerName: string;
    totalAmount: number;
    dueDate: string;
    daysPastDue: number;
}

export default function OverdueAlertsWidget({ isDark }: OverdueAlertsWidgetProps) {
    const { toast } = useToast();
    const router = useRouter();
    const [overdueInvoices, setOverdueInvoices] = useState<OverdueInvoice[]>([]);
    const [loading, setLoading] = useState(false);
    const [sendingReminder, setSendingReminder] = useState<string | null>(null);

    useEffect(() => {
        loadOverdueInvoices();
    }, []);

    const loadOverdueInvoices = async () => {
        setLoading(true);
        try {
            console.log('💸 [OverdueAlertsWidget] Loading overdue invoices...');
            // Fetch more invoices and remove strict status filter to capture partially paid/sent ones
            const res = await invoiceApi.getAll({ limit: 50 });
            console.log('💸 [OverdueAlertsWidget] Data received:', res.data);
            const invoices = res.data.invoices || [];

            const today = new Date();
            const overdue = invoices
                .filter((inv: any) =>
                    ['Unpaid', 'PartiallyPaid', 'sent'].includes(inv.status) &&
                    inv.dueDate &&
                    new Date(inv.dueDate) < today
                )
                .map((inv: any) => ({
                    id: inv.id,
                    invoiceNumber: inv.invoiceNumber,
                    customerName: inv.customer?.name || 'Unknown',
                    totalAmount: inv.totalAmount,
                    dueDate: inv.dueDate,
                    daysPastDue: Math.floor((today.getTime() - new Date(inv.dueDate).getTime()) / (1000 * 60 * 60 * 24))
                }))
                .sort((a: any, b: any) => b.daysPastDue - a.daysPastDue)
                .slice(0, 5);

            setOverdueInvoices(overdue);
        } catch (err) {
            console.error('Failed to load overdue invoices:', err);
        } finally {
            setLoading(false);
        }
    };

    const handleSendReminder = async (invoiceId: string) => {
        setSendingReminder(invoiceId);
        try {
            await reminderApi.remindInvoice(invoiceId, { channel: 'call' });
            toast({ title: 'Reminder Sent', description: 'Payment reminder has been sent' });
        } catch (err: any) {
            toast({ title: 'Failed', description: err?.response?.data?.message || 'Could not send reminder', variant: 'destructive' });
        } finally {
            setSendingReminder(null);
        }
    };

    const formatCurrency = (amt: number) => `₹${amt.toLocaleString('en-IN')}`;

    const getUrgencyColor = (days: number) => {
        if (days > 30) return 'text-red-500 bg-red-500/10';
        if (days > 14) return 'text-amber-500 bg-amber-500/10';
        return 'text-yellow-500 bg-yellow-500/10';
    };

    const totalOverdue = overdueInvoices.reduce((sum, inv) => sum + inv.totalAmount, 0);

    return (
        <div className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <AlertCircle className={cn("w-4 h-4", overdueInvoices.length > 0 ? "text-red-500" : "text-emerald-500")} />
                    <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Overdue Invoices</h3>
                </div>
                <div className="flex items-center gap-2">
                    {overdueInvoices.length > 0 && (
                        <Badge variant="destructive" className="text-xs">
                            {overdueInvoices.length} Overdue
                        </Badge>
                    )}
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={loadOverdueInvoices}
                        disabled={loading}
                    >
                        <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
                    </Button>
                </div>
            </div>

            {loading ? (
                <div className="animate-pulse space-y-3">
                    {[1, 2, 3].map(i => (
                        <div key={i} className={cn("h-14 rounded-lg", isDark ? "bg-[#2d3136]" : "bg-gray-100")} />
                    ))}
                </div>
            ) : overdueInvoices.length > 0 ? (
                <>
                    {/* Summary */}
                    <div className={cn("p-3 rounded-lg mb-3 flex items-center justify-between", isDark ? "bg-red-500/10" : "bg-red-50")}>
                        <span className={cn("text-sm", isDark ? "text-red-300" : "text-red-600")}>Total Overdue</span>
                        <span className={cn("text-lg font-bold", isDark ? "text-red-400" : "text-red-600")}>{formatCurrency(totalOverdue)}</span>
                    </div>

                    {/* Invoice List */}
                    <div className="space-y-2">
                        {overdueInvoices.map((inv) => (
                            <div
                                key={inv.id}
                                className={cn(
                                    "p-3 rounded-lg flex items-center justify-between",
                                    isDark ? "bg-[#2d3136] hover:bg-[#363b42]" : "bg-gray-50 hover:bg-gray-100",
                                    "cursor-pointer transition-colors"
                                )}
                                onClick={() => router.push(`/invoices/${inv.id}`)}
                            >
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className={cn("text-sm font-medium truncate", isDark ? "text-white" : "text-gray-900")}>
                                            {inv.customerName}
                                        </span>
                                        <Badge variant="outline" className={cn("text-[10px] shrink-0", getUrgencyColor(inv.daysPastDue))}>
                                            {inv.daysPastDue}d late
                                        </Badge>
                                    </div>
                                    <span className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                        {inv.invoiceNumber} • {formatCurrency(inv.totalAmount)}
                                    </span>
                                </div>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className={cn("h-7 px-2 shrink-0 ml-2", isDark ? "hover:bg-blue-500/20" : "")}
                                    onClick={(e) => { e.stopPropagation(); handleSendReminder(inv.id); }}
                                    disabled={sendingReminder === inv.id}
                                >
                                    {sendingReminder === inv.id ? (
                                        <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                                    ) : (
                                        <Phone className="w-3.5 h-3.5" />
                                    )}
                                </Button>
                            </div>
                        ))}
                    </div>

                    <Button
                        variant="ghost"
                        size="sm"
                        className="w-full mt-3 text-xs"
                        onClick={() => router.push('/invoices?status=Unpaid')}
                    >
                        View all overdue <ChevronRight className="w-3 h-3 ml-1" />
                    </Button>
                </>
            ) : (
                <div className={cn("text-center py-6", isDark ? "text-gray-500" : "text-gray-400")}>
                    <div className="w-10 h-10 mx-auto mb-2 rounded-full bg-emerald-500/10 flex items-center justify-center">
                        <AlertCircle className="w-5 h-5 text-emerald-500" />
                    </div>
                    <p className="text-sm font-medium text-emerald-500">All Clear! 🎉</p>
                    <p className="text-xs mt-1">No overdue invoices</p>
                </div>
            )}
        </div>
    );
}
