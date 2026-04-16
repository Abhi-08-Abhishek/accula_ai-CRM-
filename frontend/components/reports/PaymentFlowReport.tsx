"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { paymentFlowApi } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
    Card,
    CardContent,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import {
    RefreshCw,
    TrendingUp,
    TrendingDown,
    Wallet,
    CreditCard,
    Receipt,
    CheckCircle2,
    XCircle,
    Clock,
    Download,
    ArrowUpRight,
    ArrowDownRight,
    Building2,
} from "lucide-react";
import {
    LineChart,
    Line,
    BarChart,
    Bar,
    XAxis,
    YAxis,
    CartesianGrid,
    Tooltip,
    ResponsiveContainer,
    AreaChart,
    Area,
    ComposedChart,
} from "recharts";

interface PaymentFlowReportProps {
    isDark: boolean;
}

export function PaymentFlowReport({ isDark }: PaymentFlowReportProps) {
    const { activeCompany } = useAuth();
    const { toast } = useToast();

    // State for data
    const [summary, setSummary] = useState<any>(null);
    const [customerPayments, setCustomerPayments] = useState<any[]>([]);
    const [vendorPayments, setVendorPayments] = useState<any[]>([]);
    const [cashFlowData, setCashFlowData] = useState<any[]>([]);
    const [cashFlowTotals, setCashFlowTotals] = useState<any>(null);

    // Loading states
    const [summaryLoading, setSummaryLoading] = useState(false);
    const [customerLoading, setCustomerLoading] = useState(false);
    const [vendorLoading, setVendorLoading] = useState(false);
    const [cashFlowLoading, setCashFlowLoading] = useState(false);

    // Filters
    const [period, setPeriod] = useState<'daily' | 'weekly' | 'monthly'>('daily');
    const [activeSubTab, setActiveSubTab] = useState('overview');
    const [dateRange, setDateRange] = useState('30'); // Days

    // Pagination
    const [customerPage, setCustomerPage] = useState(1);
    const [vendorPage, setVendorPage] = useState(1);
    const [customerTotal, setCustomerTotal] = useState(0);
    const [vendorTotal, setVendorTotal] = useState(0);

    // Calculate date range
    const getDateRange = () => {
        const endDate = new Date().toISOString().split('T')[0];
        const startDate = new Date(Date.now() - parseInt(dateRange) * 24 * 60 * 60 * 1000).toISOString().split('T')[0];
        return { startDate, endDate };
    };

    // Fetch functions
    const loadSummary = async () => {
        if (!activeCompany) return;
        setSummaryLoading(true);
        try {
            const { startDate, endDate } = getDateRange();
            const res = await paymentFlowApi.getSummary({ startDate, endDate });
            if (res.data?.success) {
                setSummary(res.data.summary);
            }
        } catch (err) {
            console.error('Failed to load payment summary', err);
            toast({ title: 'Error', description: 'Failed to load payment summary', variant: 'destructive' });
        } finally {
            setSummaryLoading(false);
        }
    };

    const loadCustomerPayments = async (page = 1) => {
        if (!activeCompany) return;
        setCustomerLoading(true);
        try {
            const { startDate, endDate } = getDateRange();
            const res = await paymentFlowApi.getCustomerPayments({
                startDate, endDate, page, limit: 20, sortBy: 'initiatedAt', sortOrder: 'desc'
            });
            if (res.data?.success) {
                setCustomerPayments(res.data.payments || []);
                setCustomerTotal(res.data.pagination?.total || 0);
                setCustomerPage(page);
            }
        } catch (err) {
            console.error('Failed to load customer payments', err);
        } finally {
            setCustomerLoading(false);
        }
    };

    const loadVendorPayments = async (page = 1) => {
        if (!activeCompany) return;
        setVendorLoading(true);
        try {
            const { startDate, endDate } = getDateRange();
            const res = await paymentFlowApi.getVendorPayments({
                startDate, endDate, page, limit: 20, sortBy: 'paymentDate', sortOrder: 'desc'
            });
            if (res.data?.success) {
                setVendorPayments(res.data.payments || []);
                setVendorTotal(res.data.pagination?.total || 0);
                setVendorPage(page);
            }
        } catch (err) {
            console.error('Failed to load vendor payments', err);
        } finally {
            setVendorLoading(false);
        }
    };

    const loadCashFlow = async () => {
        if (!activeCompany) return;
        setCashFlowLoading(true);
        try {
            const { startDate, endDate } = getDateRange();
            const res = await paymentFlowApi.getCashFlow({ startDate, endDate, period });
            if (res.data?.success) {
                setCashFlowData(res.data.cashFlow || []);
                setCashFlowTotals(res.data.totals || null);
            }
        } catch (err) {
            console.error('Failed to load cash flow', err);
        } finally {
            setCashFlowLoading(false);
        }
    };

    const loadAllData = () => {
        loadSummary();
        loadCustomerPayments(1);
        loadVendorPayments(1);
        loadCashFlow();
    };

    // Export function
    const handleExport = async (type: 'customer-payments' | 'vendor-payments' | 'cash-flow') => {
        try {
            const { startDate, endDate } = getDateRange();
            const res = await paymentFlowApi.exportReport({ type, format: 'csv', startDate, endDate });
            // Create download
            const blob = new Blob([res.data], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${type}-report.csv`;
            a.click();
            window.URL.revokeObjectURL(url);
            toast({ title: 'Exported', description: `${type} report downloaded` });
        } catch (err) {
            toast({ title: 'Export Failed', description: 'Failed to export report', variant: 'destructive' });
        }
    };

    useEffect(() => {
        if (activeCompany) {
            loadAllData();
        }
    }, [activeCompany, dateRange, period]);

    const formatCurrency = (value: number | undefined | null) => {
        if (value === undefined || value === null || isNaN(value)) return '₹0';
        return '₹' + value.toLocaleString('en-IN', { minimumFractionDigits: 0 });
    };

    const getStatusBadge = (status: string) => {
        const statusConfig: Record<string, { color: string; icon: any }> = {
            Success: { color: 'bg-emerald-100 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
            Approved: { color: 'bg-emerald-100 text-emerald-700 border-emerald-200', icon: CheckCircle2 },
            Pending: { color: 'bg-amber-100 text-amber-700 border-amber-200', icon: Clock },
            Processing: { color: 'bg-blue-100 text-blue-700 border-blue-200', icon: RefreshCw },
            Failed: { color: 'bg-red-100 text-red-700 border-red-200', icon: XCircle },
            Rejected: { color: 'bg-red-100 text-red-700 border-red-200', icon: XCircle },
        };
        const config = statusConfig[status] || { color: 'bg-gray-100 text-gray-700 border-gray-200', icon: Clock };
        const Icon = config.icon;
        return (
            <Badge variant="outline" className={cn('gap-1', config.color)}>
                <Icon className="w-3 h-3" />
                {status}
            </Badge>
        );
    };

    const isLoading = summaryLoading || customerLoading || vendorLoading || cashFlowLoading;

    return (
        <div className="space-y-6">
            {/* Header */}
            <div className={cn(
                "p-5 rounded-xl border",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
            )}>
                <div className="flex items-center justify-between mb-4">
                    <div>
                        <h2 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
                            Payment Flow Report
                        </h2>
                        <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                            Real-time transaction tracking • Last updated: {summary?.fetchedAt ? new Date().toLocaleTimeString() : '-'}
                        </p>
                    </div>
                    <div className="flex items-center gap-3">
                        <Select value={dateRange} onValueChange={setDateRange}>
                            <SelectTrigger className={cn("w-32", isDark ? "bg-[#2d3136] border-[#3d4148]" : "")}>
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="7">Last 7 days</SelectItem>
                                <SelectItem value="30">Last 30 days</SelectItem>
                                <SelectItem value="90">Last 90 days</SelectItem>
                                <SelectItem value="365">Last year</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button variant="outline" size="sm" onClick={loadAllData} disabled={isLoading} className={isDark ? "border-[#3d4148]" : ""}>
                            <RefreshCw className={cn("w-4 h-4 mr-1.5", isLoading && "animate-spin")} />
                            Refresh
                        </Button>
                    </div>
                </div>

                {/* Summary Cards */}
                {summaryLoading ? (
                    <div className="py-12 text-center">
                        <RefreshCw className="w-8 h-8 mx-auto animate-spin text-blue-600" />
                    </div>
                ) : summary ? (
                    <div className="grid grid-cols-4 gap-4">
                        {/* Customer Payments Received */}
                        <div className={cn(
                            "p-4 rounded-xl border transition-all hover:shadow-md",
                            isDark ? "bg-emerald-500/10 border-emerald-500/20" : "bg-emerald-50 border-emerald-100"
                        )}>
                            <div className="flex items-center gap-2 mb-2">
                                <div className="p-2 rounded-lg bg-emerald-500/20">
                                    <ArrowDownRight className="w-4 h-4 text-emerald-500" />
                                </div>
                                <span className={cn("text-xs font-medium", isDark ? "text-gray-400" : "text-gray-500")}>Received</span>
                            </div>
                            <p className="text-2xl font-bold text-emerald-600">
                                {formatCurrency(summary.customerPayments?.success?.amount || 0)}
                            </p>
                            <p className={cn("text-xs mt-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                {summary.customerPayments?.success?.count || 0} payments
                            </p>
                        </div>

                        {/* Vendor Payments Made */}
                        <div className={cn(
                            "p-4 rounded-xl border transition-all hover:shadow-md",
                            isDark ? "bg-red-500/10 border-red-500/20" : "bg-red-50 border-red-100"
                        )}>
                            <div className="flex items-center gap-2 mb-2">
                                <div className="p-2 rounded-lg bg-red-500/20">
                                    <ArrowUpRight className="w-4 h-4 text-red-500" />
                                </div>
                                <span className={cn("text-xs font-medium", isDark ? "text-gray-400" : "text-gray-500")}>Paid Out</span>
                            </div>
                            <p className="text-2xl font-bold text-red-600">
                                {formatCurrency(summary.vendorPayments?.approved?.amount || summary.vendorPayments?.success?.amount || 0)}
                            </p>
                            <p className={cn("text-xs mt-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                {summary.vendorPayments?.approved?.count || summary.vendorPayments?.success?.count || 0} payments
                            </p>
                        </div>

                        {/* Net Cash Flow */}
                        <div className={cn(
                            "p-4 rounded-xl border transition-all hover:shadow-md",
                            isDark ? "bg-blue-500/10 border-blue-500/20" : "bg-blue-50 border-blue-100"
                        )}>
                            <div className="flex items-center gap-2 mb-2">
                                <div className="p-2 rounded-lg bg-blue-500/20">
                                    <Wallet className="w-4 h-4 text-blue-500" />
                                </div>
                                <span className={cn("text-xs font-medium", isDark ? "text-gray-400" : "text-gray-500")}>Net Flow</span>
                            </div>
                            <p className={cn(
                                "text-2xl font-bold",
                                (summary.cashFlow?.net || 0) >= 0 ? "text-blue-600" : "text-red-600"
                            )}>
                                {(summary.cashFlow?.net || 0) >= 0 ? '+' : ''}{formatCurrency(summary.cashFlow?.net || 0)}
                            </p>
                            <p className={cn("text-xs mt-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                In: {formatCurrency(summary.cashFlow?.inflows || 0)} | Out: {formatCurrency(summary.cashFlow?.outflows || 0)}
                            </p>
                        </div>

                        {/* Reconciliation Rate */}
                        <div className={cn(
                            "p-4 rounded-xl border transition-all hover:shadow-md",
                            isDark ? "bg-violet-500/10 border-violet-500/20" : "bg-violet-50 border-violet-100"
                        )}>
                            <div className="flex items-center gap-2 mb-2">
                                <div className="p-2 rounded-lg bg-violet-500/20">
                                    <CheckCircle2 className="w-4 h-4 text-violet-500" />
                                </div>
                                <span className={cn("text-xs font-medium", isDark ? "text-gray-400" : "text-gray-500")}>Reconciled</span>
                            </div>
                            <p className="text-2xl font-bold text-violet-600">
                                {summary.bankReconciliation?.rate || 0}%
                            </p>
                            <p className={cn("text-xs mt-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                {summary.bankReconciliation?.reconciled || 0}/{summary.bankReconciliation?.total || 0} transactions
                            </p>
                        </div>
                    </div>
                ) : (
                    <div className="py-12 text-center">
                        <Wallet className={cn("w-10 h-10 mx-auto mb-3", isDark ? "text-gray-600" : "text-gray-400")} />
                        <p className={isDark ? "text-gray-400" : "text-gray-600"}>Click Refresh to load payment data</p>
                    </div>
                )}
            </div>

            {/* Tabs for detailed reports */}
            <Tabs value={activeSubTab} onValueChange={setActiveSubTab} className="w-full">
                <TabsList className={cn("grid w-full grid-cols-4", isDark ? "bg-[#2d3136]" : "")}>
                    <TabsTrigger value="overview">Cash Flow Chart</TabsTrigger>
                    <TabsTrigger value="customer">Customer Payments</TabsTrigger>
                    <TabsTrigger value="vendor">Vendor Payments</TabsTrigger>
                    <TabsTrigger value="recent">Recent Activity</TabsTrigger>
                </TabsList>

                {/* Cash Flow Chart */}
                <TabsContent value="overview" className="mt-4">
                    <div className={cn(
                        "p-5 rounded-xl border",
                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                    )}>
                        <div className="flex items-center justify-between mb-4">
                            <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Cash Flow Over Time</h3>
                            <div className="flex items-center gap-2">
                                <Select value={period} onValueChange={(v: any) => setPeriod(v)}>
                                    <SelectTrigger className={cn("w-28", isDark ? "bg-[#2d3136] border-[#3d4148]" : "")}>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="daily">Daily</SelectItem>
                                        <SelectItem value="weekly">Weekly</SelectItem>
                                        <SelectItem value="monthly">Monthly</SelectItem>
                                    </SelectContent>
                                </Select>
                                <Button variant="outline" size="sm" onClick={() => handleExport('cash-flow')} className={isDark ? "border-[#3d4148]" : ""}>
                                    <Download className="w-4 h-4 mr-1" /> Export
                                </Button>
                            </div>
                        </div>

                        {cashFlowLoading ? (
                            <div className="h-72 flex items-center justify-center">
                                <RefreshCw className="w-8 h-8 animate-spin text-blue-600" />
                            </div>
                        ) : cashFlowData.length > 0 ? (
                            <div className="h-72">
                                <ResponsiveContainer width="100%" height="100%">
                                    <ComposedChart data={cashFlowData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                        <defs>
                                            <linearGradient id="colorInflow" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                                            </linearGradient>
                                            <linearGradient id="colorOutflow" x1="0" y1="0" x2="0" y2="1">
                                                <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3} />
                                                <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                                            </linearGradient>
                                        </defs>
                                        <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#2d3136' : '#e2e8f0'} vertical={false} />
                                        <XAxis
                                            dataKey="period"
                                            tick={{ fill: isDark ? '#9ca3af' : '#64748b', fontSize: 11 }}
                                            axisLine={false}
                                            tickLine={false}
                                            tickFormatter={(v) => period === 'monthly' ? v : v.slice(5)}
                                        />
                                        <YAxis
                                            tick={{ fill: isDark ? '#9ca3af' : '#64748b', fontSize: 11 }}
                                            tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`}
                                            axisLine={false}
                                            tickLine={false}
                                        />
                                        <Tooltip
                                            contentStyle={{
                                                backgroundColor: isDark ? '#1a1d21' : '#fff',
                                                border: isDark ? '1px solid #2d3136' : '1px solid #e2e8f0',
                                                borderRadius: '12px'
                                            }}
                                            formatter={(v: number) => [`₹${v.toLocaleString('en-IN')}`, '']}
                                        />
                                        <Bar dataKey="inflows" name="Inflows" fill="#10b981" radius={[4, 4, 0, 0]} />
                                        <Bar dataKey="outflows" name="Outflows" fill="#ef4444" radius={[4, 4, 0, 0]} />
                                        <Line type="monotone" dataKey="runningTotal" name="Running Total" stroke="#3b82f6" strokeWidth={2} dot={false} />
                                    </ComposedChart>
                                </ResponsiveContainer>
                            </div>
                        ) : (
                            <div className="h-72 flex items-center justify-center">
                                <p className={isDark ? "text-gray-400" : "text-gray-600"}>No cash flow data available</p>
                            </div>
                        )}

                        {/* Totals */}
                        {cashFlowTotals && (
                            <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                                <div className="text-center">
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Total Inflows</p>
                                    <p className="text-lg font-bold text-emerald-500">{formatCurrency(cashFlowTotals.totalInflows)}</p>
                                </div>
                                <div className="text-center">
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Total Outflows</p>
                                    <p className="text-lg font-bold text-red-500">{formatCurrency(cashFlowTotals.totalOutflows)}</p>
                                </div>
                                <div className="text-center">
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Net Cash Flow</p>
                                    <p className={cn("text-lg font-bold", cashFlowTotals.netCashFlow >= 0 ? "text-blue-600" : "text-red-600")}>
                                        {cashFlowTotals.netCashFlow >= 0 ? '+' : ''}{formatCurrency(cashFlowTotals.netCashFlow)}
                                    </p>
                                </div>
                            </div>
                        )}
                    </div>
                </TabsContent>

                {/* Customer Payments Table */}
                <TabsContent value="customer" className="mt-4">
                    <div className={cn(
                        "p-5 rounded-xl border",
                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                    )}>
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Customer Payments</h3>
                                <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>{customerTotal} payments</p>
                            </div>
                            <Button variant="outline" size="sm" onClick={() => handleExport('customer-payments')} className={isDark ? "border-[#3d4148]" : ""}>
                                <Download className="w-4 h-4 mr-1" /> Export CSV
                            </Button>
                        </div>

                        {customerLoading ? (
                            <div className="py-12 text-center"><RefreshCw className="w-8 h-8 mx-auto animate-spin text-blue-600" /></div>
                        ) : customerPayments.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow className={isDark ? "border-[#2d3136]" : ""}>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Date</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Customer</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Invoice</TableHead>
                                        <TableHead className={`text-right ${isDark ? "text-gray-400" : ""}`}>Amount</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Method</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {customerPayments.map((payment) => (
                                        <TableRow key={payment.id} className={isDark ? "border-[#2d3136]" : ""}>
                                            <TableCell className={isDark ? "text-gray-300" : ""}>
                                                {new Date(payment.initiatedAt).toLocaleDateString('en-IN')}
                                            </TableCell>
                                            <TableCell className={cn("font-medium", isDark ? "text-white" : "")}>
                                                {payment.customer?.name || 'N/A'}
                                            </TableCell>
                                            <TableCell className={isDark ? "text-gray-300" : ""}>
                                                {payment.invoice?.invoiceNumber || '-'}
                                            </TableCell>
                                            <TableCell className="text-right font-semibold text-emerald-500">
                                                {formatCurrency(payment.amount)}
                                            </TableCell>
                                            <TableCell className={isDark ? "text-gray-300" : ""}>
                                                {payment.method || payment.gateway || '-'}
                                            </TableCell>
                                            <TableCell>{getStatusBadge(payment.status)}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <div className="py-12 text-center">
                                <CreditCard className={cn("w-10 h-10 mx-auto mb-3", isDark ? "text-gray-600" : "text-gray-400")} />
                                <p className={isDark ? "text-gray-400" : "text-gray-600"}>No customer payments found</p>
                            </div>
                        )}
                    </div>
                </TabsContent>

                {/* Vendor Payments Table */}
                <TabsContent value="vendor" className="mt-4">
                    <div className={cn(
                        "p-5 rounded-xl border",
                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                    )}>
                        <div className="flex items-center justify-between mb-4">
                            <div>
                                <h3 className={cn("font-semibold", isDark ? "text-white" : "text-gray-900")}>Vendor Payments</h3>
                                <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>{vendorTotal} payments</p>
                            </div>
                            <Button variant="outline" size="sm" onClick={() => handleExport('vendor-payments')} className={isDark ? "border-[#3d4148]" : ""}>
                                <Download className="w-4 h-4 mr-1" /> Export CSV
                            </Button>
                        </div>

                        {vendorLoading ? (
                            <div className="py-12 text-center"><RefreshCw className="w-8 h-8 mx-auto animate-spin text-blue-600" /></div>
                        ) : vendorPayments.length > 0 ? (
                            <Table>
                                <TableHeader>
                                    <TableRow className={isDark ? "border-[#2d3136]" : ""}>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Date</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Vendor</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>PO #</TableHead>
                                        <TableHead className={`text-right ${isDark ? "text-gray-400" : ""}`}>Amount</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Method</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Status</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {vendorPayments.map((payment) => (
                                        <TableRow key={payment.id} className={isDark ? "border-[#2d3136]" : ""}>
                                            <TableCell className={isDark ? "text-gray-300" : ""}>
                                                {new Date(payment.paymentDate).toLocaleDateString('en-IN')}
                                            </TableCell>
                                            <TableCell className={cn("font-medium", isDark ? "text-white" : "")}>
                                                {payment.vendor?.name || payment.vendorName || 'N/A'}
                                            </TableCell>
                                            <TableCell className={isDark ? "text-gray-300" : ""}>
                                                {payment.purchaseOrder?.poNumber || '-'}
                                            </TableCell>
                                            <TableCell className="text-right font-semibold text-red-500">
                                                {formatCurrency(payment.amount)}
                                            </TableCell>
                                            <TableCell className={isDark ? "text-gray-300" : ""}>
                                                {payment.method || '-'}
                                            </TableCell>
                                            <TableCell>{getStatusBadge(payment.status)}</TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        ) : (
                            <div className="py-12 text-center">
                                <Building2 className={cn("w-10 h-10 mx-auto mb-3", isDark ? "text-gray-600" : "text-gray-400")} />
                                <p className={isDark ? "text-gray-400" : "text-gray-600"}>No vendor payments found</p>
                            </div>
                        )}
                    </div>
                </TabsContent>

                {/* Recent Activity */}
                <TabsContent value="recent" className="mt-4">
                    <div className={cn(
                        "p-5 rounded-xl border",
                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                    )}>
                        <h3 className={cn("font-semibold mb-4", isDark ? "text-white" : "text-gray-900")}>Recent Payment Activity</h3>

                        <div className="grid grid-cols-2 gap-6">
                            {/* Recent Customer Payments */}
                            <div>
                                <h4 className={cn("text-sm font-medium mb-3", isDark ? "text-gray-400" : "text-gray-500")}>
                                    Recent Received (Customers)
                                </h4>
                                <div className="space-y-2">
                                    {summary?.recentCustomerPayments?.slice(0, 5).map((p: any) => (
                                        <div key={p.id} className={cn(
                                            "flex items-center justify-between p-3 rounded-lg",
                                            isDark ? "bg-[#2d3136]" : "bg-gray-50"
                                        )}>
                                            <div>
                                                <p className={cn("text-sm font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                    {p.customer?.name || 'Unknown'}
                                                </p>
                                                <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                                    {p.invoice?.invoiceNumber || '-'} • {new Date(p.initiatedAt).toLocaleDateString()}
                                                </p>
                                            </div>
                                            <span className="text-sm font-bold text-emerald-500">+{formatCurrency(p.amount)}</span>
                                        </div>
                                    )) || <p className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-400")}>No recent payments</p>}
                                </div>
                            </div>

                            {/* Recent Vendor Payments */}
                            <div>
                                <h4 className={cn("text-sm font-medium mb-3", isDark ? "text-gray-400" : "text-gray-500")}>
                                    Recent Paid (Vendors)
                                </h4>
                                <div className="space-y-2">
                                    {summary?.recentVendorPayments?.slice(0, 5).map((p: any) => (
                                        <div key={p.id} className={cn(
                                            "flex items-center justify-between p-3 rounded-lg",
                                            isDark ? "bg-[#2d3136]" : "bg-gray-50"
                                        )}>
                                            <div>
                                                <p className={cn("text-sm font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                    {p.vendor?.name || 'Unknown'}
                                                </p>
                                                <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                                    {p.purchaseOrder?.poNumber || '-'} • {new Date(p.paymentDate).toLocaleDateString()}
                                                </p>
                                            </div>
                                            <span className="text-sm font-bold text-red-500">-{formatCurrency(p.amount)}</span>
                                        </div>
                                    )) || <p className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-400")}>No recent payments</p>}
                                </div>
                            </div>
                        </div>
                    </div>
                </TabsContent>
            </Tabs>
        </div>
    );
}

export default PaymentFlowReport;
