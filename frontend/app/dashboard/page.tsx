"use client";

import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { CompanySwitcher } from "@/components/company-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { DailyDigestButton } from "@/components/daily-digest-button";
import { dashboardApi } from "@/lib/api-client";
import { useToast } from "@/components/ui/use-toast";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { fetchTodayDigest, sendBulkReminders } from "@/store/slices/digestSlice";
import { fetchDashboardData, fetchTransactions, uploadStatement } from "@/store/slices/transactionSlice";
import { fetchInvoices } from "@/store/slices/invoiceSlice";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  TrendingUp, TrendingDown, FileText, RefreshCw, ChevronRight, Plus, Clock, CheckCircle,
  Building2, Receipt, Wallet, BarChart3, PieChart as PieChartIcon,
  Users, Truck, FileCheck, Settings, Eye, EyeOff, GripVertical
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area, PieChart, Pie, Cell,
  CartesianGrid, XAxis, YAxis, Tooltip,
} from "recharts";
import { motion, Reorder, AnimatePresence } from "framer-motion";
import {
  BankAccountWidget,
  OverdueAlertsWidget,
  LowStockWidget,
  TimeTrackingWidget,
  ActivityLogWidget,
  DashboardMetricsGrid,
  AIBusinessInsights,
  FinancialHealthGauge,
  DateRangeSelector,
  getDateRangeFromOption,
  NotificationBell,
  GoalTrackingWidget,
  CashFlowForecast,
  UpcomingPaymentsCalendar,
  KeyboardShortcutsHelp
} from "@/components/dashboard";
import { useKeyboardShortcuts } from "@/hooks/useKeyboardShortcuts";
import type { DateRangeOption } from "@/components/dashboard";

