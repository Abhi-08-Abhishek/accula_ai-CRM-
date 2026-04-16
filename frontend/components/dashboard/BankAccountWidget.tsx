'use client';

import { useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchLinkedAccounts, syncBankTransactions } from '@/store/slices/bankingSlice';
import {
    Building2, RefreshCw, CheckCircle, AlertCircle,
    Clock, CreditCard, Wallet
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';
import { useToast } from '@/components/ui/use-toast';

interface BankAccountWidgetProps {
    isDark?: boolean;
    companyId?: string;
    onSyncComplete?: () => void;
}

export default function BankAccountWidget({ isDark, companyId, onSyncComplete }: BankAccountWidgetProps) {
    const { toast } = useToast();
    const dispatch = useAppDispatch();
    const { linkedAccounts, loading, syncing } = useAppSelector((state) => state.banking);

    useEffect(() => {
        if (companyId) {
            dispatch(fetchLinkedAccounts());
        }
    }, [companyId, dispatch]);

    const handleSync = async () => {
        try {
            await dispatch(syncBankTransactions({})).unwrap();
            toast({ title: 'Synced', description: 'Bank accounts synced successfully' });
            onSyncComplete?.();
        } catch (error: any) {
            toast({ title: 'Sync Failed', description: error?.message || error || 'Failed to sync', variant: 'destructive' });
        }
    };

    const formatBalance = (balance: number) => {
        return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(balance);
    };

    const getStatusColor = (status: string) => {
        switch (status) {
            case 'ACTIVE': return 'text-emerald-500';
            case 'ERROR': return 'text-red-500';
            default: return 'text-amber-500';
        }
    };

    if (loading && linkedAccounts.length === 0) {
        return (
            <div className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                <div className="animate-pulse space-y-3">
                    <div className={cn("h-4 w-32 rounded", isDark ? "bg-[#2d3136]" : "bg-gray-200")} />
                    <div className={cn("h-20 rounded", isDark ? "bg-[#2d3136]" : "bg-gray-200")} />
                </div>
            </div>
        );
    }

    return (
        <div className={cn("p-5 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Building2 className={cn("w-4 h-4", isDark ? "text-gray-400" : "text-gray-500")} />
                    <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Bank Accounts</h3>
                </div>
                <div className="flex items-center gap-2">
                    <Badge variant="outline" className={cn("text-xs", isDark ? "border-[#3d4148]" : "")}>
                        {linkedAccounts.length} Connected
                    </Badge>
                    {/* <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 w-6 p-0"
                        onClick={handleSync}
                        disabled={syncing}
                    >
                        <RefreshCw className={cn("w-3.5 h-3.5", syncing && "animate-spin")} />
                    </Button> */}
                </div>
            </div>

            {linkedAccounts.length > 0 ? (
                <div className="space-y-3">
                    {linkedAccounts.slice(0, 3).map((account) => (
                        <div
                            key={account.id}
                            className={cn(
                                "p-3 rounded-lg flex items-center justify-between",
                                isDark ? "bg-[#2d3136]" : "bg-gray-50"
                            )}
                        >
                            <div className="flex items-center gap-3">
                                <div className={cn(
                                    "p-2 rounded-lg",
                                    isDark ? "bg-blue-500/20" : "bg-blue-100"
                                )}>
                                    <CreditCard className={cn("w-4 h-4", isDark ? "text-blue-400" : "text-blue-600")} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className={cn("text-sm font-medium", isDark ? "text-white" : "text-gray-900")}>
                                            {account.bankName || account.fipName || 'Bank Account'}
                                        </span>
                                        <span className={cn("text-xs", getStatusColor(account.status || 'ACTIVE'))}>●</span>
                                    </div>
                                    <span className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                        ****{account.maskedAccountNumber?.slice(-4) || '****'} • {account.accountType || 'Savings'}
                                    </span>
                                </div>
                            </div>
                            <div className="text-right">
                                <p className={cn("text-sm font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                    {formatBalance(account.currentBalance || 0)}
                                </p>
                                <span className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                    {account.lastSyncedAt
                                        ? formatDistanceToNow(new Date(account.lastSyncedAt), { addSuffix: true })
                                        : 'Not synced'}
                                </span>
                            </div>
                        </div>
                    ))}
                    {linkedAccounts.length > 3 && (
                        <Button variant="ghost" size="sm" className="w-full text-xs">
                            View all {linkedAccounts.length} accounts
                        </Button>
                    )}
                </div>
            ) : (
                <div className={cn("text-center py-6", isDark ? "text-gray-500" : "text-gray-400")}>
                    <Wallet className="w-8 h-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm mb-2">No bank accounts connected</p>
                    <Button size="sm" variant="outline" className={isDark ? "border-[#3d4148]" : ""}>
                        Connect Bank
                    </Button>
                </div>
            )}
        </div>
    );
}
