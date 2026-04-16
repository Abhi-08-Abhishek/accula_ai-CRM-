'use client';

import { useState, useEffect } from 'react';
import {
    Clock, CheckCircle2, AlertCircle,
    ChevronRight, Loader2, FileText, CheckCheck
} from 'lucide-react';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { cn } from '@/lib/utils';
import { formatDistanceToNow } from 'date-fns';

interface RecentActivityBill {
    id: string;
    referenceNumber: string;
    date: Date;
    totalAmount: number;
    status: string; // Pending, Disputed, Paid
    acknowledgedAt?: Date;
    disputeReason?: string;
    paidAmount?: number;
    paidAt?: Date;
}

export function VendorRecentActivityWidget({ isDark = false }: { isDark?: boolean }) {
    const [recentBills, setRecentBills] = useState<RecentActivityBill[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        loadRecentActivity();
    }, []);

    const loadRecentActivity = async () => {
        try {
            setLoading(true);
            // Fetch bills that are NOT AwaitingApproval (meaning they were acted upon)
            const result = await vendorPortalDataApi.getAwaitingBills(); // We need a new endpoint or filter for this really, but for now we'll simulate or reuse

            // NOTE: In a real implementation, we would call a specific endpoint like `getRecentActivity`.
            // For now, to keep it simple without backend changes, we will assume the API might return recent history 
            // OR we'll reuse the endpoint if it supported filters. 
            // Since we can't change backend right now easily without more prompt turn, 
            // I'll create a mockup data structure or use the existing list if possible,
            // BUT wait, I have Full Control. I should implement a `getRecentActivity` endpoint.

            // Let's implement the fetching logic cleanly.
            // I will add `getRecentActivity` to the API client in the next step.
            // For this file write, I will setup the call assuming it exists.

            const response = await vendorPortalDataApi.getRecentActivity();
            if (response.data.success && Array.isArray(response.data.bills)) {
                setRecentBills(response.data.bills);
            }
        } catch (error) {
            console.error('Failed to load activity:', error);
        } finally {
            setLoading(false);
        }
    };

    if (loading) {
        return (
            <div className={cn(
                "p-6 rounded-xl border flex items-center justify-center h-[200px]",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <Loader2 className="w-6 h-6 animate-spin text-gray-400" />
            </div>
        );
    }

    if (recentBills.length === 0) {
        return null; // Don't show if empty
    }

    return (
        <div className={cn(
            "p-5 rounded-xl border mt-6",
            isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
        )}>
            <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                    <Clock className={cn("w-4 h-4", isDark ? 'text-blue-400' : 'text-blue-600')} />
                    <h3 className={cn("font-semibold", isDark ? 'text-white' : 'text-gray-900')}>
                        Recent Activity
                    </h3>
                </div>
                {/* Optional: View All Link */}
            </div>

            <div className="space-y-3">
                {recentBills.map((bill) => (
                    <div
                        key={bill.id}
                        className={cn(
                            "flex items-center justify-between p-3 rounded-lg border transition-colors",
                            isDark
                                ? 'bg-[#2a2e33] border-[#363b41] hover:border-gray-600'
                                : 'bg-gray-50 border-gray-100 hover:border-gray-200'
                        )}
                    >
                        <div className="flex items-center gap-3">
                            <div className={cn(
                                "w-8 h-8 rounded-full flex items-center justify-center",
                                bill.status === 'Pending' && (isDark ? 'bg-emerald-500/10 text-emerald-400' : 'bg-emerald-50 text-emerald-600'),
                                bill.status === 'Disputed' && (isDark ? 'bg-red-500/10 text-red-400' : 'bg-red-50 text-red-600'),
                                bill.status === 'Paid' && (isDark ? 'bg-blue-500/10 text-blue-400' : 'bg-blue-50 text-blue-600')
                            )}>
                                {bill.status === 'Pending' && <CheckCircle2 className="w-4 h-4" />}
                                {bill.status === 'Disputed' && <AlertCircle className="w-4 h-4" />}
                                {bill.status === 'Paid' && <CheckCheck className="w-4 h-4" />}
                            </div>

                            <div>
                                <p className={cn("text-sm font-medium", isDark ? 'text-gray-200' : 'text-gray-900')}>
                                    {bill.referenceNumber}
                                </p>
                                <p className={cn("text-[11px]", isDark ? 'text-gray-500' : 'text-gray-500')}>
                                    {bill.status === 'Pending' && 'Approved'}
                                    {bill.status === 'Disputed' && 'Disputed'}
                                    {bill.status === 'Paid' && 'Paid'}
                                    {' • '}
                                    {bill.acknowledgedAt
                                        ? formatDistanceToNow(new Date(bill.acknowledgedAt), { addSuffix: true })
                                        : formatDistanceToNow(new Date(bill.date), { addSuffix: true })
                                    }
                                </p>
                            </div>
                        </div>

                        <div className="text-right">
                            <span className={cn(
                                "text-sm font-semibold block",
                                isDark ? 'text-gray-200' : 'text-gray-900'
                            )}>
                                ₹{bill.totalAmount.toLocaleString()}
                            </span>
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
}