const formatINR = (v: number) => `₹${Number(v || 0).toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const formatCompact = (v: number) => {
  if (v >= 10000000) return `₹${(v / 10000000).toFixed(2)} Cr`;
  if (v >= 100000) return `₹${(v / 100000).toFixed(2)} L`;
  // For thousands, simpler to show exact or 1 decimal if very large, but user wants precision for 2950
  // Let's show full number for anything under 1 Lakh for better clarity
  return formatINR(v);
};

export default function DashboardPage() {
  const { user, activeCompany, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const { toast } = useToast();
  const dispatch = useAppDispatch();
  const { dashboardData, transactions, loading: dashLoading } = useAppSelector((state) => state.transactions);
  const { invoices, loading: invLoading } = useAppSelector((state) => state.invoices);
  const { todayDigest, loading: digestLoading } = useAppSelector((state) => state.digest);

  const [dashboardSummary, setDashboardSummary] = useState<any>(null);
  const [summaryLoading, setSummaryLoading] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [dateRange, setDateRange] = useState<DateRangeOption>("thisMonth");

  // Customization state
  const [isCustomizing, setIsCustomizing] = useState(false);
  const [layout, setLayout] = useState([
    { id: 'hero', visible: true, title: 'AI Insights & Health' },
    { id: 'kpi', visible: true, title: 'Key Metrics' },
    { id: 'secondary', visible: true, title: 'Receivables & Invoice Status' },
    { id: 'cashflow', visible: true, title: 'Cash Flow Analysis' },
    { id: 'row4', visible: true, title: 'Invoices, Payables & Goals' },
    { id: 'row5', visible: true, title: 'Accounts & Alerts' },
    { id: 'row6', visible: true, title: 'Payments & Activity' },
  ]);

  // Keyboard shortcuts
  const { shortcuts, showHelp, setShowHelp } = useKeyboardShortcuts(true);

  const loading = dashLoading || invLoading || summaryLoading;

  useEffect(() => {
    // Load layout from localStorage if available
    const savedLayout = localStorage.getItem('dashboard_layout');
    if (savedLayout) {
      try {
        setLayout(JSON.parse(savedLayout));
      } catch (e) {
        console.error("Failed to parse saved layout");
      }
    }
  }, []);

  const saveLayout = (newLayout: typeof layout) => {
    setLayout(newLayout);
    localStorage.setItem('dashboard_layout', JSON.stringify(newLayout));
  };

  const toggleVisibility = (id: string) => {
    const newLayout = layout.map(row =>
      row.id === id ? { ...row, visible: !row.visible } : row
    );
    saveLayout(newLayout);
  };

  useEffect(() => {
    if (!authLoading && !user) router.push("/login");
  }, [user, authLoading, router]);

  useEffect(() => {
    if (user && !authLoading && activeCompany) {
      const { startDate, endDate } = getDateRangeFromOption(dateRange);
      fetchAll(startDate, endDate);
      dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId: user.id }));
    }
  }, [user, activeCompany, authLoading, dateRange, dispatch]);

  const fetchAll = async (start?: Date, end?: Date) => {
    dispatch(fetchDashboardData({}));
    dispatch(fetchTransactions({}));
    dispatch(fetchInvoices({}));

    // If no dates provided (e.g. from manual refresh), use current range
    if (!start || !end) {
      const { startDate, endDate } = getDateRangeFromOption(dateRange);
      fetchDashboardSummary(startDate, endDate);
    } else {
      fetchDashboardSummary(start, end);
    }
  };

  const fetchDashboardSummary = async (start?: Date, end?: Date) => {
    setSummaryLoading(true);
    try {
      const params: any = {};
      if (start) params.from = start.toISOString();
      if (end) params.to = end.toISOString();

      const res = await dashboardApi.getSummary(params);
      setDashboardSummary(res.data?.data || null);
    } catch (err) {
      console.error("Dashboard summary error:", err);
    } finally {
      setSummaryLoading(false);
    }
  };

  const handleRecommendationAction = async (action: string) => {
    if (!activeCompany?.id) return;
    setActionLoading(action);

    try {
      if (action === 'send_reminders') {
        const result = await dispatch(sendBulkReminders(activeCompany.id)).unwrap();
        toast({ title: "Success", description: `✅ Sent ${result.sent} reminders!` });
        dispatch(fetchTodayDigest({ companyId: activeCompany.id, userId: user?.id || '' }));
      } else if (action === 'follow_up') {
        toast({ title: "Info", description: "Please review pending payments in Invoices." });
        router.push('/invoices?status=Unpaid');
      }
    } catch (err: any) {
      toast({ title: "Error", description: err || "Action failed", variant: "destructive" });
    } finally {
      setActionLoading(null);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      await dispatch(uploadStatement(file)).unwrap();
      toast({ title: "Success", description: "Bank statement processed!" });
    } catch (error: any) {
      toast({ title: "Error", description: error.response?.data?.message || "Upload failed", variant: "destructive" });
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  };

  // AR Aging chart data
  const arAgingData = useMemo(() => {
    if (!dashboardSummary?.arAging) return [];
    const colors = ['#10b981', '#3b82f6', '#f59e0b', '#f97316', '#ef4444'];
    return [
      { name: 'Current', value: dashboardSummary.arAging.current || 0, color: colors[0] },
      { name: '1-30 Days', value: dashboardSummary.arAging['1-30'] || 0, color: colors[1] },
      { name: '31-60 Days', value: dashboardSummary.arAging['31-60'] || 0, color: colors[2] },
      { name: '61-90 Days', value: dashboardSummary.arAging['61-90'] || 0, color: colors[3] },
      { name: '90+ Days', value: dashboardSummary.arAging['90+'] || 0, color: colors[4] },
    ].filter(d => d.value > 0);
  }, [dashboardSummary]);

  // Monthly data from transactions
  const monthlyData = useMemo(() => {
    if (transactions && transactions.length > 0) {
      const months: Record<string, { income: number; expense: number }> = {};
      const now = new Date();
      for (let i = 5; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
        const key = d.toLocaleString('en-US', { month: 'short' });
        months[key] = { income: 0, expense: 0 };
      }
      const currentMonthKey = now.toLocaleString('en-US', { month: 'short' });
      for (const t of transactions) {
        let targetMonth = currentMonthKey;
        if (t.date) {
          const txDate = new Date(t.date);
          if (!isNaN(txDate.getTime())) {
            const txMonth = txDate.toLocaleString('en-US', { month: 'short' });
            if (months[txMonth]) targetMonth = txMonth;
          }
        }
        if (months[targetMonth]) {
          const amt = Number(t.amount || 0);
          if (t.type === 'credit') months[targetMonth].income += amt;
          else months[targetMonth].expense += amt;
        }
      }
      return Object.keys(months).map(m => ({ month: m, income: months[m].income, expense: months[m].expense }));
    }
    return dashboardData?.monthlySummary || [];
  }, [transactions, dashboardData]);

  // Invoice status for donut
  const invoiceStatusData = useMemo(() => {
    if (!dashboardSummary?.invoiceStatus) return [];
    const colors: Record<string, string> = {
      draft: '#6b7280',
      sent: '#3b82f6',
      unpaid: '#f97316', // orange for unpaid
      partial: '#f59e0b',
      paid: '#10b981',
      overdue: '#ef4444'
    };
    return Object.entries(dashboardSummary.invoiceStatus)
      .filter(([, v]) => (v as number) > 0)
      .map(([k, v]) => ({ name: k.charAt(0).toUpperCase() + k.slice(1), value: v as number, color: colors[k] || '#8b5cf6' }));
  }, [dashboardSummary]);

  if (authLoading || (loading && activeCompany && !dashboardSummary)) {
    return (
      <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
          <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading dashboard...</p>
        </div>
      </div>
    );
  }

  if (!user) return null;

  return (
    <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className={`h-16 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center gap-4">
            {/* Company Branding */}
            <div className="flex items-center gap-3">
              {activeCompany?.logo ? (
                <img
                  src={activeCompany.logo}
                  alt={activeCompany.name}
                  className="w-8 h-8 rounded-lg object-cover border border-gray-200 dark:border-gray-700"
                />
              ) : (
                <div className={`w-8 h-8 rounded-lg flex items-center justify-center text-sm font-bold ${isDark ? 'bg-blue-600 text-white' : 'bg-blue-100 text-blue-600'}`}>
                  {activeCompany?.name?.charAt(0) || 'A'}
                </div>
              )}
              <div className="hidden sm:block">
                <h1 className={`text-sm font-semibold leading-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>
                  {activeCompany?.name || 'Dashboard'}
                </h1>
                <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                  Welcome, {user?.name || 'User'}
                </span>
              </div>
            </div>
            {/* Last Updated */}
            <div className={`hidden md:flex items-center gap-1.5 px-2 py-1 rounded-md text-xs ${isDark ? 'bg-[#2d3136] text-gray-400' : 'bg-gray-100 text-gray-500'}`}>
              <Clock className="w-3 h-3" />
              <span>Updated {new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}</span>
            </div>
          </div>
          <div className="flex items-center gap-2 sm:gap-3">
            <DateRangeSelector value={dateRange} onChange={setDateRange} />
            <DailyDigestButton />
            <Button variant="ghost" size="sm" onClick={() => fetchAll()} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              <span className="hidden sm:inline ml-1.5">Refresh</span>
            </Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <NotificationBell isDark={isDark} />
            <ThemeToggle /><CompanySwitcher />
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {!activeCompany ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                <p className={`mb-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Select or create a company</p>
                <Button onClick={() => router.push("/companies/new")}>Create Company</Button>
              </div>
            </div>
          ) : (
            <div className="space-y-6 max-w-7xl mx-auto">

              {/* AI Insights & Financial Health - Hero Section */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2">
                  <AIBusinessInsights
                    digest={todayDigest}
                    isDark={isDark}
                    loading={summaryLoading || digestLoading}
                  />
                </div>
                <div className="lg:col-span-1">
                  <FinancialHealthGauge
                    score={dashboardSummary?.healthScore || 75}
                    isDark={isDark}
                    loading={summaryLoading}
                    liquidity={dashboardSummary?.liquidity || "Healthy"}
                    invoicing={dashboardSummary?.invoicing || "Optimum"}
                  />
                </div>
              </div>

              {/* KPI Metrics Grid */}
              <DashboardMetricsGrid
                isDark={isDark}
                loading={summaryLoading}
                metrics={[
                  {
                    label: "Total Revenue",
                    value: dashboardSummary?.totalRevenue || 0,
                    trend: dashboardSummary?.revenueTrend || 0,
                    icon: TrendingUp,
                    color: "blue"
                  },
                  {
                    label: "Total Expenses",
                    value: dashboardSummary?.totalExpenses || 0,
                    trend: dashboardSummary?.expenseTrend || 0,
                    icon: TrendingDown,
                    color: "purple"
                  },
                  {
                    label: "Net Profit",
                    value: (dashboardSummary?.totalRevenue || 0) - (dashboardSummary?.totalExpenses || 0),
                    trend: dashboardSummary?.profitTrend || 0,
                    icon: Wallet,
                    color: "emerald"
                  },
                  {
                    label: "Outstanding",
                    value: dashboardSummary?.receivables?.total || 0,
                    trend: dashboardSummary?.outstandingTrend || 0,
                    icon: Receipt,
                    color: "amber"
                  }
                ]}
              />


              {/* Row 2: AR Aging + Invoice Status + Quick Actions - Mobile responsive */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* AR Aging Chart - Modern Donut */}
                <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Receivables Aging</h3>
                  {arAgingData.length > 0 ? (
                    <div className="relative">
                      <ResponsiveContainer width="100%" height={140}>
                        <PieChart>
                          <defs>
                            {arAgingData.map((entry, i) => (
                              <linearGradient key={i} id={`gradient-ar-${i}`} x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                                <stop offset="100%" stopColor={entry.color} stopOpacity={0.7} />
                              </linearGradient>
                            ))}
                          </defs>
                          <Pie
                            data={arAgingData}
                            cx="50%"
                            cy="60%"
                            startAngle={180}
                            endAngle={0}
                            innerRadius={45}
                            outerRadius={65}
                            paddingAngle={3}
                            dataKey="value"
                            onClick={(data) => router.push(`/invoices?aging=${encodeURIComponent(data.name)}`)}
                            className="cursor-pointer"
                          >
                            {arAgingData.map((entry, i) => (
                              <Cell key={i} fill={`url(#gradient-ar-${i})`} stroke="none" />
                            ))}
                          </Pie>
                          <Tooltip
                            formatter={(v: number) => [formatCompact(v), '']}
                            contentStyle={{ backgroundColor: isDark ? '#232629' : '#fff', border: 'none', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }}
                          />
                        </PieChart>
                      </ResponsiveContainer>
                      {/* Center Total */}
                      <div className="absolute left-1/2 top-[70%] -translate-x-1/2 -translate-y-1/2 text-center">
                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total</p>
                        <p className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCompact(dashboardSummary?.receivables?.total || 0)}</p>
                      </div>
                      {/* Legend */}
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-center mt-2">
                        {arAgingData.map((d, i) => (
                          <div key={i} className="flex items-center gap-1">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }}></div>
                            <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{d.name}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className={`flex flex-col items-center justify-center h-32 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                      <BarChart3 className="w-8 h-8 mb-2 opacity-50" />
                      <p className="text-xs">No outstanding receivables</p>
                    </div>
                  )}
                </div>

                {/* Invoice Status Donut - Modern */}
                <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Invoice Status</h3>
                  {invoiceStatusData.length > 0 ? (
                    <div className="relative">
                      <ResponsiveContainer width="100%" height={120}>
                        <PieChart>
                          <defs>
                            {invoiceStatusData.map((entry, i) => (
                              <linearGradient key={i} id={`gradient-inv-${i}`} x1="0" y1="0" x2="1" y2="1">
                                <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                                <stop offset="100%" stopColor={entry.color} stopOpacity={0.6} />
                              </linearGradient>
                            ))}
                          </defs>
                          <Pie data={invoiceStatusData} cx="50%" cy="50%" innerRadius={35} outerRadius={50} paddingAngle={3} dataKey="value" onClick={(data) => router.push(`/invoices?status=${data.name.toLowerCase()}`)} className="cursor-pointer">
                            {invoiceStatusData.map((entry, i) => <Cell key={i} fill={`url(#gradient-inv-${i})`} stroke="none" />)}
                          </Pie>
                          <Tooltip formatter={(v: number) => [v, '']} contentStyle={{ backgroundColor: isDark ? '#232629' : '#fff', border: 'none', borderRadius: '8px', boxShadow: '0 4px 12px rgba(0,0,0,0.15)' }} />
                        </PieChart>
                      </ResponsiveContainer>
                      {/* Center Total */}
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 text-center pointer-events-none">
                        <p className={`text-lg font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{invoiceStatusData.reduce((sum, d) => sum + d.value, 0)}</p>
                        <p className={`text-[10px] ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total</p>
                      </div>
                      <div className="flex flex-wrap gap-x-3 gap-y-1 justify-center mt-2">
                        {invoiceStatusData.map((d, i) => (
                          <div key={i} className="flex items-center gap-1">
                            <div className="w-2 h-2 rounded-full" style={{ backgroundColor: d.color }}></div>
                            <span className={`text-[10px] ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>{d.name}: {d.value}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <div className={`flex flex-col items-center justify-center h-32 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                      <PieChartIcon className="w-8 h-8 mb-2 opacity-50" />
                      <p className="text-xs">No invoices created yet</p>
                    </div>
                  )}
                </div>

                {/* Quick Create */}
                <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Quick Create</h3>
                  <div className="grid grid-cols-2 gap-2">
                    {[
                      { label: 'Invoice', icon: Receipt, href: '/invoices/new', color: 'blue' },
                      { label: 'Estimate', icon: FileCheck, href: '/estimates/new', color: 'blue' },
                      { label: 'Bill', icon: FileText, href: '/bills/new', color: 'purple' },
                      { label: 'PO', icon: Truck, href: '/purchase-orders/new', color: 'orange' },
                      { label: 'Customer', icon: Users, href: '/customers', color: 'emerald' },
                      { label: 'Product', icon: Plus, href: '/products', color: 'violet' },
                    ].map((action, i) => (
                      <Button key={i} variant="outline" size="sm" className={`h-auto py-2 justify-start ${isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : ''}`} onClick={() => router.push(action.href)}>
                        <action.icon className={`w-4 h-4 mr-2 text-${action.color}-500`} />{action.label}
                      </Button>
                    ))}
                  </div>
                </div>
              </div>

              {/* AI Cash Flow Forecast - Full Width */}
              <CashFlowForecast isDark={isDark} historicalData={monthlyData} />

              {/* Row 4: Recent Invoices + Top Vendors + Goals - Mobile responsive */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* Recent Invoices */}
                <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Recent Invoices</h3>
                    <Button variant="ghost" size="sm" onClick={() => router.push('/invoices')} className={`text-xs ${isDark ? 'text-blue-400' : 'text-blue-600'}`}>View All <ChevronRight className="w-3 h-3 ml-1" /></Button>
                  </div>
                  {dashboardSummary?.recentInvoices?.length > 0 ? (
                    <div className="space-y-2">
                      {dashboardSummary.recentInvoices.slice(0, 4).map((inv: any) => (
                        <div key={inv.id} onClick={() => router.push(`/invoices/${inv.id}`)} className={`flex items-center justify-between p-3 rounded-lg cursor-pointer transition-colors ${isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-50'}`}>
                          <div className="flex items-center gap-3">
                            <div className={`p-2 rounded-lg ${inv.status === 'Paid' ? 'bg-emerald-500/20' : 'bg-amber-500/20'}`}>
                              {inv.status === 'Paid' ? <CheckCircle className="w-4 h-4 text-emerald-500" /> : <Clock className="w-4 h-4 text-amber-500" />}
                            </div>
                            <div>
                              <p className={`text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{inv.invoiceNumber}</p>
                              <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{inv.customer}</p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className={`text-sm font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatINR(inv.total)}</p>
                            <Badge variant="outline" className={`text-xs ${inv.status === 'Paid' ? 'text-emerald-500 border-emerald-500/30' : 'text-amber-500 border-amber-500/30'}`}>{inv.status}</Badge>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className={`text-center py-8 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                      <FileText className="w-8 h-8 mx-auto mb-2" /><p className="text-sm">No invoices yet</p>
                      <Button size="sm" className="mt-3" onClick={() => router.push('/invoices/new')}><Plus className="w-3 h-3 mr-1" />Create Invoice</Button>
                    </div>
                  )}
                </div>

                {/* Top Vendors by Payables */}
                <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <div className="flex items-center justify-between mb-4">
                    <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Top Payables</h3>
                    <Button variant="ghost" size="sm" onClick={() => router.push('/vendors')} className={`text-xs ${isDark ? 'text-purple-400' : 'text-purple-600'}`}>View All</Button>
                  </div>
                  {dashboardSummary?.topVendors?.length > 0 ? (
                    <div className="space-y-3">
                      {dashboardSummary.topVendors.map((v: any, i: number) => (
                        <div key={i} className={`flex items-center justify-between p-2 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                          <div className="flex items-center gap-2">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-medium ${isDark ? 'bg-purple-500/20 text-purple-400' : 'bg-purple-100 text-purple-600'}`}>{v.name?.charAt(0)}</div>
                            <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{v.name}</span>
                          </div>
                          <span className={`text-sm font-medium text-purple-500`}>{formatCompact(v.amount)}</span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className={`text-center py-8 ${isDark ? 'text-gray-600' : 'text-gray-400'}`}><Truck className="w-8 h-8 mx-auto mb-2" /><p className="text-sm">No outstanding payables</p></div>
                  )}
                </div>

                {/* Goals & Targets Widget */}
                <GoalTrackingWidget
                  isDark={isDark}
                  dashboardData={{
                    totalRevenue: dashboardSummary?.profitLoss?.income || 0,
                    totalInvoices: dashboardSummary?.counts?.invoices || 0,
                    totalCustomers: dashboardSummary?.topCustomers?.length || 0,
                    totalCollections: dashboardSummary?.totalCollections || 0
                  }}
                />
              </div>

              {/* Row 5: Bank Accounts + Overdue Alerts + Low Stock */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                <BankAccountWidget
                  isDark={isDark}
                  companyId={activeCompany?.id}
                  onSyncComplete={() => fetchAll()}
                />
                <UpcomingPaymentsCalendar isDark={isDark} />
                {/* <OverdueAlertsWidget isDark={isDark}*/}
                <LowStockWidget isDark={isDark} />
              </div>

              {/* Row 6: Upcoming Payments + Time Tracking + Activity Log */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {/* <UpcomingPaymentsCalendar isDark={isDark} />}
                {/* <TimeTrackingWidget isDark={isDark} /> */}
                {/* <ActivityLogWidget isDark={isDark} /> */}
              </div>
            </div>
          )}
        </main>
      </div>
      <KeyboardShortcutsHelp
        isOpen={showHelp}
        onClose={() => setShowHelp(false)}
        shortcuts={shortcuts}
        isDark={isDark}
      />
      <ChatWidget />
    </div>
  );
}

