'use client';

import { useEffect } from 'react';
import { useTheme } from '@/contexts/theme-context';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchLinkedAccounts, syncAAAccount, revokeAAAccount } from '@/store/slices/bankingSlice';
import { fetchDashboardData } from '@/store/slices/transactionSlice';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import {
    Building2,
    RefreshCw,
    Trash2,
    CheckCircle2,
    Clock,
    XCircle,
    AlertCircle,
    Loader2,
} from 'lucide-react';
import { formatDistanceToNow } from 'date-fns';

export function LinkedAccounts() {
    const dispatch = useAppDispatch();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { toast } = useToast();

    const { linkedAccounts, loading, syncing } = useAppSelector((state) => state.banking);

    useEffect(() => {
        dispatch(fetchLinkedAccounts());
    }, [dispatch]);

    const handleSync = async (accountId: string) => {
        try {
            await dispatch(syncAAAccount(accountId)).unwrap();
            // Refresh dashboard data to update totals
            dispatch(fetchDashboardData({}));
            toast({
                title: 'Sync initiated',
                description: 'Transactions will be updated shortly',
            });
        } catch (error: any) {
            toast({
                title: 'Sync failed',
                description: error,
                variant: 'destructive',
            });
        }
    };

    const handleRevoke = async (accountId: string, bankName: string) => {
        if (!confirm(`Are you sure you want to disconnect ${bankName}?`)) return;

        try {
            await dispatch(revokeAAAccount(accountId)).unwrap();
            toast({
                title: 'Bank disconnected',
                description: `${bankName} has been disconnected successfully`,
            });
        } catch (error: any) {
            toast({
                title: 'Failed to disconnect',
                description: error,
                variant: 'destructive',
            });
        }
    };

    const getStatusIcon = (status: string) => {
        switch (status) {
            case 'active':
                return <CheckCircle2 className="w-4 h-4 text-green-500" />;
            case 'pending':
                return <Clock className="w-4 h-4 text-yellow-500" />;
            case 'expired':
                return <AlertCircle className="w-4 h-4 text-orange-500" />;
            case 'revoked':
                return <XCircle className="w-4 h-4 text-red-500" />;
            default:
                return null;
        }
    };

    const getStatusBadge = (status: string) => {
        const variants: Record<string, string> = {
            active: 'bg-green-500/20 text-green-500 border-green-500/30',
            pending: 'bg-yellow-500/20 text-yellow-500 border-yellow-500/30',
            expired: 'bg-orange-500/20 text-orange-500 border-orange-500/30',
            revoked: 'bg-red-500/20 text-red-500 border-red-500/30',
        };
        return variants[status] || '';
    };

    if (loading && linkedAccounts.length === 0) {
        return (
            <div className="flex items-center justify-center py-8">
                <Loader2 className={`w-6 h-6 animate-spin ${isDark ? 'text-gray-400' : 'text-gray-500'}`} />
            </div>
        );
    }

    if (linkedAccounts.length === 0) {
        return null;
    }

    return (
        <div className="space-y-3">
            <h3 className={`text-sm font-semibold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                Linked Bank Accounts
            </h3>

            {linkedAccounts.map((account) => (
                <Card
                    key={account.id}
                    className={`${isDark ? 'bg-[#232629] border-[#2d3136]' : 'border-gray-200'}`}
                >
                    <CardContent className="p-4">
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <div className={`p-2 rounded-lg ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                    <Building2 className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                </div>
                                <div>
                                    <div className="flex items-center gap-2">
                                        <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {account.bankName}
                                        </span>
                                        <Badge
                                            variant="outline"
                                            className={`text-xs ${getStatusBadge(account.consentStatus)}`}
                                        >
                                            {getStatusIcon(account.consentStatus)}
                                            <span className="ml-1 capitalize">{account.consentStatus}</span>
                                        </Badge>
                                    </div>
                                    <div className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                        <span className="font-mono">{account.accountNumber}</span>
                                        <span className="mx-2">•</span>
                                        <span className="capitalize">{account.accountType}</span>
                                    </div>
                                    {account.lastSyncedAt && (
                                        <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                            Last synced {formatDistanceToNow(new Date(account.lastSyncedAt), { addSuffix: true })}
                                        </p>
                                    )}
                                </div>
                            </div>

                            <div className="flex items-center gap-2">
                                {account.consentStatus === 'active' && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={() => handleSync(account.id)}
                                        disabled={syncing}
                                        className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}
                                    >
                                        <RefreshCw className={`w-4 h-4 ${syncing ? 'animate-spin' : ''}`} />
                                    </Button>
                                )}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => handleRevoke(account.id, account.bankName)}
                                    className={`text-red-500 hover:text-red-600 ${isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'}`}
                                >
                                    <Trash2 className="w-4 h-4" />
                                </Button>
                            </div>
                        </div>
                    </CardContent>
                </Card>
            ))}
        </div>
    );
}
