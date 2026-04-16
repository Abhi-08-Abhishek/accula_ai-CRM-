'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { salesOrderApi } from '@/lib/api-client';
import { useToast } from '@/components/ui/use-toast';
import Link from 'next/link';
import {
    Plus, Search, RefreshCcw, MoreVertical,
    FileText, CheckCircle, ArrowRight, Loader2,
    Package, Clock, XCircle, Pause, Edit, Import, Printer
} from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

const statusConfig: Record<string, { color: string; bg: string; icon: any }> = {
    Draft: { color: 'text-gray-600', bg: 'bg-gray-100', icon: FileText },
    Confirmed: { color: 'text-blue-600', bg: 'bg-blue-100', icon: CheckCircle },
    Processing: { color: 'text-yellow-600', bg: 'bg-yellow-100', icon: Clock },
    Completed: { color: 'text-green-600', bg: 'bg-green-100', icon: CheckCircle },
    Cancelled: { color: 'text-red-600', bg: 'bg-red-100', icon: XCircle },
    OnHold: { color: 'text-orange-600', bg: 'bg-orange-100', icon: Pause },
};

const statusTabs = [
    { value: 'all', label: 'All Orders' },
    { value: 'Draft', label: 'Draft' },
    { value: 'Confirmed', label: 'Confirmed' },
    { value: 'Processing', label: 'Processing' },
    { value: 'Completed', label: 'Completed' },
];

