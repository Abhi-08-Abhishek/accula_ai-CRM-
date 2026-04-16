'use client';

import React from 'react';
import { useTheme } from '@/contexts/theme-context';
import { Badge } from '@/components/ui/badge';
import { CheckCircle2, Clock, AlertCircle, CreditCard, Calendar, FileDown } from 'lucide-react';
import { format } from 'date-fns';
import { cn } from '@/lib/utils';

interface Payment {
    id: string;
    amount: number;
    method: string;
    status: string;
    initiatedAt: string;
    completedAt?: string;
    gatewayPaymentId?: string;
    receiptUrl?: string;
    receiptNumber?: string;
}

interface PaymentStatusWidgetProps {
    invoice: {
        id: string;
        invoiceNumber: string;
        totalAmount: number;
        paidAmount: number;
        status: string;
        payments?: Payment[];
    };
    className?: string;
}

export function PaymentStatusWidget({ invoice, className }: PaymentStatusWidgetProps) {
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const payments = invoice.payments || [];
    const balanceAmount = (invoice.totalAmount || 0) - (invoice.paidAmount || 0);
    const paymentProgress = invoice.totalAmount > 0 ? ((invoice.paidAmount || 0) / invoice.totalAmount) * 100 : 0;

    const getStatusConfig = (status: string) => {
        const configs: Record<string, { bg: string; text: string; icon: any }> = {
            'Paid': { bg: 'bg-emerald-100 dark:bg-emerald-500/20', text: 'text-emerald-700 dark:text-emerald-400', icon: CheckCircle2 },
            'PartiallyPaid': { bg: 'bg-amber-100 dark:bg-amber-500/20', text: 'text-amber-700 dark:text-amber-400', icon: Clock },
            'Unpaid': { bg: 'bg-red-100 dark:bg-red-500/20', text: 'text-red-700 dark:text-red-400', icon: AlertCircle },
            'Sent': { bg: 'bg-blue-100 dark:bg-blue-500/20', text: 'text-blue-700 dark:text-blue-400', icon: Clock },
            'Overdue': { bg: 'bg-red-100 dark:bg-red-500/20', text: 'text-red-700 dark:text-red-400', icon: AlertCircle },
        };
        return configs[status] || configs['Unpaid'];
    };

    const statusConfig = getStatusConfig(invoice.status);
    const StatusIcon = statusConfig.icon;

    const formatCurrency = (amount: number) => {
        return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    };

    return (
        <div className={cn(
            "rounded-xl border overflow-hidden",
            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200',
            className
        )}>
            {/* Header */}
            <div className={cn(
                "px-4 py-3 border-b flex items-center justify-between",
                isDark ? 'border-[#2d3136]' : 'border-gray-200'
            )}>
                <div className="flex items-center gap-2">
                    <CreditCard className={cn("h-4 w-4", isDark ? 'text-gray-400' : 'text-gray-600')} />
                    <h3 className={cn("font-semibold text-sm", isDark ? 'text-white' : 'text-gray-900')}>
                        Payment Status
                    </h3>
                </div>
                <Badge className={`${statusConfig.bg} ${statusConfig.text} border-0 font-medium`}>
                    <StatusIcon className="w-3 h-3 mr-1" />
                    {invoice.status}
                </Badge>
            </div>

            {/* Payment Progress */}
            <div className="p-4">
                <div className="space-y-3">
                    {/* Progress Bar */}
                    <div>
                        <div className="flex justify-between items-center mb-2">
                            <span className={cn("text-xs font-medium", isDark ? 'text-gray-400' : 'text-gray-600')}>
                                Payment Progress
                            </span>
                            <span className={cn("text-xs font-semibold", isDark ? 'text-white' : 'text-gray-900')}>
                                {paymentProgress.toFixed(0)}%
                            </span>
                        </div>
                        <div className={cn(
                            "h-2 rounded-full overflow-hidden",
                            isDark ? 'bg-[#2d3136]' : 'bg-gray-200'
                        )}>
                            <div
                                className={cn(
                                    "h-full transition-all duration-500 rounded-full",
                                    paymentProgress === 100 ? 'bg-emerald-500' : paymentProgress > 0 ? 'bg-amber-500' : 'bg-red-500'
                                )}
                                style={{ width: `${Math.min(paymentProgress, 100)}%` }}
                            />
                        </div>
                    </div>

                    {/* Amount Summary */}
                    <div className={cn(
                        "grid grid-cols-3 gap-3 p-3 rounded-lg",
                        isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'
                    )}>
                        <div>
                            <p className={cn("text-[10px] font-medium mb-1", isDark ? 'text-gray-500' : 'text-gray-500')}>
                                Total
                            </p>
                            <p className={cn("text-sm font-bold", isDark ? 'text-white' : 'text-gray-900')}>
                                {formatCurrency(invoice.totalAmount)}
                            </p>
                        </div>
                        <div>
                            <p className={cn("text-[10px] font-medium mb-1", isDark ? 'text-gray-500' : 'text-gray-500')}>
                                Paid
                            </p>
                            <p className="text-sm font-bold text-emerald-600">
                                {formatCurrency(invoice.paidAmount || 0)}
                            </p>
                        </div>
                        <div>
                            <p className={cn("text-[10px] font-medium mb-1", isDark ? 'text-gray-500' : 'text-gray-500')}>
                                Balance
                            </p>
                            <p className={cn(
                                "text-sm font-bold",
                                balanceAmount > 0 ? 'text-red-600' : 'text-emerald-600'
                            )}>
                                {formatCurrency(balanceAmount)}
                            </p>
                        </div>
                    </div>

                    {/* Payment History */}
                    {payments.length > 0 && (
                        <div className="mt-4">
                            <h4 className={cn("text-xs font-semibold mb-2", isDark ? 'text-gray-400' : 'text-gray-600')}>
                                Payment History
                            </h4>
                            <div className="space-y-2 max-h-48 overflow-y-auto">
                                {payments.map((payment) => (
                                    <div
                                        key={payment.id}
                                        className={cn(
                                            "flex items-center justify-between p-2 rounded-lg border",
                                            isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-gray-50 border-gray-200'
                                        )}
                                    >
                                        <div className="flex items-center gap-2 flex-1">
                                            <div className={cn(
                                                "w-8 h-8 rounded-full flex items-center justify-center",
                                                payment.status === 'Success'
                                                    ? 'bg-emerald-100 dark:bg-emerald-500/20'
                                                    : 'bg-gray-100 dark:bg-gray-500/20'
                                            )}>
                                                <CheckCircle2 className={cn(
                                                    "w-4 h-4",
                                                    payment.status === 'Success'
                                                        ? 'text-emerald-600 dark:text-emerald-400'
                                                        : 'text-gray-600 dark:text-gray-400'
                                                )} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className={cn("text-xs font-medium truncate", isDark ? 'text-white' : 'text-gray-900')}>
                                                    {formatCurrency(payment.amount)}
                                                </p>
                                                <div className="flex items-center gap-1">
                                                    <Calendar className="w-3 h-3 text-gray-400" />
                                                    <p className={cn("text-[10px]", isDark ? 'text-gray-500' : 'text-gray-500')}>
                                                        {format(new Date(payment.completedAt || payment.initiatedAt), 'dd MMM yyyy')}
                                                    </p>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            <div className="text-right">
                                                <p className={cn("text-[10px] font-medium", isDark ? 'text-gray-400' : 'text-gray-600')}>
                                                    {payment.method || 'Online'}
                                                </p>
                                                {payment.gatewayPaymentId && (
                                                    <p className={cn("text-[9px] font-mono", isDark ? 'text-gray-600' : 'text-gray-400')}>
                                                        {payment.gatewayPaymentId.substring(0, 8)}...
                                                    </p>
                                                )}
                                            </div>
                                            {payment.receiptUrl && (
                                                <a
                                                    href={payment.receiptUrl}
                                                    target="_blank"
                                                    rel="noopener noreferrer"
                                                    className={cn(
                                                        "p-1.5 rounded-md transition-colors",
                                                        isDark ? "hover:bg-gray-700 text-gray-400 hover:text-white" : "hover:bg-gray-100 text-gray-500 hover:text-gray-900"
                                                    )}
                                                    title="Download Receipt"
                                                >
                                                    <FileDown className="w-3.5 h-3.5" />
                                                </a>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}

                    {/* No Payments Message */}
                    {payments.length === 0 && balanceAmount > 0 && (
                        <div className={cn(
                            "text-center py-4 rounded-lg border-2 border-dashed",
                            isDark ? 'border-[#2d3136]' : 'border-gray-200'
                        )}>
                            <AlertCircle className={cn("w-8 h-8 mx-auto mb-2", isDark ? 'text-gray-600' : 'text-gray-400')} />
                            <p className={cn("text-xs font-medium", isDark ? 'text-gray-500' : 'text-gray-500')}>
                                No payments received yet
                            </p>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
