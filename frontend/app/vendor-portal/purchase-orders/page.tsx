'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { vendorPortalDataApi, vendorPortalWorkflowApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    FileText, Eye, ChevronLeft, ChevronRight, Loader2, Download,
    CheckCircle, XCircle, Filter, RefreshCcw
} from 'lucide-react';
import Link from 'next/link';
import { cn } from '@/lib/utils';
import { format } from 'date-fns';

interface PurchaseOrder {
    id: string;
    poNumber: string;
    date: string;
    expectedDate?: string;
    totalAmount: number;
    status: string;
    vendorAcceptedAt?: string;
    vendorDeclinedAt?: string;
}

export default function VendorPortalPurchaseOrdersPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrder[]>([]);
    const [page, setPage] = useState(1);
    const [totalPages, setTotalPages] = useState(1);
    const [total, setTotal] = useState(0);

    // Enhanced features
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [statusFilter, setStatusFilter] = useState('');
    const [exporting, setExporting] = useState(false);
    const [bulkProcessing, setBulkProcessing] = useState(false);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/vendor-portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) fetchPurchaseOrders();
    }, [isAuthenticated, page, statusFilter]);

    const fetchPurchaseOrders = async () => {
        setLoading(true);
        try {
            const params: any = { page, limit: 15 };
            if (statusFilter) params.status = statusFilter;
            const response = await vendorPortalDataApi.getPurchaseOrders(params);
            setPurchaseOrders(response.data.purchaseOrders);
            setTotalPages(response.data.totalPages);
            setTotal(response.data.total);
            setSelectedIds(new Set());
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load purchase orders', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    // Bulk actions
    const handleSelectAll = () => {
        if (selectedIds.size === purchaseOrders.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(purchaseOrders.map(po => po.id)));
        }
    };

    const handleSelect = (id: string) => {
        const newSelected = new Set(selectedIds);
        if (newSelected.has(id)) {
            newSelected.delete(id);
        } else {
            newSelected.add(id);
        }
        setSelectedIds(newSelected);
    };

    const handleBulkAccept = async () => {
        if (selectedIds.size === 0) return;
        setBulkProcessing(true);
        try {
            const promises = Array.from(selectedIds).map(id =>
                vendorPortalWorkflowApi.acceptPO(id).catch(() => null)
            );
            await Promise.all(promises);
            toast({ title: 'Success', description: `${selectedIds.size} POs accepted` });
            fetchPurchaseOrders();
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to accept POs', variant: 'destructive' });
        } finally {
            setBulkProcessing(false);
        }
    };

    const handleBulkDecline = async () => {
        if (selectedIds.size === 0) return;
        const reason = prompt('Enter decline reason:');
        if (!reason) return;
        setBulkProcessing(true);
        try {
            const promises = Array.from(selectedIds).map(id =>
                vendorPortalWorkflowApi.declinePO(id, reason).catch(() => null)
            );
            await Promise.all(promises);
            toast({ title: 'Success', description: `${selectedIds.size} POs declined` });
            fetchPurchaseOrders();
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to decline POs', variant: 'destructive' });
        } finally {
            setBulkProcessing(false);
        }
    };

    // CSV Export
    const handleExportCSV = () => {
        setExporting(true);
        try {
            const data = purchaseOrders.map(po => ({
                'PO Number': po.poNumber,
                'Date': format(new Date(po.date), 'yyyy-MM-dd'),
                'Expected Date': po.expectedDate ? format(new Date(po.expectedDate), 'yyyy-MM-dd') : '-',
                'Amount': po.totalAmount,
                'Status': po.status,
                'Accepted': po.vendorAcceptedAt ? 'Yes' : 'No',
            }));
            const headers = Object.keys(data[0] || {});
            const csvContent = [
                headers.join(','),
                ...data.map(row => headers.map(h => `"${(row as any)[h]}"`).join(','))
            ].join('\n');
            const blob = new Blob([csvContent], { type: 'text/csv' });
            const link = document.createElement('a');
            link.href = URL.createObjectURL(blob);
            link.download = `purchase-orders-${format(new Date(), 'yyyy-MM-dd')}.csv`;
            link.click();
            toast({ title: 'Success', description: 'CSV exported successfully' });
        } catch (err) {
            toast({ title: 'Error', description: 'Export failed', variant: 'destructive' });
        } finally {
            setExporting(false);
        }
    };

    const formatCurrency = (amount: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(amount);
    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    // Show user-friendly status labels
    const getStatusLabel = (status: string, vendorAcceptedAt?: string, vendorDeclinedAt?: string) => {
        if (vendorAcceptedAt) return 'Confirmed';
        if (vendorDeclinedAt) return 'Declined';
        if (status === 'Sent') return 'Action Required';
        if (status === 'Acknowledged') return 'Confirmed';
        if (status === 'Cancelled') return 'Declined';
        return status;
    };

    const getStatusColor = (status: string, vendorAcceptedAt?: string, vendorDeclinedAt?: string) => {
        if (vendorAcceptedAt || status === 'Acknowledged') return isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700';
        if (vendorDeclinedAt || status === 'Cancelled') return isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700';
        if (status === 'Sent') return isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700';
        if (status === 'Completed' || status === 'Closed') return isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700';
        return isDark ? 'bg-gray-500/20 text-gray-400' : 'bg-gray-100 text-gray-700';
    };

    // Pending POs that can be accepted/declined
    const pendingSelected = useMemo(() => {
        return purchaseOrders.filter(po =>
            selectedIds.has(po.id) && !po.vendorAcceptedAt && !po.vendorDeclinedAt
        ).length;
    }, [selectedIds, purchaseOrders]);

    if (authLoading || !isAuthenticated) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <VendorPortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header with actions */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Purchase Orders</h1>
                        {/* Status Filter */}
                        <select
                            value={statusFilter}
                            onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
                            className={cn("px-3 py-1.5 rounded-lg border text-sm", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300")}
                        >
                            <option value="">All Status</option>
                            <option value="Sent">Action Required</option>
                            <option value="Acknowledged">Confirmed</option>
                            <option value="Cancelled">Declined</option>
                            <option value="PartialReceived">Partial Received</option>
                            <option value="Received">Received</option>
                            <option value="Closed">Closed</option>
                        </select>
                    </div>
                    <div className="flex items-center gap-2">
                        {/* Bulk Actions */}
                        {selectedIds.size > 0 && (
                            <>
                                <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                    {selectedIds.size} selected
                                </span>
                                {pendingSelected > 0 && (
                                    <>
                                        <Button size="sm" variant="outline" onClick={handleBulkAccept} disabled={bulkProcessing}
                                            className={cn("h-8 text-green-600 border-green-300", isDark && "border-green-800")}>
                                            <CheckCircle className="w-4 h-4 mr-1" />Accept
                                        </Button>
                                        <Button size="sm" variant="outline" onClick={handleBulkDecline} disabled={bulkProcessing}
                                            className={cn("h-8 text-red-600 border-red-300", isDark && "border-red-800")}>
                                            <XCircle className="w-4 h-4 mr-1" />Decline
                                        </Button>
                                    </>
                                )}
                            </>
                        )}
                        <Button size="sm" variant="outline" onClick={handleExportCSV} disabled={exporting || purchaseOrders.length === 0}
                            className={cn("h-8", isDark && "border-[#2d3136]")}>
                            <Download className={cn("w-4 h-4 mr-1", exporting && "animate-pulse")} />Export
                        </Button>
                        <Button size="sm" variant="ghost" onClick={fetchPurchaseOrders} disabled={loading}>
                            <RefreshCcw className={cn("w-4 h-4", loading && "animate-spin")} />
                        </Button>
                        <ThemeToggle />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto">
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className={`p-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                                <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>All Purchase Orders</h2>
                                <p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{total} orders total</p>
                            </div>

                            {loading ? (
                                <div className="flex items-center justify-center py-20">
                                    <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                                </div>
                            ) : purchaseOrders.length ? (
                                <>
                                    <div className="overflow-x-auto">
                                        <table className="w-full">
                                            <thead>
                                                <tr className={`text-left text-sm border-b ${isDark ? 'text-gray-400 border-[#2d3136]' : 'text-gray-500 border-gray-100'}`}>
                                                    <th className="px-4 py-3 w-10">
                                                        <input
                                                            type="checkbox"
                                                            checked={selectedIds.size === purchaseOrders.length && purchaseOrders.length > 0}
                                                            onChange={handleSelectAll}
                                                            className="rounded border-gray-300"
                                                        />
                                                    </th>
                                                    <th className="px-4 py-3 font-medium">PO Number</th>
                                                    <th className="px-4 py-3 font-medium">Date</th>
                                                    <th className="px-4 py-3 font-medium">Expected Date</th>
                                                    <th className="px-4 py-3 font-medium text-right">Amount</th>
                                                    <th className="px-4 py-3 font-medium">Status</th>
                                                    <th className="px-4 py-3 font-medium">Actions</th>
                                                </tr>
                                            </thead>
                                            <tbody>
                                                {purchaseOrders.map((po) => (
                                                    <tr key={po.id} className={`border-b transition-colors ${isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-50 hover:bg-gray-50'}`}>
                                                        <td className="px-4 py-4">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedIds.has(po.id)}
                                                                onChange={() => handleSelect(po.id)}
                                                                className="rounded border-gray-300"
                                                            />
                                                        </td>
                                                        <td className={`px-4 py-4 text-sm ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>{po.poNumber}</td>
                                                        <td className={`px-4 py-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>{formatDate(po.date)}</td>
                                                        <td className={`px-4 py-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{po.expectedDate ? formatDate(po.expectedDate) : '-'}</td>
                                                        <td className={`px-4 py-4 text-sm text-right font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCurrency(po.totalAmount)}</td>
                                                        <td className="px-4 py-4">
                                                            <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${getStatusColor(po.status, po.vendorAcceptedAt, po.vendorDeclinedAt)}`}>
                                                                {getStatusLabel(po.status, po.vendorAcceptedAt, po.vendorDeclinedAt)}
                                                            </span>
                                                        </td>
                                                        <td className="px-4 py-4">
                                                            <div className="flex items-center gap-2">
                                                                <Link href={`/vendor-portal/purchase-orders/${po.id}`} className={`flex items-center gap-1 ${isDark ? 'text-emerald-400 hover:text-emerald-300' : 'text-emerald-600 hover:underline'}`}>
                                                                    <Eye className="w-4 h-4" /> View
                                                                </Link>
                                                                {/* Inline action buttons for pending POs */}
                                                                {!po.vendorAcceptedAt && !po.vendorDeclinedAt && po.status === 'Sent' && (
                                                                    <>
                                                                        <button
                                                                            onClick={() => {
                                                                                vendorPortalWorkflowApi.acceptPO(po.id).then(() => {
                                                                                    toast({ title: 'Success', description: `PO ${po.poNumber} accepted` });
                                                                                    fetchPurchaseOrders();
                                                                                }).catch(() => toast({ title: 'Error', description: 'Failed to accept PO', variant: 'destructive' }));
                                                                            }}
                                                                            className={cn("p-1.5 rounded-md transition-colors", isDark ? "hover:bg-green-500/20 text-green-400" : "hover:bg-green-100 text-green-600")}
                                                                            title="Accept PO"
                                                                        >
                                                                            <CheckCircle className="w-4 h-4" />
                                                                        </button>
                                                                        <button
                                                                            onClick={() => {
                                                                                const reason = prompt('Enter decline reason:');
                                                                                if (reason) {
                                                                                    vendorPortalWorkflowApi.declinePO(po.id, reason).then(() => {
                                                                                        toast({ title: 'Declined', description: `PO ${po.poNumber} declined` });
                                                                                        fetchPurchaseOrders();
                                                                                    }).catch(() => toast({ title: 'Error', description: 'Failed to decline PO', variant: 'destructive' }));
                                                                                }
                                                                            }}
                                                                            className={cn("p-1.5 rounded-md transition-colors", isDark ? "hover:bg-red-500/20 text-red-400" : "hover:bg-red-100 text-red-600")}
                                                                            title="Decline PO"
                                                                        >
                                                                            <XCircle className="w-4 h-4" />
                                                                        </button>
                                                                    </>
                                                                )}
                                                            </div>
                                                        </td>
                                                    </tr>
                                                ))}
                                            </tbody>
                                        </table>
                                    </div>

                                    {totalPages > 1 && (
                                        <div className={`flex items-center justify-between px-6 py-4 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Page {page} of {totalPages}</p>
                                            <div className="flex gap-2">
                                                <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} className={isDark ? 'border-[#3d4148]' : ''}>
                                                    <ChevronLeft className="w-4 h-4" />
                                                </Button>
                                                <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} className={isDark ? 'border-[#3d4148]' : ''}>
                                                    <ChevronRight className="w-4 h-4" />
                                                </Button>
                                            </div>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <div className="p-12 text-center">
                                    <FileText className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-300'}`} />
                                    <p className={isDark ? 'text-gray-500' : 'text-gray-500'}>No purchase orders yet</p>
                                </div>
                            )}
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