export default function SalesOrdersPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();

    const [orders, setOrders] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [searchTerm, setSearchTerm] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [summary, setSummary] = useState<any>(null);

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany) {
            fetchOrders();
            fetchSummary();
        }
    }, [statusFilter, user, activeCompany]);

    const fetchOrders = async () => {
        try {
            setLoading(true);
            const params: any = {};
            if (statusFilter !== 'all') params.status = statusFilter;
            const res = await salesOrderApi.getAll(params);
            setOrders(res.data.data || []);
        } catch (err) {
            console.error('Failed to fetch sales orders:', err);
        } finally {
            setLoading(false);
        }
    };

    const fetchSummary = async () => {
        try {
            const res = await salesOrderApi.getSummary();
            setSummary(res.data.data);
        } catch (err) {
            console.error('Failed to fetch summary:', err);
        }
    };

    const handleConfirm = async (id: string) => {
        try {
            await salesOrderApi.confirm(id);
            fetchOrders();
        } catch (err) {
            console.error('Failed to confirm order:', err);
        }
    };

    const handleConvert = async (id: string) => {
        try {
            await salesOrderApi.convertToInvoice(id);
            fetchOrders();
        } catch (err) {
            console.error('Failed to convert to invoice:', err);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Are you sure you want to delete this sales order?')) return;
        try {
            await salesOrderApi.delete(id);
            fetchOrders();
        } catch (err) {
            console.error('Failed to delete order:', err);
        }
    };

    const handlePrint = async (id: string) => {
        try {
            const res = await salesOrderApi.download(id);
            if (res.data?.success && res.data?.downloadUrl) {
                window.open(res.data.downloadUrl, '_blank');
            } else {
                toast({
                    title: 'Error',
                    description: 'Failed to generate download URL',
                    variant: 'destructive',
                });
            }
        } catch (err) {
            console.error('Print error:', err);
            toast({
                title: 'Error',
                description: 'Failed to process print request',
                variant: 'destructive',
            });
        }
    };

    const filteredOrders = orders.filter(order =>
        order.orderNumber?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        order.customer?.name?.toLowerCase().includes(searchTerm.toLowerCase())
    );

    const formatAmount = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(amount || 0);
    };

    if (authLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Sales Orders</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={() => { fetchOrders(); fetchSummary(); }} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
                            <RefreshCcw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />Refresh
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <Button variant="ghost" size="sm" onClick={() => router.push('/import?type=sales_orders')} className={`h-8 gap-2 ${isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : ''}`}>
                            <Import className="w-4 h-4" /> Import
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <Link href="/sales-orders/new">
                            <Button size="sm" className="h-8">
                                <Plus className="w-4 h-4 mr-1.5" />New Order
                            </Button>
                        </Link>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {/* Summary Cards */}
                    {summary && (
                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
                            {Object.entries(summary.byStatus || {}).map(([status, data]: [string, any]) => {
                                const config = statusConfig[status] || statusConfig.Draft;
                                const Icon = config.icon;
                                return (
                                    <motion.div
                                        key={status}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        className={cn(
                                            "p-4 rounded-xl border",
                                            isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={cn("p-2 rounded-lg", config.bg)}>
                                                <Icon size={18} className={config.color} />
                                            </div>
                                            <div>
                                                <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-600")}>{status}</p>
                                                <p className={cn("text-lg font-bold", isDark ? "text-white" : "text-gray-900")}>
                                                    {data.count}
                                                </p>
                                            </div>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </div>
                    )}

                    {/* Filters */}
                    <div className={cn(
                        "p-4 rounded-xl border mb-6",
                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                    )}>
                        <div className="flex flex-wrap items-center gap-4">
                            {/* Status Tabs */}
                            <div className={cn("flex gap-1 p-1 rounded-lg", isDark ? "bg-[#1a1d21]" : "bg-gray-100")}>
                                {statusTabs.map(tab => (
                                    <button
                                        key={tab.value}
                                        onClick={() => setStatusFilter(tab.value)}
                                        className={cn(
                                            "px-3 py-1.5 text-sm rounded-md transition-all",
                                            statusFilter === tab.value
                                                ? isDark ? "bg-[#2d3136] shadow text-blue-400" : "bg-white shadow text-blue-600"
                                                : isDark ? "text-gray-400 hover:text-white" : "text-gray-600 hover:text-gray-900"
                                        )}
                                    >
                                        {tab.label}
                                    </button>
                                ))}
                            </div>

                            {/* Search */}
                            <div className="relative flex-1 min-w-[200px]">
                                <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                                <input
                                    type="text"
                                    placeholder="Search orders..."
                                    value={searchTerm}
                                    onChange={(e) => setSearchTerm(e.target.value)}
                                    className={cn(
                                        "w-full pl-9 pr-4 py-2 rounded-lg border text-sm",
                                        isDark
                                            ? "bg-[#1a1d21] border-[#2d3136] text-white placeholder-gray-500"
                                            : "bg-white border-gray-300 text-gray-900 placeholder-gray-500"
                                    )}
                                />
                            </div>
                        </div>
                    </div>

                    {/* Table */}
                    <div className={cn(
                        "rounded-xl border overflow-hidden",
                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                    )}>
                        {loading ? (
                            <div className="flex items-center justify-center py-20">
                                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                            </div>
                        ) : filteredOrders.length === 0 ? (
                            <div className="text-center py-20">
                                <Package size={48} className="mx-auto text-gray-400 mb-4" />
                                <p className={cn("text-lg font-medium", isDark ? "text-gray-300" : "text-gray-700")}>
                                    No sales orders found
                                </p>
                                <p className={cn("text-sm mt-1", isDark ? "text-gray-500" : "text-gray-500")}>
                                    Create your first sales order to get started
                                </p>
                                <Link href="/sales-orders/new">
                                    <Button className="mt-4"><Plus className="w-4 h-4 mr-1.5" />Create Sales Order</Button>
                                </Link>
                            </div>
                        ) : (
                            <table className="w-full">
                                <thead className={cn(
                                    "text-xs uppercase",
                                    isDark ? "bg-[#1a1d21] text-gray-400" : "bg-gray-50 text-gray-600"
                                )}>
                                    <tr>
                                        <th className="px-4 py-3 text-left">Order #</th>
                                        <th className="px-4 py-3 text-left">Customer</th>
                                        <th className="px-4 py-3 text-left">Date</th>
                                        <th className="px-4 py-3 text-left">Status</th>
                                        <th className="px-4 py-3 text-right">Total</th>
                                        <th className="px-4 py-3 text-center">Actions</th>
                                    </tr>
                                </thead>
                                <tbody className={cn("divide-y", isDark ? "divide-[#2d3136]" : "divide-gray-200")}>
                                    {filteredOrders.map((order) => {
                                        const config = statusConfig[order.status] || statusConfig.Draft;
                                        const Icon = config.icon;
                                        return (
                                            <tr
                                                key={order.id}
                                                className={cn("transition-colors", isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50")}
                                            >
                                                <td className="px-4 py-3">
                                                    <Link href={`/sales-orders/${order.id}`} className="text-blue-500 hover:underline font-medium">
                                                        {order.orderNumber}
                                                    </Link>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className={isDark ? "text-white" : "text-gray-900"}>{order.customer?.name || 'Unknown'}</p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <p className={isDark ? "text-gray-300" : "text-gray-600"}>
                                                        {order.orderDate ? format(new Date(order.orderDate), 'dd MMM yyyy') : '-'}
                                                    </p>
                                                </td>
                                                <td className="px-4 py-3">
                                                    <span className={cn("inline-flex items-center gap-1.5 px-2 py-1 rounded-full text-xs font-medium", config.bg, config.color)}>
                                                        <Icon size={12} />{order.status}
                                                    </span>
                                                </td>
                                                <td className={cn("px-4 py-3 text-right font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                    {formatAmount(order.totalAmount)}
                                                </td>
                                                <td className="px-4 py-3 text-center">
                                                    <DropdownMenu>
                                                        <DropdownMenuTrigger asChild>
                                                            <button className={cn("p-1.5 rounded-lg transition-colors", isDark ? "hover:bg-[#3d4148]" : "hover:bg-gray-100")}>
                                                                <MoreVertical size={16} />
                                                            </button>
                                                        </DropdownMenuTrigger>
                                                        <DropdownMenuContent align="end">
                                                            <DropdownMenuItem asChild>
                                                                <Link href={`/sales-orders/${order.id}`}><FileText size={14} className="mr-2" />View Details</Link>
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem onClick={() => handlePrint(order.id)}>
                                                                <Printer size={14} className="mr-2" />Print Sales Order
                                                            </DropdownMenuItem>
                                                            {order.status === 'Draft' && (
                                                                <>
                                                                    <DropdownMenuItem asChild>
                                                                        <Link href={`/sales-orders/edit/${order.id}`}><Edit size={14} className="mr-2" />Edit Order</Link>
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem onClick={() => handleConfirm(order.id)}>
                                                                        <CheckCircle size={14} className="mr-2" />Confirm Order
                                                                    </DropdownMenuItem>
                                                                    <DropdownMenuItem onClick={() => handleDelete(order.id)} className="text-red-500">
                                                                        <XCircle size={14} className="mr-2" />Delete
                                                                    </DropdownMenuItem>
                                                                </>
                                                            )}
                                                            {order.status === 'Confirmed' && (
                                                                <DropdownMenuItem onClick={() => handleConvert(order.id)}>
                                                                    <ArrowRight size={14} className="mr-2" />Convert to Invoice
                                                                </DropdownMenuItem>
                                                            )}
                                                        </DropdownMenuContent>
                                                    </DropdownMenu>
                                                </td>
                                            </tr>
                                        );
                                    })}
                                </tbody>
                            </table>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
