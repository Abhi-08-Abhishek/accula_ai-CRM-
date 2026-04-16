'use client';

// PHASE 2: Re-enable logistics
// Set this to true to show the actual shipments page
const SHIPMENTS_ENABLED = false;

// ============================================================================
// PHASE 2 RESTORATION: When re-enabling, set SHIPMENTS_ENABLED = true above
// The original code is preserved below and will render when enabled
// ============================================================================

import { useState, useEffect, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { portalDataApi } from '@/lib/portal-api';;
import { UnderConstruction } from '@/components/under-construction';
import {
    Truck, Package, MapPin, CheckCircle2, Clock,
    ChevronLeft, ChevronRight, Eye, Calendar, Search,
    Navigation, TrendingUp, BarChart3, Filter, ExternalLink,
    Loader2, XCircle, CircleDot
} from 'lucide-react';
import Link from 'next/link';
import { format, formatDistanceToNow } from 'date-fns';
import { cn } from '@/lib/utils';

interface Shipment {
    id: string;
    shipmentNumber: string;
    trackingNumber?: string;
    status: string;
    destCity?: string;
    destState?: string;
    estimatedDelivery?: string;
    actualDelivery?: string;
    carrier?: { name: string };
    salesOrder?: { orderNumber: string };
    totalBoxes?: number;
    declaredWeight?: number;
    createdAt: string;
}

interface ShipmentSummary {
    total: number;
    pending: number;
    inTransit: number;
    delivered: number;
    failed: number;
}

// Progress step component
function ProgressStep({ active, completed, label }: { active?: boolean; completed?: boolean; label: string }) {
    return (
        <div className="flex flex-col items-center">
            <div className={cn(
                "w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium transition-all",
                completed ? "bg-emerald-500 text-white" :
                    active ? "bg-blue-500 text-white ring-4 ring-blue-500/20" :
                        "bg-gray-200 dark:bg-gray-700 text-gray-400 dark:text-gray-500"
            )}>
                {completed ? <CheckCircle2 className="w-3.5 h-3.5" /> : <CircleDot className="w-3 h-3" />}
            </div>
            <span className={cn(
                "text-[10px] mt-1 whitespace-nowrap",
                completed || active ? "text-gray-700 dark:text-gray-300 font-medium" : "text-gray-400 dark:text-gray-500"
            )}>{label}</span>
        </div>
    );
}

// Progress line
function ProgressLine({ completed }: { completed?: boolean }) {
    return (
        <div className={cn(
            "flex-1 h-0.5 mx-1 rounded-full transition-all",
            completed ? "bg-emerald-500" : "bg-gray-200 dark:bg-gray-700"
        )} />
    );
}

export default function PortalShipmentsPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [shipments, setShipments] = useState<Shipment[]>([]);
    const [total, setTotal] = useState(0);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [statusFilter, setStatusFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [summary, setSummary] = useState<ShipmentSummary>({ total: 0, pending: 0, inTransit: 0, delivered: 0, failed: 0 });

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated && SHIPMENTS_ENABLED) {
            fetchShipments();
            fetchSummary();
        }
    }, [isAuthenticated, page, statusFilter]);

    const fetchSummary = async () => {
        try {
            const res = await portalDataApi.getShipmentsSummary?.();
            if (res?.data?.success) {
                setSummary(res.data.data);
            }
        } catch (err) {
            // Summary endpoint may not be available - silently ignore
        }
    };

    const fetchShipments = async () => {
        setLoading(true);
        try {
            const params: any = { page, limit: 15 };
            if (statusFilter !== 'all') params.status = statusFilter;
            if (searchQuery) params.search = searchQuery;
            if (dateFrom) params.startDate = dateFrom;
            if (dateTo) params.endDate = dateTo;

            const res = await portalDataApi.getShipments(params);
            if (res.data.success) {
                setShipments(res.data.data || []);
                setTotal(res.data.pagination?.total || 0);
                setTotalPages(res.data.pagination?.totalPages || 1);

                if (!summary.total && res.data.counts) {
                    setSummary(res.data.counts);
                }
            }
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load shipments', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (date: string) => format(new Date(date), 'dd MMM yyyy');
    const formatRelative = (date: string) => formatDistanceToNow(new Date(date), { addSuffix: true });

    const getStatusInfo = (status: string) => {
        const info: Record<string, { color: string; icon: any; label: string }> = {
            Draft: { color: isDark ? 'bg-gray-500/20 text-gray-400' : 'bg-gray-100 text-gray-700', icon: CircleDot, label: 'Draft' },
            Pending: { color: isDark ? 'bg-yellow-500/20 text-yellow-400' : 'bg-yellow-100 text-yellow-700', icon: Clock, label: 'Pending' },
            PickedUp: { color: isDark ? 'bg-indigo-500/20 text-indigo-400' : 'bg-indigo-100 text-indigo-700', icon: Package, label: 'Picked Up' },
            InTransit: { color: isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-700', icon: Truck, label: 'In Transit' },
            OutForDelivery: { color: isDark ? 'bg-orange-500/20 text-orange-400' : 'bg-orange-100 text-orange-700', icon: MapPin, label: 'Out for Delivery' },
            Delivered: { color: isDark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-100 text-emerald-700', icon: CheckCircle2, label: 'Delivered' },
            Failed: { color: isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700', icon: XCircle, label: 'Failed' },
        };
        return info[status] || info.Draft;
    };

    const getShipmentProgress = (status: string) => {
        const steps = ['Pending', 'PickedUp', 'InTransit', 'OutForDelivery', 'Delivered'];
        const idx = steps.indexOf(status);
        return { currentStep: Math.max(0, idx), steps };
    };

    const deliveryRate = summary.total > 0 ? Math.round((summary.delivered / summary.total) * 100) : 0;

    if (authLoading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!isAuthenticated) return null;

    const statusTabs = [
        { key: 'all', label: 'All', count: summary.total },
        { key: 'Pending', label: 'Pending', count: summary.pending },
        { key: 'InTransit', label: 'In Transit', count: summary.inTransit },
        { key: 'Delivered', label: 'Delivered', count: summary.delivered },
        { key: 'Failed', label: 'Failed', count: summary.failed },
    ];

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-3">
                        <div className={cn("p-2 rounded-lg", isDark ? "bg-purple-500/10" : "bg-purple-50")}>
                            <Package className={cn("w-5 h-5", isDark ? "text-purple-400" : "text-purple-600")} />
                        </div>
                        <div>
                            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>My Shipments</h1>
                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Track your orders and deliveries</p>
                        </div>
                    </div>
                    <ThemeToggle />
                </header>

                {/* PHASE 2: Change SHIPMENTS_ENABLED to true to show actual content */}
                {!SHIPMENTS_ENABLED ? (
                    <UnderConstruction
                        title="Shipments Tracking"
                        description="The Shipments tracking feature is currently being developed. Track your orders soon!"
                        icon={<Package className={`w-10 h-10 ${isDark ? 'text-yellow-400' : 'text-yellow-600'}`} />}
                        dashboardPath="/portal/dashboard"
                    />
                ) : (
                    <main className="flex-1 overflow-y-auto p-6">
                        {/* 
                         * ============================================================
                         * PHASE 2 ORIGINAL CODE - SHIPMENTS LIST UI
                         * ============================================================
                         * When SHIPMENTS_ENABLED = true, this section renders:
                         * - Stats Grid (Total, Pending, In Transit, Delivered, Failed)
                         * - Delivery Rate Progress Bar
                         * - Search & Filters (search, date range, status tabs)
                         * - Shipment Cards with progress trackers
                         * - Pagination
                         * 
                         * The full implementation uses:
                         * - fetchShipments() to load data from portalDataApi.getShipments()
                         * - fetchSummary() to load stats from portalDataApi.getShipmentsSummary()
                         * - getStatusInfo() for status colors/icons
                         * - getShipmentProgress() for progress tracker
                         * - ProgressStep and ProgressLine components (defined above)
                         * 
                         * NOTE: All imports, interfaces, hooks, and helper functions 
                         * are already preserved above. Only the JSX rendering needs 
                         * to be restored from backup or rewritten.
                         * ============================================================
                         */}
                        <div className="max-w-6xl mx-auto space-y-5">
                            {loading ? (
                                <div className="flex items-center justify-center py-20">
                                    <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
                                </div>
                            ) : (
                                <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>
                                    Full shipments UI will render here when backend routes are enabled.
                                </p>
                            )}
                        </div>
                    </main>
                )}
            </div>
        </div>
    );
}
