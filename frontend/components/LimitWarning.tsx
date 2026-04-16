'use client';

import { useEffect } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { cn } from '@/lib/utils';
import { useTheme } from '@/contexts/theme-context';
import {
    fetchUsage,
    selectUsage,
    selectIsTrialing,
    UsageData
} from '@/store/slices/subscriptionSlice';
import { AppDispatch } from '@/store/store';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { AlertTriangle, ArrowUpRight, X } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';

interface LimitWarningProps {
    /** The resource to check (invoices, teams, companies, users) */
    resource: keyof UsageData;
    /** Custom message to display */
    message?: string;
    /** Show even when not at warning level */
    alwaysShow?: boolean;
    /** Callback when dismissed */
    onDismiss?: () => void;
}

export function LimitWarning({
    resource,
    message,
    alwaysShow = false,
    onDismiss
}: LimitWarningProps) {
    const dispatch = useDispatch<AppDispatch>();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const [dismissed, setDismissed] = useState(false);

    const usage = useSelector(selectUsage);
    const isTrialing = useSelector(selectIsTrialing);

    useEffect(() => {
        if (!usage) {
            dispatch(fetchUsage());
        }
    }, [dispatch, usage]);

    if (dismissed || !usage) return null;

    const resourceUsage = usage[resource];
    if (!resourceUsage || resourceUsage.unlimited) return null;

    const percentage = resourceUsage.limit
        ? Math.round((resourceUsage.used / resourceUsage.limit) * 100)
        : 0;

    const isWarning = percentage >= 80 && percentage < 100;
    const isExceeded = percentage >= 100;

    // Don't show if not at warning level (unless alwaysShow)
    if (!alwaysShow && !isWarning && !isExceeded) return null;

    const resourceLabels: Record<keyof UsageData, string> = {
        invoices: 'invoices',
        teams: 'teams',
        companies: 'companies',
        users: 'users',
    };

    const handleDismiss = () => {
        setDismissed(true);
        onDismiss?.();
    };

    const defaultMessage = isExceeded
        ? `You've reached your ${resourceLabels[resource]} limit (${resourceUsage.used}/${resourceUsage.limit}). Upgrade to continue creating more.`
        : `You're approaching your ${resourceLabels[resource]} limit (${resourceUsage.used}/${resourceUsage.limit} used).`;

    return (
        <Alert
            variant={isExceeded ? "destructive" : "default"}
            className={cn(
                "mb-4 relative",
                !isExceeded && (isDark
                    ? "bg-amber-500/10 border-amber-500/30 text-amber-400"
                    : "bg-amber-50 border-amber-200 text-amber-700"
                )
            )}
        >
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle className="font-medium">
                {isExceeded ? 'Limit Reached' : 'Approaching Limit'}
            </AlertTitle>
            <AlertDescription className="mt-1 flex items-center justify-between">
                <span>{message || defaultMessage}</span>
                <div className="flex items-center gap-2 ml-4 flex-shrink-0">
                    <Link href="/subscription/checkout?plan=standard">
                        <Button
                            size="sm"
                            variant={isExceeded ? "default" : "outline"}
                            className={cn(
                                isExceeded
                                    ? "bg-white text-red-600 hover:bg-gray-100"
                                    : "border-amber-500 text-amber-600 hover:bg-amber-500/10"
                            )}
                        >
                            <ArrowUpRight className="w-3 h-3 mr-1" />
                            Upgrade
                        </Button>
                    </Link>
                    <Button
                        size="sm"
                        variant="ghost"
                        onClick={handleDismiss}
                        className="h-7 w-7 p-0"
                    >
                        <X className="h-4 w-4" />
                    </Button>
                </div>
            </AlertDescription>
        </Alert>
    );
}

/**
 * Hook to check if a resource is at or near its limit
 */
export function useResourceLimit(resource: keyof UsageData) {
    const usage = useSelector(selectUsage);

    if (!usage) {
        return { isLoading: true, canCreate: true, percentage: 0, isWarning: false, isExceeded: false };
    }

    const resourceUsage = usage[resource];

    if (!resourceUsage || resourceUsage.unlimited) {
        return { isLoading: false, canCreate: true, percentage: 0, isWarning: false, isExceeded: false };
    }

    const percentage = resourceUsage.limit
        ? Math.round((resourceUsage.used / resourceUsage.limit) * 100)
        : 0;

    return {
        isLoading: false,
        canCreate: percentage < 100,
        percentage,
        isWarning: percentage >= 80 && percentage < 100,
        isExceeded: percentage >= 100,
        used: resourceUsage.used,
        limit: resourceUsage.limit,
    };
}

export default LimitWarning;
