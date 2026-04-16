"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { usePermissions } from "@/hooks/usePermissions";
import CanDisable from "@/components/CanDisable";
import { useRouter } from "next/navigation";
import { Sidebar } from "@/components/sidebar";
import { CompanySwitcher } from "@/components/company-switcher";
import { ThemeToggle } from "@/components/theme-toggle";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
// New modular components
import { ReportSidebar } from '@/components/reports/ReportSidebar';
import { SummaryStatsGrid } from '@/components/reports/SummaryStatsGrid';
import { AIAnalysisPanel } from '@/components/reports/AIAnalysisPanel';
import { PaymentFlowReport } from '@/components/reports/PaymentFlowReport';
//import { ReportingSettings } from '@/components/reports/ReportingSettings';
import { CFOBenchmarkReport } from '@/components/reports/CFOBenchmarkReport';
import {
  fetchForecast, fetchProfitLoss, fetchBalanceSheet, fetchTrialBalance, fetchReportHistory,
  fetchLedger, downloadLedgerPDF, emailLedgerPDF, exportAllReports, emailAllReports, downloadHistoryReport,
  exportARAging, exportAPAging, exportSalesByItem, exportSalesByCustomer
} from "@/store/slices/reportSlice";
import { fetchGSTReports, generateGSTR1, fetchGSTAnalytics, downloadGSTReport, deleteGSTReport } from "@/store/slices/gstSlice";
import { useToast } from "@/components/ui/use-toast";
import { reportApi, dashboardApi, customerInsightApi, vendorApi, vendorInsightApi } from "@/lib/api-client";
import ExportButton from "@/components/ui/export-button";
import { reportColumns } from "@/lib/export-utils";
import { cn } from "@/lib/utils";
import {
  Brain,
  Truck,
  Star,
  Crown,
  UserCheck,
  Search,
  AlertOctagon,
  ShieldCheck,
  Activity,
  Clock,
  Sparkles as SparklesIcon,
  FileText,
  TrendingUp,
  TrendingDown,
  DollarSign,
  BarChart3,
  Download,
  Calendar,
  CheckCircle2,
  XCircle,
  Building2,
  Mail,
  Eye,
  IndianRupee,
  ArrowUpRight,
  ArrowDownRight,
  PieChart as PieChartIcon,
  Wallet,
  Receipt,
  FileSpreadsheet,
  RefreshCw,
  ChevronRight,
  LayoutDashboard,
  Scale,
  Calculator,
  BookOpen,
  History,
  TrendingUpIcon,
  Sparkles,
  Trash2,
  Plus,
  AlertTriangle,
  Bell,
  Users,
} from "lucide-react";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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
  Area,
  AreaChart,
  ComposedChart,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";
import { motion } from "framer-motion";

export default function ReportsPage() {
  const { user, employee, activeCompany, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const { toast } = useToast();
  const { can } = usePermissions();
  const dispatch = useAppDispatch();

  // Redux state
  const {
    trialBalance: { data: trialBalance, loading: tbLoading },
    profitLoss: { data: profitLoss, loading: plLoading },
    balanceSheet: { data: balanceSheet, loading: bsLoading },
    history: { items: reportHistory, loading: historyLoading },
    forecast: { data: forecast, loading: fcLoading },
    ledger: { data: ledgerData, loading: lLoading },
  } = useAppSelector((state) => state.report);

  // Local state for AI
  const [aiAnalysis, setAiAnalysis] = useState<any>(null);
  const [aiLoading, setAiLoading] = useState(false);

  // GST State
  const { reports: gstReports, analytics: gstAnalytics, error: gstError } = useAppSelector((state) => state.gst);
  const [selectedGstPeriod, setSelectedGstPeriod] = useState('');
  const [gstDownloading, setGstDownloading] = useState<string | null>(null);
  const [gstLoading, setGstLoading] = useState(false);

  // AR/AP Aging State
  const [arAgingData, setArAgingData] = useState<any>(null);
  const [apAgingData, setApAgingData] = useState<any>(null);
  const [arLoading, setArLoading] = useState(false);
  const [apLoading, setApLoading] = useState(false);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);

  // Sales Reports State
  const [salesByItemData, setSalesByItemData] = useState<any>(null);
  const [salesByCustomerData, setSalesByCustomerData] = useState<any>(null);
  const [salesLoading, setSalesLoading] = useState(false);

  // Cash Flow Statement State
  const [cashFlowData, setCashFlowData] = useState<any>(null);
  const [cashFlowLoading, setCashFlowLoading] = useState(false);

  // Customer Balance Summary State
  const [customerBalanceData, setCustomerBalanceData] = useState<any>(null);
  const [customerBalanceLoading, setCustomerBalanceLoading] = useState(false);

  // Customer Insights State
  const [customerInsights, setCustomerInsights] = useState<any[]>([]);
  const [customerLoading, setCustomerLoading] = useState(false);
  const [segments, setSegments] = useState<any[]>([]);
  const [atRisk, setAtRisk] = useState<any[]>([]);
  const [segmentFilter, setSegmentFilter] = useState('');
  const [calculatingCustomer, setCalculatingCustomer] = useState(false);
  const [selectedInsight, setSelectedInsight] = useState<any>(null);

  // Vendor Insights State
  const [vendorInsightList, setVendorInsightList] = useState<any[]>([]);
  const [vendorLoading, setVendorLoading] = useState(false);
  const [selectedVendorInsight, setSelectedVendorInsight] = useState<any>(null);
  const [calculatingVendor, setCalculatingVendor] = useState(false);
  const [vendorSearchTerm, setVendorSearchTerm] = useState('');

  const [activeTab, setActiveTab] = useState("dashboard");
  const [selectedAccountId, setSelectedAccountId] = useState("");
  const [previewUrl, setPreviewUrl] = useState("");
  const [isPreviewOpen, setIsPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);

  const isBusy = authLoading || tbLoading || plLoading || bsLoading || fcLoading || lLoading || historyLoading || gstLoading || previewLoading;

  // Permission hook (for employees)
  const hasReportPermission = () => {
    if (user) return true; // Admins have full access
    if (!employee) return false;
    // Check if employee has report:view permission via their teams
    return true; // Backend will enforce, frontend provides access
  };

  useEffect(() => {
    if (!authLoading && !user && !employee) router.push("/login");
  }, [user, employee, authLoading, router]);

  // Permission check for employees
  useEffect(() => {
    if (employee && !can('report', 'view')) {
      toast({ title: 'Access Denied', description: 'You do not have permission to view reports.', variant: 'destructive' });
      router.push('/employee/dashboard');
    }
  }, [employee, can, router, toast]);

  useEffect(() => {
    if ((user || employee) && activeCompany) {
      if (activeTab === 'customer-insights') {
        fetchCustomerInsights();
        fetchCustomerSegments();
        fetchAtRisk();
      } else if (activeTab === 'vendor-insights') {
        fetchVendorInsights();
      } else if (activeTab === 'history') {
        dispatch(fetchReportHistory());
      } else if (activeTab === 'gst') {
        loadGstData();
      } else if (activeTab === 'ar-aging') {
        loadARAgingData();
      } else if (activeTab === 'ap-aging') {
        loadAPAgingData();
      } else if (activeTab === 'sales-by-item') {
        loadSalesByItem();
      } else if (activeTab === 'sales-by-customer') {
        loadSalesByCustomer();
      } else if (activeTab === 'cash-flow') {
        loadCashFlowData();
      } else if (activeTab === 'customer-balance') {
        loadCustomerBalanceData();
      } else {
        loadAllData();
      }
    }
  }, [user, employee, activeCompany, activeTab, segmentFilter]);

  const loadAllData = async () => {
    if (!activeCompany) return;
    dispatch(fetchTrialBalance());
    dispatch(fetchProfitLoss());
    dispatch(fetchBalanceSheet());
    dispatch(fetchForecast());
    dispatch(fetchReportHistory());
    // Load dashboard summary for overdue alerts
    loadDashboardSummary();
  };

  const loadDashboardSummary = async () => {
    setDashboardLoading(true);
    try {
      const res = await dashboardApi.getSummary();
      setDashboardData(res.data?.data);
    } catch (err) {
      console.error('Failed to load dashboard summary', err);
    } finally {
      setDashboardLoading(false);
    }
  };

  const formatCurrency = (value: any) => {
    if (value === null || value === undefined || Number.isNaN(Number(value))) return "₹0.00";
    const num = Number(String(value).replace(/[₹,%\s]/g, ""));
    return "₹" + num.toLocaleString("en-IN", { minimumFractionDigits: 2 });
  };

  const formatCompact = (value: number) => {
    if (value >= 10000000) return `₹${(value / 10000000).toFixed(2)} Cr`;
    if (value >= 100000) return `₹${(value / 100000).toFixed(2)} L`;
    // Consistent with Dashboard: show exact amount for anything under 1 Lakh
    return formatCurrency(value);
  };

  const showError = (title = "Error", description = "Something went wrong") => {
    toast({ title, description, variant: "destructive" });
  };

  const handleFetchLedger = async (accountId: string) => {
    if (!accountId) return;
    dispatch(fetchLedger(accountId));
  };

  const handleDownloadLedger = async () => {
    if (!selectedAccountId) return;
    toast({ title: "Generating PDF..." });
    try {
      await dispatch(downloadLedgerPDF(selectedAccountId)).unwrap();
      toast({ title: "Success", description: "PDF downloaded" });
      dispatch(fetchReportHistory());
    } catch (err) {
      showError("Download Failed", "Failed to download PDF");
    }
  };

  const handleEmailLedger = async () => {
    if (!selectedAccountId) return;
    try {
      toast({ title: "Sending Email..." });
      await dispatch(emailLedgerPDF(selectedAccountId)).unwrap();
      toast({ title: "Success", description: "Email sent successfully" });
      dispatch(fetchReportHistory());
    } catch (error) {
      showError("Email Failed", "Failed to send email");
    }
  };

  const handleExportAll = async (format: 'pdf' | 'excel') => {
    toast({ title: "Exporting Report..." });
    try {
      await dispatch(exportAllReports(format)).unwrap();
      toast({ title: "Success", description: "Report downloaded successfully" });
      dispatch(fetchReportHistory());
    } catch (error) {
      showError("Export Failed", "Failed to download report");
    }
  };

  const handleExportARAging = async (format: 'pdf' | 'excel') => {
    toast({ title: "Exporting AR Aging..." });
    try {
      await dispatch(exportARAging(format)).unwrap();
      toast({ title: "Success", description: "AR Aging report downloaded" });
      dispatch(fetchReportHistory());
    } catch (error: any) {
      showError("Export Failed", error || "Failed to download AR Aging");
    }
  };

  const handleExportAPAging = async (format: 'pdf' | 'excel') => {
    toast({ title: "Exporting AP Aging..." });
    try {
      await dispatch(exportAPAging(format)).unwrap();
      toast({ title: "Success", description: "AP Aging report downloaded" });
      dispatch(fetchReportHistory());
    } catch (error: any) {
      showError("Export Failed", error || "Failed to download AP Aging");
    }
  };

  const handleExportSalesByItem = async (format: 'pdf' | 'excel') => {
    toast({ title: "Exporting Sales by Item..." });
    try {
      await dispatch(exportSalesByItem(format)).unwrap();
      toast({ title: "Success", description: "Sales by Item report downloaded" });
      dispatch(fetchReportHistory());
    } catch (error: any) {
      showError("Export Failed", error || "Failed to download Sales by Item");
    }
  };

  const handleExportSalesByCustomer = async (format: 'pdf' | 'excel') => {
    toast({ title: "Exporting Sales by Customer..." });
    try {
      await dispatch(exportSalesByCustomer(format)).unwrap();
      toast({ title: "Success", description: "Sales by Customer report downloaded" });
      dispatch(fetchReportHistory());
    } catch (error: any) {
      showError("Export Failed", error || "Failed to download Sales by Customer");
    }
  };

  const handleEmailAll = async () => {
    toast({ title: "Sending Email..." });
    try {
      await dispatch(emailAllReports()).unwrap();
      toast({ title: "Success", description: "Report emailed successfully" });
      dispatch(fetchReportHistory());
    } catch (error) {
      showError("Email Failed", "Failed to send report");
    }
  };

  const handleViewReport = async (historyId: string) => {
    try {
      setPreviewLoading(true);
      const response = await reportApi.downloadHistoryReport(historyId, true);

      // Handle S3 pre-signed URL response format
      if (response.data?.downloadUrl) {
        setPreviewUrl(response.data.downloadUrl);
        setIsPreviewOpen(true);
      }
      // Fallback: Handle legacy blob response
      else if (response.data instanceof Blob) {
        const url = window.URL.createObjectURL(response.data);
        setPreviewUrl(url);
        setIsPreviewOpen(true);
      } else {
        toast({
          title: "Error",
          description: "Could not retrieve report preview URL",
          variant: "destructive",
        });
      }
    } catch (error: any) {
      console.error("Preview error:", error);
      toast({
        title: "Error",
        description: error.response?.data?.message || "Failed to load report preview",
        variant: "destructive",
      });
    } finally {
      setPreviewLoading(false);
    }
  };



  const handleFetchReportHistory = async () => {
    if (!activeCompany) return;
    dispatch(fetchReportHistory());
  };

  const loadProfitLoss = async () => {
    dispatch(fetchProfitLoss());
  };
  const loadBalanceSheet = async () => {
    dispatch(fetchBalanceSheet());
  };
  const loadTrialBalance = async () => {
    dispatch(fetchTrialBalance());
  };

  const handleAIAnalysis = async (type: 'Profit & Loss' | 'Balance Sheet') => {
    setAiLoading(true);
    setAiAnalysis(null);
    try {
      let res;
      if (type === 'Profit & Loss') {
        res = await reportApi.getProfitLoss(true);
      } else {
        res = await reportApi.getBalanceSheet(true);
      }

      if (res.data?.success && res.data?.aiAnalysis) {
        setAiAnalysis(res.data.aiAnalysis);
      } else if (res.data?.aiAnalysis) {
        setAiAnalysis(res.data.aiAnalysis);
      } else {
        toast({ title: "AI Analysis", description: "AI analysis is currently unavailable. Please try again later.", variant: "default" });
      }
    } catch (err) {
      toast({ title: "AI Error", description: "Failed to generate AI analysis", variant: "destructive" });
    } finally {
      setAiLoading(false);
    }
  };

  // Customer Insights Logic
  const fetchCustomerInsights = async () => {
    try {
      setCustomerLoading(true);
      const params: any = { limit: 50 };
      if (segmentFilter) params.segment = segmentFilter;
      const res = await customerInsightApi.getAll(params);
      setCustomerInsights(res.data.data || []);
    } catch (err) {
      console.error('Failed to fetch insights:', err);
    } finally {
      setCustomerLoading(false);
    }
  };

  const fetchCustomerSegments = async () => {
    try {
      const res = await customerInsightApi.getSegments();
      setSegments(res.data.data || []);
    } catch (err) {
      console.error('Failed to fetch segments:', err);
    }
  };

  const fetchAtRisk = async () => {
    try {
      const res = await customerInsightApi.getAtRisk(0.5);
      setAtRisk(res.data.data || []);
    } catch (err) {
      console.error('Failed to fetch at-risk customers:', err);
    }
  };

  const handleCustomerBatchCalculate = async () => {
    try {
      setCalculatingCustomer(true);
      await customerInsightApi.batchCalculate();
      fetchCustomerInsights();
      fetchCustomerSegments();
    } catch (err) {
      console.error('Failed to calculate insights:', err);
    } finally {
      setCalculatingCustomer(false);
    }
  };

  // Vendor Insights Logic
  const fetchVendorInsights = async () => {
    try {
      setVendorLoading(true);
      const res = await vendorApi.getAll();
      setVendorInsightList(res.data.data || []);
    } catch (err) {
      console.error('Failed to fetch vendors:', err);
    } finally {
      setVendorLoading(false);
    }
  };

  const handleVendorCalculate = async (vendorId: string) => {
    try {
      setCalculatingVendor(true);
      const res = await vendorInsightApi.calculate(vendorId);
      if (res.data.success) {
        const updatedVendor = { ...selectedVendorInsight, insight: res.data.data };
        setSelectedVendorInsight(updatedVendor);
        setVendorInsightList(vendorInsightList.map(v => v.id === vendorId ? { ...v, insight: res.data.data } : v));
      }
    } catch (err) {
      console.error('Failed to calculate insight:', err);
    } finally {
      setCalculatingVendor(false);
    }
  };

  const customerSegmentConfig: Record<string, { color: string; bg: string; icon: any }> = {
    VIP: { color: 'text-yellow-500', bg: 'bg-yellow-100', icon: Crown },
    Premium: { color: 'text-purple-500', bg: 'bg-purple-100', icon: Star },
    Regular: { color: 'text-blue-500', bg: 'bg-blue-100', icon: UserCheck },
    Occasional: { color: 'text-gray-500', bg: 'bg-gray-100', icon: Users },
    New: { color: 'text-green-500', bg: 'bg-green-100', icon: Users },
  };

  const vendorSegmentConfig: Record<string, { color: string; bg: string; icon: any }> = {
    Strategic: { color: 'text-violet-500', bg: 'bg-violet-100', icon: Star },
    Reliable: { color: 'text-blue-500', bg: 'bg-blue-100', icon: ShieldCheck },
    Regular: { color: 'text-green-500', bg: 'bg-green-100', icon: Building2 },
    New: { color: 'text-gray-500', bg: 'bg-gray-100', icon: Users },
    'At Risk': { color: 'text-red-500', bg: 'bg-red-100', icon: AlertOctagon },
  };
  // GST Functions
  const loadGstData = () => {
    if (activeCompany?.id) {
      dispatch(fetchGSTReports({ companyId: activeCompany.id }));
      dispatch(fetchGSTAnalytics({ companyId: activeCompany.id }));
    }
  };

  const handleGenerateGstReport = async () => {
    if (!activeCompany?.id || !selectedGstPeriod) return;
    try {
      await dispatch(generateGSTR1({ companyId: activeCompany.id, period: selectedGstPeriod })).unwrap();
      toast({ title: 'Success', description: 'GSTR-1 report generated successfully' });
      loadGstData();
    } catch (error: any) {
      const message = typeof error === 'string' ? error : error?.message || 'Failed to generate';
      toast({ title: 'Failed', description: message, variant: 'destructive' });
    }
  };

  const handleGstDownload = async (reportId: string) => {
    setGstDownloading(reportId);
    try {
      await dispatch(downloadGSTReport(reportId)).unwrap();
      toast({ title: 'Downloaded', description: 'Report downloaded' });
    } catch (error: any) {
      toast({ title: 'Failed', description: error || 'Download failed', variant: 'destructive' });
    } finally {
      setGstDownloading(null);
    }
  };

  const handleGstDelete = async (reportId: string) => {
    if (!confirm('Delete this report?')) return;
    try {
      await dispatch(deleteGSTReport(reportId)).unwrap();
      toast({ title: 'Deleted', description: 'Report deleted' });
      loadGstData();
    } catch (error: any) {
      toast({ title: 'Failed', description: 'Delete failed', variant: 'destructive' });
    }
  };

  // AR/AP Aging Functions
  const loadARAgingData = async () => {
    setArLoading(true);
    try {
      const res = await reportApi.getARAgingReport();
      setArAgingData(res.data.data);
    } catch (err) {
      console.error('Failed to load AR aging', err);
    } finally {
      setArLoading(false);
    }
  };

  const loadAPAgingData = async () => {
    setApLoading(true);
    try {
      const res = await reportApi.getAPAgingReport();
      setApAgingData(res.data.data);
    } catch (err) {
      console.error('Failed to load AP aging', err);
    } finally {
      setApLoading(false);
    }
  };

  // Sales Reports Functions
  const loadSalesByItem = async () => {
    setSalesLoading(true);
    try {
      const res = await reportApi.getSalesByItem();
      setSalesByItemData(res.data.data);
    } catch (err) {
      console.error('Failed to load sales by item', err);
    } finally {
      setSalesLoading(false);
    }
  };

  const loadSalesByCustomer = async () => {
    setSalesLoading(true);
    try {
      const res = await reportApi.getSalesByCustomer();
      setSalesByCustomerData(res.data.data);
    } catch (err) {
      console.error('Failed to load sales by customer', err);
    } finally {
      setSalesLoading(false);
    }
  };

  // Cash Flow Statement function
  const loadCashFlowData = async () => {
    setCashFlowLoading(true);
    try {
      const res = await reportApi.getCashFlowStatement();
      setCashFlowData(res.data.data);
    } catch (err) {
      console.error('Failed to load cash flow statement', err);
    } finally {
      setCashFlowLoading(false);
    }
  };

  // Customer Balance Summary function
  const loadCustomerBalanceData = async () => {
    setCustomerBalanceLoading(true);
    try {
      const res = await reportApi.getCustomerBalanceSummary();
      setCustomerBalanceData(res.data.data);
    } catch (err) {
      console.error('Failed to load customer balance summary', err);
    } finally {
      setCustomerBalanceLoading(false);
    }
  };

  const gstPeriodOptions = Array.from({ length: 12 }, (_, i) => {
    const date = new Date();
    date.setMonth(date.getMonth() - i);
    return { value: `${String(date.getMonth() + 1).padStart(2, '0')}-${date.getFullYear()}`, label: date.toLocaleString('en-US', { month: 'long', year: 'numeric' }) };
  });

  const accountList = useMemo(() => trialBalance?.trialData || [], [trialBalance]);

  // Real data calculations
  // Real data calculations
  const totalIncome = Number(String(profitLoss?.revenue || 0).replace(/[₹,]/g, ""));
  const totalExpense = Math.abs(Number(String(profitLoss?.expenses || 0).replace(/[₹,]/g, "")));
  const netProfit = Number(String(profitLoss?.netProfit || 0).replace(/[₹,]/g, ""));
  const totalAssets = Number(String(balanceSheet?.totals?.totalAssets || 0).replace(/[₹,]/g, ""));
  const totalLiabilities = Number(String(balanceSheet?.totals?.totalLiabilities || 0).replace(/[₹,]/g, ""));
  const totalEquity = Number(String(balanceSheet?.totals?.totalEquity || 0).replace(/[₹,]/g, ""));

  // Chart data from real trial balance
  const categoryBreakdown = useMemo(() => {
    if (!trialBalance?.trialData) return [];
    const categories: { [key: string]: number } = {};
    const colors: { [key: string]: string } = {
      'Asset': '#3b82f6', 'Liability': '#ef4444', 'Income': '#10b981', 'Expense': '#f59e0b', 'Equity': '#8b5cf6',
    };
    trialBalance.trialData.forEach((acc: any) => {
      const cat = acc.category || 'Other';
      if (!categories[cat]) categories[cat] = 0;
      categories[cat] += Math.abs(Number(acc.balance) || 0);
    });
    return Object.entries(categories).map(([name, value]) => ({ name, value, color: colors[name] || '#94a3b8' }));
  }, [trialBalance]);

  const financialData = useMemo(() => [
    { name: 'Income', value: totalIncome, fill: 'url(#colorIncome)', stroke: '#059669' },
    { name: 'Expenses', value: totalExpense, fill: 'url(#colorExpense)', stroke: '#dc2626' },
    { name: 'Profit', value: Math.abs(netProfit), fill: netProfit >= 0 ? 'url(#colorProfit)' : 'url(#colorExpense)', stroke: netProfit >= 0 ? '#2563eb' : '#dc2626' },
  ], [totalIncome, totalExpense, netProfit]);

  const profitMargin = totalIncome > 0 ? ((netProfit / totalIncome) * 100).toFixed(1) : '0';

  if (isBusy && !trialBalance && !profitLoss) {
    return (
      <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
          <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading reports...</p>
        </div>
      </div>
    );
  }

  if (!user && !employee) return null;

  return (
    <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Zoho-style Header */}
        <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center gap-4">
            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Reports</h1>
            <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Financial Analytics</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={loadAllData} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
              <RefreshCw className={`w-4 h-4 mr-1.5 ${isBusy ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <ThemeToggle />
            <CompanySwitcher />
          </div>
        </header>

        {!activeCompany ? (
          <div className="flex-1 flex items-center justify-center">
            <div className="text-center">
              <Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
              <p className={`mb-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Please select a company to continue</p>
              <Button onClick={() => router.push("/companies/new")}>Create Company</Button>
            </div>
          </div>
        ) : (
          <div className="flex-1 flex overflow-hidden">
            <ReportSidebar activeTab={activeTab} onTabChange={setActiveTab} isDark={isDark} />

            {/* Main Content */}
            <main className="flex-1 overflow-y-auto p-6">
              {/* Dashboard View */}
              {activeTab === 'dashboard' && (
                <div className="space-y-6">
                  <SummaryStatsGrid
                    isDark={isDark}
                    stats={[
                      { label: 'Total Income', value: totalIncome, icon: TrendingUp, color: 'emerald', positive: true },
                      { label: 'Total Expenses', value: totalExpense, icon: TrendingDown, color: 'red', positive: false },
                      { label: 'Net Profit', value: netProfit, icon: Wallet, color: netProfit >= 0 ? 'blue' : 'red', positive: netProfit >= 0 },
                      { label: 'Total Assets', value: totalAssets, icon: Building2, color: 'violet', positive: true },
                    ]}
                  />

                  {/* Charts Row */}
                  <div className="grid grid-cols-2 gap-6">
                    {/* Financial Overview - Premium Horizontal Bars */}
                    <div className={cn(
                      "p-6 rounded-2xl border backdrop-blur-sm transition-all duration-300",
                      isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136] shadow-2xl" : "bg-gradient-to-br from-white to-gray-50 border-gray-100 shadow-lg"
                    )}>
                      <div className="flex items-center justify-between mb-6">
                        <div>
                          <h3 className={`font-bold text-lg tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>Financial Overview</h3>
                          <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Revenue vs Expenses Analysis</p>
                        </div>
                        <div className={cn(
                          "px-3 py-1.5 rounded-full text-xs font-bold flex items-center gap-1.5",
                          netProfit >= 0
                            ? "bg-emerald-500/10 text-emerald-500 border border-emerald-500/20"
                            : "bg-rose-500/10 text-rose-500 border border-rose-500/20"
                        )}>
                          {netProfit >= 0 ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                          {profitMargin}% margin
                        </div>
                      </div>

                      {/* Premium Horizontal Bar Chart */}
                      <div className="space-y-5">
                        {/* Income Bar */}
                        <div className="group">
                          <div className="flex items-center justify-between mb-2">
                            <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Income</span>
                            <span className={`text-sm font-bold ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>{formatCompact(totalIncome)}</span>
                          </div>
                          <div className={`h-10 rounded-xl overflow-hidden ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                            <div
                              className="h-full rounded-xl bg-gradient-to-r from-emerald-500 to-emerald-400 transition-all duration-1000 ease-out group-hover:brightness-110 relative"
                              style={{ width: `${Math.min((totalIncome / Math.max(totalIncome, totalExpense, 1)) * 100, 100)}%` }}
                            >
                              <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" />
                            </div>
                          </div>
                        </div>

                        {/* Expenses Bar */}
                        <div className="group">
                          <div className="flex items-center justify-between mb-2">
                            <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Expenses</span>
                            <span className={`text-sm font-bold ${isDark ? 'text-rose-400' : 'text-rose-600'}`}>{formatCompact(totalExpense)}</span>
                          </div>
                          <div className={`h-10 rounded-xl overflow-hidden ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                            <div
                              className="h-full rounded-xl bg-gradient-to-r from-rose-500 to-rose-400 transition-all duration-1000 ease-out group-hover:brightness-110 relative"
                              style={{ width: `${Math.min((totalExpense / Math.max(totalIncome, totalExpense, 1)) * 100, 100)}%` }}
                            >
                              <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" />
                            </div>
                          </div>
                        </div>

                        {/* Profit Bar */}
                        <div className="group">
                          <div className="flex items-center justify-between mb-2">
                            <span className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Net Profit</span>
                            <span className={`text-sm font-bold ${netProfit >= 0 ? (isDark ? 'text-blue-400' : 'text-blue-600') : (isDark ? 'text-rose-400' : 'text-rose-600')}`}>
                              {netProfit >= 0 ? '+' : ''}{formatCompact(netProfit)}
                            </span>
                          </div>
                          <div className={`h-10 rounded-xl overflow-hidden ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                            <div
                              className={cn(
                                "h-full rounded-xl transition-all duration-1000 ease-out group-hover:brightness-110 relative",
                                netProfit >= 0 ? "bg-gradient-to-r from-blue-500 to-blue-400" : "bg-gradient-to-r from-rose-500 to-rose-400"
                              )}
                              style={{ width: `${Math.min((Math.abs(netProfit) / Math.max(totalIncome, totalExpense, 1)) * 100, 100)}%` }}
                            >
                              <div className="absolute inset-0 bg-gradient-to-t from-black/10 to-transparent" />
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Profit Summary Footer */}
                      <div className={cn(
                        "mt-6 pt-4 border-t flex items-center justify-between",
                        isDark ? "border-[#2d3136]" : "border-gray-100"
                      )}>
                        <span className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                          Profit: {formatCompact(netProfit)}
                        </span>
                        <span className={cn(
                          "text-xs font-bold px-2 py-1 rounded-md",
                          netProfit >= 0 ? "bg-emerald-500/10 text-emerald-500" : "bg-rose-500/10 text-rose-500"
                        )}>
                          {netProfit >= 0 ? '↑' : '↓'} {Math.abs(Number(profitMargin))}% vs Revenue
                        </span>
                      </div>
                    </div>

                    {/* Account Categories - Premium Donut */}
                    <div className={cn(
                      "p-6 rounded-2xl border backdrop-blur-sm transition-all duration-300",
                      isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136] shadow-2xl" : "bg-gradient-to-br from-white to-gray-50 border-gray-100 shadow-lg"
                    )}>
                      <div className="flex items-center justify-between mb-4">
                        <div>
                          <h3 className={`font-bold text-lg tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>Accounts by Category</h3>
                          <p className={`text-xs mt-0.5 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Asset Distribution</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4">
                        {/* Donut Chart with Center Total */}
                        <div className="relative w-[180px] h-[180px]">
                          <ResponsiveContainer width="100%" height="100%">
                            <PieChart>
                              <defs>
                                {categoryBreakdown.map((entry, i) => (
                                  <linearGradient key={i} id={`catGrad-${i}`} x1="0" y1="0" x2="1" y2="1">
                                    <stop offset="0%" stopColor={entry.color} stopOpacity={1} />
                                    <stop offset="100%" stopColor={entry.color} stopOpacity={0.6} />
                                  </linearGradient>
                                ))}
                              </defs>
                              <Pie
                                data={categoryBreakdown.length > 0 ? categoryBreakdown : [{ name: 'No Data', value: 1, color: isDark ? '#2d3136' : '#f1f5f9' }]}
                                cx="50%"
                                cy="50%"
                                innerRadius={55}
                                outerRadius={80}
                                paddingAngle={3}
                                dataKey="value"
                                animationDuration={1500}
                                stroke="none"
                              >
                                {(categoryBreakdown.length > 0 ? categoryBreakdown : [{ name: 'No Data', value: 1, color: isDark ? '#2d3136' : '#f1f5f9' }]).map((entry, i) => (
                                  <Cell key={i} fill={categoryBreakdown.length > 0 ? `url(#catGrad-${i})` : entry.color} />
                                ))}
                              </Pie>
                              <Tooltip
                                contentStyle={{
                                  backgroundColor: isDark ? '#1a1d21' : '#fff',
                                  border: 'none',
                                  borderRadius: '12px',
                                  boxShadow: '0 10px 25px -5px rgba(0,0,0,0.3)'
                                }}
                                formatter={(v: number) => [formatCompact(v), '']}
                              />
                            </PieChart>
                          </ResponsiveContainer>
                          {/* Center Total */}
                          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                            <p className={`text-2xl font-black tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>
                              {formatCompact(categoryBreakdown.reduce((sum, c) => sum + c.value, 0))}
                            </p>
                            <p className={`text-[10px] font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Assets</p>
                          </div>
                        </div>

                        {/* Premium Legend */}
                        <div className="flex-1 space-y-2">
                          {(categoryBreakdown.length > 0 ? categoryBreakdown : []).map((item, i) => (
                            <div
                              key={i}
                              className={cn(
                                "flex items-center gap-3 p-2.5 rounded-xl transition-all duration-200 cursor-pointer group",
                                isDark ? 'hover:bg-white/5' : 'hover:bg-gray-50'
                              )}
                            >
                              <div
                                className="w-3 h-3 rounded-full ring-2 ring-offset-2 ring-offset-transparent group-hover:ring-offset-1 transition-all"
                                style={{ backgroundColor: item.color, boxShadow: `0 2px 8px ${item.color}40` }}
                              />
                              <span className={`text-xs font-medium flex-1 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>{item.name}</span>
                              <span className={`text-xs font-bold tabular-nums ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCompact(item.value)}</span>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Overdue Alerts Widget */}
                  <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.15 }}>
                    <div className={cn(
                      "p-6 rounded-2xl border backdrop-blur-sm transition-all duration-300",
                      isDark ? "bg-[#232629]/90 border-[#2d3136] shadow-xl" : "bg-white border-gray-100 shadow-[0_8px_30px_rgb(0,0,0,0.04)]"
                    )}>
                      <div className="flex items-center justify-between mb-6">
                        <div className="flex items-center gap-4">
                          <div className={cn(
                            "p-3 rounded-xl",
                            (dashboardData?.overdueReceivables > 0 || dashboardData?.overduePayables > 0)
                              ? "bg-rose-500/10 text-rose-500"
                              : "bg-emerald-500/10 text-emerald-500"
                          )}>
                            <AlertTriangle className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className={`font-bold tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>Risk Assessment</h3>
                            <p className={`text-xs font-medium uppercase tracking-wider opacity-60 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Critical aging alerts</p>
                          </div>
                        </div>
                        <Button variant="ghost" size="sm" onClick={loadDashboardSummary} disabled={dashboardLoading} className={cn("rounded-full", isDark ? 'hover:bg-[#2d3136]' : 'hover:bg-gray-50')}>
                          <RefreshCw className={`w-4 h-4 opacity-60 ${dashboardLoading ? 'animate-spin' : ''}`} />
                        </Button>
                      </div>

                      {dashboardLoading && !dashboardData ? (
                        <div className="py-12 text-center">
                          <RefreshCw className="w-8 h-8 mx-auto animate-spin text-blue-600 opacity-20" />
                        </div>
                      ) : (
                        <div className="grid grid-cols-2 gap-5">
                          {/* Overdue Receivables */}
                          <div className={cn(
                            "p-5 rounded-xl border transition-all duration-300",
                            dashboardData?.overdueReceivables > 0
                              ? (isDark ? "bg-rose-500/5 border-rose-500/20" : "bg-rose-50/30 border-rose-100")
                              : (isDark ? "bg-[#2d3136]/30 border-[#3d4148]" : "bg-gray-50/50 border-gray-100")
                          )}>
                            <div className="flex items-center justify-between mb-3">
                              <span className={cn(
                                "text-[10px] font-bold uppercase tracking-wider",
                                dashboardData?.overdueReceivables > 0 ? 'text-rose-500' : (isDark ? 'text-gray-400' : 'text-gray-500')
                              )}>Receivables</span>
                              <div className={cn(
                                "p-1 rounded-md",
                                dashboardData?.overdueReceivables > 0 ? "bg-rose-500/10" : "bg-gray-500/10"
                              )}>
                                <TrendingUp className={cn("w-3 h-3", dashboardData?.overdueReceivables > 0 ? 'text-rose-500' : 'text-gray-400')} />
                              </div>
                            </div>
                            <p className={cn(
                              "text-2xl font-black mb-1 tracking-tight",
                              dashboardData?.overdueReceivables > 0 ? 'text-rose-600' : (isDark ? 'text-emerald-400' : 'text-emerald-600')
                            )}>
                              {formatCompact(dashboardData?.overdueReceivables || 0)}
                            </p>
                            <p className={`text-[10px] font-semibold opacity-60 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                              {dashboardData?.overdueInvoiceCount || 0} DEFERRED INSTANCES
                            </p>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setActiveTab('ar-aging')}
                              className={cn(
                                "w-full mt-4 text-[10px] font-bold uppercase tracking-widest h-8 rounded-lg",
                                isDark ? 'bg-white/5 hover:bg-white/10' : 'bg-black/5 hover:bg-black/10'
                              )}
                            >
                              Audit Analytics
                            </Button>
                          </div>

                          {/* Overdue Payables */}
                          <div className={cn(
                            "p-5 rounded-xl border transition-all duration-300",
                            dashboardData?.overduePayables > 0
                              ? (isDark ? "bg-amber-500/5 border-amber-500/20" : "bg-amber-50/30 border-amber-100")
                              : (isDark ? "bg-[#2d3136]/30 border-[#3d4148]" : "bg-gray-50/50 border-gray-100")
                          )}>
                            <div className="flex items-center justify-between mb-3">
                              <span className={cn(
                                "text-[10px] font-bold uppercase tracking-wider",
                                dashboardData?.overduePayables > 0 ? 'text-amber-500' : (isDark ? 'text-gray-400' : 'text-gray-500')
                              )}>Payables</span>
                              <div className={cn(
                                "p-1 rounded-md",
                                dashboardData?.overduePayables > 0 ? "bg-amber-500/10" : "bg-gray-500/10"
                              )}>
                                <TrendingDown className={cn("w-3 h-3", dashboardData?.overduePayables > 0 ? 'text-amber-500' : 'text-gray-400')} />
                              </div>
                            </div>
                            <p className={cn(
                              "text-2xl font-black mb-1 tracking-tight",
                              dashboardData?.overduePayables > 0 ? 'text-amber-600' : (isDark ? 'text-emerald-400' : 'text-emerald-600')
                            )}>
                              {formatCompact(dashboardData?.overduePayables || 0)}
                            </p>
                            <p className={`text-[10px] font-semibold opacity-60 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                              {dashboardData?.overdueBillCount || 0} PENDING DISBURSEMENTS
                            </p>
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setActiveTab('ap-aging')}
                              className={cn(
                                "w-full mt-4 text-[10px] font-bold uppercase tracking-widest h-8 rounded-lg",
                                isDark ? 'bg-white/5 hover:bg-white/10' : 'bg-black/5 hover:bg-black/10'
                              )}
                            >
                              Audit Analytics
                            </Button>
                          </div>
                        </div>
                      )}

                      {/* Action Buttons */}
                      {dashboardData?.overdueReceivables > 0 && (
                        <div className={`mt-6 pt-6 border-t ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                          <Button
                            onClick={() => router.push('/reminders')}
                            className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold py-6 rounded-xl shadow-lg shadow-blue-500/20"
                          >
                            <Bell className="w-5 h-5 mr-3" /> Execute Payment Reminders
                          </Button>
                        </div>
                      )}
                    </div>
                  </motion.div>

                  {/* Quick Actions */}
                  <div className={cn(
                    "p-6 rounded-2xl border transition-all duration-300",
                    isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-100 shadow-sm"
                  )}>
                    <div className="flex items-center gap-3 mb-6">
                      <div className="w-1.5 h-1.5 rounded-full bg-blue-600"></div>
                      <h3 className={`font-bold tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>Data Dissemination</h3>
                    </div>
                    <div className="flex flex-wrap gap-3">
                      <CanDisable resource="report" action="download">{(disabled) => (
                        <Button variant="outline" onClick={() => handleExportAll('pdf')} disabled={disabled} className={cn("px-5 py-5 rounded-xl border transition-all hover:scale-105 active:scale-95", isDark ? 'bg-white/5 border-[#2d3136] hover:bg-white/10' : 'bg-gray-50 border-gray-100 hover:bg-gray-100')}>
                          <Download className="w-4 h-4 mr-2.5 text-blue-500" /> Export PDF
                        </Button>
                      )}</CanDisable>
                      <CanDisable resource="report" action="download">{(disabled) => (
                        <Button variant="outline" onClick={() => handleExportAll('excel')} disabled={disabled} className={cn("px-5 py-5 rounded-xl border transition-all hover:scale-105 active:scale-95", isDark ? 'bg-white/5 border-[#2d3136] hover:bg-white/10' : 'bg-gray-50 border-gray-100 hover:bg-gray-100')}>
                          <FileSpreadsheet className="w-4 h-4 mr-2.5 text-emerald-500" /> Export XLSX
                        </Button>
                      )}</CanDisable>
                      <CanDisable resource="report" action="send">{(disabled) => (
                        <Button variant="outline" onClick={handleEmailAll} disabled={disabled} className={cn("px-5 py-5 rounded-xl border transition-all hover:scale-105 active:scale-95", isDark ? 'bg-white/5 border-[#2d3136] hover:bg-white/10' : 'bg-gray-50 border-gray-100 hover:bg-gray-100')}>
                          <Mail className="w-4 h-4 mr-2.5 text-amber-500" /> Dispatch Email
                        </Button>
                      )}</CanDisable>
                    </div>
                  </div>
                </div>
              )}

              {/* Trial Balance */}
              {
                activeTab === 'trial-balance' && (
                  <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="p-5 border-b flex items-center justify-between" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                      <div>
                        <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Trial Balance</h2>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Account balances summary</p>
                      </div>
                      <Badge variant={Math.abs((trialBalance?.totals?.totalDebit || 0) - (trialBalance?.totals?.totalCredit || 0)) < 0.01 ? "default" : "destructive"} className={Math.abs((trialBalance?.totals?.totalDebit || 0) - (trialBalance?.totals?.totalCredit || 0)) < 0.01 ? "bg-emerald-500/20 text-emerald-500 border-emerald-500/30" : ""}>
                        {Math.abs((trialBalance?.totals?.totalDebit || 0) - (trialBalance?.totals?.totalCredit || 0)) < 0.01 ? <><CheckCircle2 className="w-3 h-3 mr-1" /> Balanced</> : <><XCircle className="w-3 h-3 mr-1" /> Not Balanced</>}
                      </Badge>
                    </div>
                    <div className="overflow-x-auto">
                      <Table>
                        <TableHeader>
                          <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Account Name</TableHead>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Category</TableHead>
                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Debit (₹)</TableHead>
                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Credit (₹)</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {trialBalance?.trialData?.map((row: any, i: number) => (
                            <TableRow key={i} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : ''}>
                              <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{row.name}</TableCell>
                              <TableCell><Badge variant="outline" className={isDark ? 'border-[#2d3136]' : ''}>{row.category}</Badge></TableCell>
                              <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{row.side === "Debit" ? formatCurrency(Math.abs(row.balance)) : "-"}</TableCell>
                              <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{row.side === "Credit" ? formatCurrency(Math.abs(row.balance)) : "-"}</TableCell>
                            </TableRow>
                          ))}
                          <TableRow className={`font-bold ${isDark ? 'bg-[#2d3136]/50 border-[#2d3136]' : 'bg-gray-50'}`}>
                            <TableCell colSpan={2} className={isDark ? 'text-white' : ''}>Total</TableCell>
                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(trialBalance?.totals?.totalDebit)}</TableCell>
                            <TableCell className={`text-right ${isDark ? 'text-white' : ''}`}>{formatCurrency(trialBalance?.totals?.totalCredit)}</TableCell>
                          </TableRow>
                        </TableBody>
                      </Table>
                    </div>
                  </div>
                )
              }

              {/* Profit & Loss */}
              {
                activeTab === 'profit-loss' && (
                  <div className="space-y-6">
                    <AIAnalysisPanel
                      type="financial"
                      data={profitLoss}
                      isDark={isDark}
                      onAnalyze={() => handleAIAnalysis('Profit & Loss')}
                      loading={aiLoading}
                      aiData={aiAnalysis}
                    />
                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { label: 'Total Income', value: totalIncome, color: 'emerald', icon: TrendingUp },
                        { label: 'Total Expenses', value: totalExpense, color: 'red', icon: TrendingDown },
                        { label: 'Net Profit', value: netProfit, color: netProfit >= 0 ? 'blue' : 'red', icon: Wallet },
                      ].map((item, i) => (
                        <div key={i} className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                          <div className="flex items-center gap-3 mb-3">
                            <div className={`p-2 rounded-lg ${item.color === 'emerald' ? 'bg-emerald-500/20' : item.color === 'red' ? 'bg-red-500/20' : 'bg-blue-500/20'}`}>
                              <item.icon className={`w-5 h-5 ${item.color === 'emerald' ? 'text-emerald-500' : item.color === 'red' ? 'text-red-500' : 'text-blue-500'}`} />
                            </div>
                            <span className={`text-sm font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{item.label}</span>
                          </div>
                          <p className={`text-2xl font-bold ${item.color === 'emerald' ? 'text-emerald-500' : item.color === 'red' ? 'text-red-500' : 'text-blue-500'}`}>
                            {formatCurrency(item.value)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              }

              {/* Balance Sheet */}
              {
                activeTab === 'balance-sheet' && (
                  <div className="space-y-6">
                    <div className="flex items-center justify-between">
                      <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Balance Sheet</h2>
                      {balanceSheet && (
                        <Badge className={Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01 ? "bg-emerald-500/20 text-emerald-500" : "bg-red-500/20 text-red-500"}>
                          {Math.abs(totalAssets - (totalLiabilities + totalEquity)) < 0.01 ? "✓ Balanced" : "⚠ Not Balanced"}
                        </Badge>
                      )}
                    </div>
                    <AIAnalysisPanel
                      type="financial"
                      data={balanceSheet}
                      isDark={isDark}
                      onAnalyze={() => handleAIAnalysis('Balance Sheet')}
                      loading={aiLoading}
                      aiData={aiAnalysis}
                    />
                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { label: 'Total Assets', value: totalAssets, color: 'blue' },
                        { label: 'Total Liabilities', value: totalLiabilities, color: 'red' },
                        { label: 'Total Equity', value: totalEquity, color: 'violet' },
                      ].map((item, i) => (
                        <div key={i} className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                          <p className={`text-sm mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{item.label}</p>
                          <p className={`text-2xl font-bold ${item.color === 'blue' ? 'text-blue-500' : item.color === 'red' ? 'text-red-500' : 'text-violet-500'}`}>
                            {formatCurrency(item.value)}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                )
              }

              {
                activeTab === 'ar-aging' && (
                  <div className="space-y-6">
                    <div className={cn(
                      "rounded-2xl border backdrop-blur-sm transition-all duration-300 p-6",
                      isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136] shadow-2xl" : "bg-gradient-to-br from-white to-gray-50 border-gray-100 shadow-lg"
                    )}>
                      <div className="flex items-center justify-between mb-6">
                        <div>
                          <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>Accounts Receivable Aging</h2>
                          <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Outstanding invoices grouped by days overdue</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Button variant="outline" size="sm" onClick={loadARAgingData} disabled={arLoading} className={cn("rounded-xl", isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : '')}>
                            <RefreshCw className={`w-4 h-4 mr-1.5 ${arLoading ? 'animate-spin' : ''}`} /> Refresh
                          </Button>
                          <ExportButton
                            title="Accounts Receivable Aging"
                            filename="ar_aging_report"
                            columns={reportColumns.arAging}
                            data={arAgingData?.byCustomer || []}
                            onExport={handleExportARAging}
                            isDark={isDark}
                            disabled={!arAgingData?.byCustomer?.length}
                          />
                        </div>
                      </div>
                      {arLoading ? (
                        <div className="py-16 text-center">
                          <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                          <p className={`mt-4 text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Loading aging data...</p>
                        </div>
                      ) : arAgingData?.buckets && Array.isArray(arAgingData.buckets) ? (
                        <>
                          {/* Premium Aging Bars */}
                          <div className="space-y-4">
                            {arAgingData.buckets.map((bucket: any, i: number) => {
                              const total = arAgingData.totalOutstanding || 1;
                              const percentage = (bucket.amount / total) * 100;
                              const gradients = [
                                'from-emerald-500 to-emerald-400',
                                'from-blue-500 to-blue-400',
                                'from-amber-500 to-amber-400',
                                'from-orange-500 to-orange-400',
                                'from-rose-500 to-rose-400'
                              ];
                              const bgColors = [
                                isDark ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-emerald-50 border-emerald-100',
                                isDark ? 'bg-blue-500/5 border-blue-500/20' : 'bg-blue-50 border-blue-100',
                                isDark ? 'bg-amber-500/5 border-amber-500/20' : 'bg-amber-50 border-amber-100',
                                isDark ? 'bg-orange-500/5 border-orange-500/20' : 'bg-orange-50 border-orange-100',
                                isDark ? 'bg-rose-500/5 border-rose-500/20' : 'bg-rose-50 border-rose-100',
                              ];
                              return (
                                <div key={i} className={cn("p-4 rounded-xl border transition-all duration-200 hover:shadow-md", bgColors[i])}>
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-3">
                                      <span className={`text-sm font-bold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{bucket.label}</span>
                                      <span className={`text-xs px-2 py-0.5 rounded-full ${isDark ? 'bg-white/10 text-gray-400' : 'bg-gray-200 text-gray-500'}`}>
                                        {bucket.count} invoice{bucket.count !== 1 ? 's' : ''}
                                      </span>
                                    </div>
                                    <span className={`text-lg font-black tabular-nums ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                      ₹{(bucket.amount || 0).toLocaleString('en-IN')}
                                    </span>
                                  </div>
                                  <div className={`h-3 rounded-full overflow-hidden ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}>
                                    <div
                                      className={`h-full rounded-full bg-gradient-to-r ${gradients[i]} transition-all duration-1000 ease-out`}
                                      style={{ width: `${Math.min(percentage, 100)}%` }}
                                    />
                                  </div>
                                  <div className="flex justify-end mt-1">
                                    <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{percentage.toFixed(1)}% of total</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          {/* Total Outstanding - Premium Footer */}
                          <div className={cn(
                            "mt-6 p-5 rounded-xl border flex items-center justify-between",
                            isDark ? "bg-blue-500/5 border-blue-500/20" : "bg-blue-50 border-blue-100"
                          )}>
                            <div className="flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-blue-500/20">
                                <TrendingUp className="w-5 h-5 text-blue-500" />
                              </div>
                              <span className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>Total Outstanding</span>
                            </div>
                            <span className="text-2xl font-black text-blue-600">₹{(arAgingData.totalOutstanding || 0).toLocaleString('en-IN')}</span>
                          </div>
                          {/* Customer Breakdown */}
                          {arAgingData.byCustomer?.length > 0 && (
                            <div className="mt-6">
                              <h3 className={`text-sm font-medium mb-3 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>By Customer (Top 10)</h3>
                              <Table>
                                <TableHeader>
                                  <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Customer</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Current</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>1-30</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>31-60</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>61-90</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>90+</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Total</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {arAgingData.byCustomer.slice(0, 10).map((cust: any, i: number) => (
                                    <TableRow key={i} className={isDark ? 'border-[#2d3136]' : ''}>
                                      <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{cust.name}</TableCell>
                                      <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(cust.current || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(cust.days1_30 || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(cust.days31_60 || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(cust.days61_90 || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right text-red-500`}>₹{(cust.days90plus || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : ''}`}>₹{(cust.total || 0).toLocaleString('en-IN')}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="py-12 text-center">
                          <TrendingUp className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                          <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Click Refresh to load aging data</p>
                        </div>
                      )}
                    </div>
                  </div>
                )
              }

              {
                activeTab === 'ap-aging' && (
                  <div className="space-y-6">
                    <div className={cn(
                      "rounded-2xl border backdrop-blur-sm transition-all duration-300 p-6",
                      isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136] shadow-2xl" : "bg-gradient-to-br from-white to-gray-50 border-gray-100 shadow-lg"
                    )}>
                      <div className="flex items-center justify-between mb-6">
                        <div>
                          <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>Accounts Payable Aging</h2>
                          <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Outstanding bills grouped by days overdue</p>
                        </div>
                        <div className="flex items-center gap-3">
                          <Button variant="outline" size="sm" onClick={loadAPAgingData} disabled={apLoading} className={cn("rounded-xl", isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : '')}>
                            <RefreshCw className={`w-4 h-4 mr-1.5 ${apLoading ? 'animate-spin' : ''}`} /> Refresh
                          </Button>
                          <ExportButton
                            title="Accounts Payable Aging"
                            filename="ap_aging_report"
                            columns={reportColumns.apAging}
                            data={apAgingData?.byVendor || []}
                            onExport={handleExportAPAging}
                            isDark={isDark}
                            disabled={!apAgingData?.byVendor?.length}
                          />
                        </div>
                      </div>
                      {apLoading ? (
                        <div className="py-16 text-center">
                          <div className="animate-spin rounded-full h-10 w-10 border-2 border-purple-600 border-t-transparent mx-auto"></div>
                          <p className={`mt-4 text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Loading aging data...</p>
                        </div>
                      ) : apAgingData?.buckets && Array.isArray(apAgingData.buckets) ? (
                        <>
                          {/* Premium Aging Bars */}
                          <div className="space-y-4">
                            {apAgingData.buckets.map((bucket: any, i: number) => {
                              const total = apAgingData.totalPayables || 1;
                              const percentage = (bucket.amount / total) * 100;
                              const gradients = [
                                'from-emerald-500 to-emerald-400',
                                'from-purple-500 to-purple-400',
                                'from-amber-500 to-amber-400',
                                'from-orange-500 to-orange-400',
                                'from-rose-500 to-rose-400'
                              ];
                              const bgColors = [
                                isDark ? 'bg-emerald-500/5 border-emerald-500/20' : 'bg-emerald-50 border-emerald-100',
                                isDark ? 'bg-purple-500/5 border-purple-500/20' : 'bg-purple-50 border-purple-100',
                                isDark ? 'bg-amber-500/5 border-amber-500/20' : 'bg-amber-50 border-amber-100',
                                isDark ? 'bg-orange-500/5 border-orange-500/20' : 'bg-orange-50 border-orange-100',
                                isDark ? 'bg-rose-500/5 border-rose-500/20' : 'bg-rose-50 border-rose-100',
                              ];
                              return (
                                <div key={i} className={cn("p-4 rounded-xl border transition-all duration-200 hover:shadow-md", bgColors[i])}>
                                  <div className="flex items-center justify-between mb-3">
                                    <div className="flex items-center gap-3">
                                      <span className={`text-sm font-bold ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{bucket.label}</span>
                                      <span className={`text-xs px-2 py-0.5 rounded-full ${isDark ? 'bg-white/10 text-gray-400' : 'bg-gray-200 text-gray-500'}`}>
                                        {bucket.count} bill{bucket.count !== 1 ? 's' : ''}
                                      </span>
                                    </div>
                                    <span className={`text-lg font-black tabular-nums ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                      ₹{(bucket.amount || 0).toLocaleString('en-IN')}
                                    </span>
                                  </div>
                                  <div className={`h-3 rounded-full overflow-hidden ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}>
                                    <div
                                      className={`h-full rounded-full bg-gradient-to-r ${gradients[i]} transition-all duration-1000 ease-out`}
                                      style={{ width: `${Math.min(percentage, 100)}%` }}
                                    />
                                  </div>
                                  <div className="flex justify-end mt-1">
                                    <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{percentage.toFixed(1)}% of total</span>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                          {/* Total Payables - Premium Footer */}
                          <div className={cn(
                            "mt-6 p-5 rounded-xl border flex items-center justify-between",
                            isDark ? "bg-purple-500/5 border-purple-500/20" : "bg-purple-50 border-purple-100"
                          )}>
                            <div className="flex items-center gap-3">
                              <div className="p-2 rounded-lg bg-purple-500/20">
                                <TrendingDown className="w-5 h-5 text-purple-500" />
                              </div>
                              <span className={`font-bold text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>Total Payables</span>
                            </div>
                            <span className="text-2xl font-black text-purple-600">₹{(apAgingData.totalPayables || 0).toLocaleString('en-IN')}</span>
                          </div>
                          {/* Vendor Breakdown */}
                          {apAgingData.byVendor?.length > 0 && (
                            <div className="mt-6">
                              <h3 className={`text-sm font-medium mb-3 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>By Vendor (Top 10)</h3>
                              <Table>
                                <TableHeader>
                                  <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Vendor</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Current</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>1-30</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>31-60</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>61-90</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>90+</TableHead>
                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Total</TableHead>
                                  </TableRow>
                                </TableHeader>
                                <TableBody>
                                  {apAgingData.byVendor.slice(0, 10).map((vendor: any, i: number) => (
                                    <TableRow key={i} className={isDark ? 'border-[#2d3136]' : ''}>
                                      <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{vendor.name}</TableCell>
                                      <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(vendor.current || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(vendor.days1_30 || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(vendor.days31_60 || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(vendor.days61_90 || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right text-red-500`}>₹{(vendor.days90plus || 0).toLocaleString('en-IN')}</TableCell>
                                      <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : ''}`}>₹{(vendor.total || 0).toLocaleString('en-IN')}</TableCell>
                                    </TableRow>
                                  ))}
                                </TableBody>
                              </Table>
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="py-12 text-center">
                          <TrendingDown className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                          <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Click Refresh to load aging data</p>
                        </div>
                      )}
                    </div>
                  </div>
                )
              }

              {/* Sales by Item */}
              {activeTab === 'sales-by-item' && (
                <div className="space-y-6">
                  <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Sales by Item</h2>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Product/service sales breakdown</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={loadSalesByItem} className={isDark ? 'border-[#3d4148]' : ''}>
                        <RefreshCw className={`w-4 h-4 mr-1.5 ${salesLoading ? 'animate-spin' : ''}`} /> Refresh
                      </Button>
                      <ExportButton
                        title="Sales by Item"
                        filename="sales_by_item"
                        columns={reportColumns.salesByItem}
                        data={salesByItemData?.items || []}
                        isDark={isDark}
                        disabled={!salesByItemData?.items?.length}
                        onExport={handleExportSalesByItem}
                      />
                    </div>
                    {salesLoading ? (
                      <div className="py-12 text-center"><RefreshCw className="w-8 h-8 mx-auto animate-spin text-blue-600" /></div>
                    ) : salesByItemData?.items?.length > 0 ? (
                      <>
                        <div className="grid grid-cols-3 gap-4 mb-6">
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Items Sold</p>
                            <p className="text-2xl font-bold text-blue-600">{salesByItemData.totalQuantity?.toLocaleString('en-IN') || 0}</p>
                          </div>
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Revenue</p>
                            <p className="text-2xl font-bold text-emerald-500">₹{(salesByItemData.totalRevenue || 0).toLocaleString('en-IN')}</p>
                          </div>
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Unique Items</p>
                            <p className="text-2xl font-bold text-violet-500">{salesByItemData.items?.length || 0}</p>
                          </div>
                        </div>
                        <Table>
                          <TableHeader>
                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                              <TableHead className={isDark ? 'text-gray-400' : ''}>Item</TableHead>
                              <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Qty Sold</TableHead>
                              <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Revenue</TableHead>
                              <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Avg Price</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {salesByItemData.items.map((item: any, i: number) => (
                              <TableRow key={i} className={isDark ? 'border-[#2d3136]' : ''}>
                                <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{item.title || item.name}</TableCell>
                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{item.quantity?.toLocaleString('en-IN') || 0}</TableCell>
                                <TableCell className={`text-right text-emerald-500 font-semibold`}>₹{(item.revenue || item.total || 0).toLocaleString('en-IN')}</TableCell>
                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(item.avgPrice || (item.revenue / item.quantity) || 0).toFixed(2)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </>
                    ) : (
                      <div className="py-12 text-center">
                        <Receipt className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                        <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Click Refresh to load sales data</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Sales by Customer */}
              {activeTab === 'sales-by-customer' && (
                <div className="space-y-6">
                  <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center justify-between mb-4">
                      <div>
                        <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Sales by Customer</h2>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Customer revenue breakdown</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={loadSalesByCustomer} className={isDark ? 'border-[#3d4148]' : ''}>
                        <RefreshCw className={`w-4 h-4 mr-1.5 ${salesLoading ? 'animate-spin' : ''}`} /> Refresh
                      </Button>
                      <ExportButton
                        title="Sales by Customer"
                        filename="sales_by_customer"
                        columns={reportColumns.salesByCustomer}
                        data={salesByCustomerData?.customers || []}
                        isDark={isDark}
                        disabled={!salesByCustomerData?.customers?.length}
                        onExport={handleExportSalesByCustomer}
                      />
                    </div>
                    {salesLoading ? (
                      <div className="py-12 text-center"><RefreshCw className="w-8 h-8 mx-auto animate-spin text-blue-600" /></div>
                    ) : salesByCustomerData?.customers?.length > 0 ? (
                      <>
                        <div className="grid grid-cols-3 gap-4 mb-6">
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Customers</p>
                            <p className="text-2xl font-bold text-blue-600">{salesByCustomerData.customers?.length || 0}</p>
                          </div>
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Revenue</p>
                            <p className="text-2xl font-bold text-emerald-500">₹{(salesByCustomerData.totalRevenue || 0).toLocaleString('en-IN')}</p>
                          </div>
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Invoices</p>
                            <p className="text-2xl font-bold text-violet-500">{salesByCustomerData.totalInvoices || 0}</p>
                          </div>
                        </div>
                        <Table>
                          <TableHeader>
                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                              <TableHead className={isDark ? 'text-gray-400' : ''}>Customer</TableHead>
                              <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Invoices</TableHead>
                              <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Revenue</TableHead>
                              <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Avg Order</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {salesByCustomerData.customers.map((cust: any, i: number) => (
                              <TableRow key={i} className={isDark ? 'border-[#2d3136]' : ''}>
                                <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{cust.name}</TableCell>
                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{cust.invoiceCount || 0}</TableCell>
                                <TableCell className={`text-right text-emerald-500 font-semibold`}>₹{(cust.totalRevenue || cust.revenue || 0).toLocaleString('en-IN')}</TableCell>
                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>₹{(cust.avgOrderValue || ((cust.totalRevenue || cust.revenue || 0) / (cust.invoiceCount || 1))).toFixed(2)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </>
                    ) : (
                      <div className="py-12 text-center">
                        <Building2 className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                        <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Click Refresh to load customer sales</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Cash Flow Statement */}
              {activeTab === 'cash-flow' && (
                <div className="space-y-6">
                  <div className={cn(
                    "rounded-2xl border backdrop-blur-sm transition-all duration-300 p-6",
                    isDark ? "bg-gradient-to-br from-[#232629] to-[#1a1d21] border-[#2d3136] shadow-2xl" : "bg-gradient-to-br from-white to-gray-50 border-gray-100 shadow-lg"
                  )}>
                    <div className="flex items-center justify-between mb-8">
                      <div>
                        <h2 className={`text-xl font-bold tracking-tight ${isDark ? 'text-white' : 'text-gray-900'}`}>Cash Flow Statement</h2>
                        <p className={`text-sm mt-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Operating, Investing & Financing Activities</p>
                      </div>
                      <Button variant="outline" onClick={loadCashFlowData} disabled={cashFlowLoading} className={cn("rounded-xl", isDark ? 'border-[#3d4148] hover:bg-[#2d3136]' : '')}>
                        <RefreshCw className={`w-4 h-4 mr-2 ${cashFlowLoading ? 'animate-spin' : ''}`} /> Refresh
                      </Button>
                    </div>

                    {cashFlowLoading ? (
                      <div className="py-16 text-center">
                        <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                        <p className={`mt-4 text-sm ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Loading cash flow data...</p>
                      </div>
                    ) : cashFlowData ? (
                      <>
                        {/* Premium Summary Cards */}
                        <div className="grid grid-cols-4 gap-4 mb-8">
                          <div className={cn(
                            "p-5 rounded-xl border transition-all duration-200 hover:shadow-lg group",
                            isDark ? 'bg-emerald-500/5 border-emerald-500/20 hover:border-emerald-500/40' : 'bg-emerald-50 border-emerald-100 hover:border-emerald-200'
                          )}>
                            <div className="flex items-center gap-2 mb-3">
                              <div className="p-1.5 rounded-lg bg-emerald-500/20">
                                <TrendingUp className="w-4 h-4 text-emerald-500" />
                              </div>
                              <p className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Inflow</p>
                            </div>
                            <p className="text-2xl font-black text-emerald-500 group-hover:scale-105 transition-transform">
                              ₹{(cashFlowData.summary?.totalInflow || 0).toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className={cn(
                            "p-5 rounded-xl border transition-all duration-200 hover:shadow-lg group",
                            isDark ? 'bg-rose-500/5 border-rose-500/20 hover:border-rose-500/40' : 'bg-rose-50 border-rose-100 hover:border-rose-200'
                          )}>
                            <div className="flex items-center gap-2 mb-3">
                              <div className="p-1.5 rounded-lg bg-rose-500/20">
                                <TrendingDown className="w-4 h-4 text-rose-500" />
                              </div>
                              <p className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Outflow</p>
                            </div>
                            <p className="text-2xl font-black text-rose-500 group-hover:scale-105 transition-transform">
                              ₹{(cashFlowData.summary?.totalOutflow || 0).toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className={cn(
                            "p-5 rounded-xl border transition-all duration-200 hover:shadow-lg group",
                            cashFlowData.netCashChange >= 0
                              ? (isDark ? 'bg-blue-500/5 border-blue-500/20 hover:border-blue-500/40' : 'bg-blue-50 border-blue-100 hover:border-blue-200')
                              : (isDark ? 'bg-amber-500/5 border-amber-500/20 hover:border-amber-500/40' : 'bg-amber-50 border-amber-100 hover:border-amber-200')
                          )}>
                            <div className="flex items-center gap-2 mb-3">
                              <div className={cn("p-1.5 rounded-lg", cashFlowData.netCashChange >= 0 ? "bg-blue-500/20" : "bg-amber-500/20")}>
                                <Activity className={cn("w-4 h-4", cashFlowData.netCashChange >= 0 ? "text-blue-500" : "text-amber-500")} />
                              </div>
                              <p className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Net Cash Change</p>
                            </div>
                            <p className={`text-2xl font-black group-hover:scale-105 transition-transform ${cashFlowData.netCashChange >= 0 ? 'text-blue-600' : 'text-amber-600'}`}>
                              {cashFlowData.netCashChange >= 0 ? '+' : ''}₹{(cashFlowData.netCashChange || 0).toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className={cn(
                            "p-5 rounded-xl border transition-all duration-200 hover:shadow-lg group",
                            isDark ? 'bg-violet-500/5 border-violet-500/20 hover:border-violet-500/40' : 'bg-violet-50 border-violet-100 hover:border-violet-200'
                          )}>
                            <div className="flex items-center gap-2 mb-3">
                              <div className="p-1.5 rounded-lg bg-violet-500/20">
                                <Wallet className="w-4 h-4 text-violet-500" />
                              </div>
                              <p className={`text-xs font-semibold uppercase tracking-wider ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Operating Cash</p>
                            </div>
                            <p className={`text-2xl font-black group-hover:scale-105 transition-transform ${cashFlowData.operatingActivities?.netOperating >= 0 ? 'text-violet-500' : 'text-red-500'}`}>
                              ₹{(cashFlowData.operatingActivities?.netOperating || 0).toLocaleString('en-IN')}
                            </p>
                          </div>
                        </div>

                        {/* Monthly Chart */}
                        {cashFlowData.monthlyData?.length > 0 && (
                          <div className={`mb-6 p-4 rounded-xl border ${isDark ? 'bg-[#1a1d21]/50 border-[#2d3136]' : 'bg-gray-50/50 border-gray-100'}`}>
                            <div className="flex items-center justify-between mb-6">
                              <h3 className={`text-sm font-semibold flex items-center gap-2 ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                <Activity className="w-4 h-4 text-blue-500" /> Cash Flow Trend
                              </h3>
                              <div className="flex gap-4">
                                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-emerald-500"></div><span className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Inflow</span></div>
                                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-rose-500"></div><span className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Outflow</span></div>
                                <div className="flex items-center gap-1.5"><div className="w-2 h-2 rounded-full bg-blue-500"></div><span className="text-[10px] uppercase tracking-wider text-gray-500 font-bold">Net Change</span></div>
                              </div>
                            </div>
                            <div className="h-72">
                              <ResponsiveContainer width="100%" height="100%">
                                <ComposedChart data={cashFlowData.monthlyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                                  <defs>
                                    <linearGradient id="colorNet" x1="0" y1="0" x2="0" y2="1">
                                      <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.2} />
                                      <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                                    </linearGradient>
                                  </defs>
                                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#2d3136' : '#e2e8f0'} vertical={false} />
                                  <XAxis dataKey="month" tick={{ fill: isDark ? '#9ca3af' : '#64748b', fontSize: 11 }} axisLine={false} tickLine={false} />
                                  <YAxis tick={{ fill: isDark ? '#9ca3af' : '#64748b', fontSize: 11 }} tickFormatter={(v) => `₹${(v / 1000).toFixed(0)}K`} axisLine={false} tickLine={false} />
                                  <Tooltip
                                    contentStyle={{ backgroundColor: isDark ? '#1a1d21' : '#fff', border: isDark ? '1px solid #2d3136' : '1px solid #e2e8f0', borderRadius: '12px', boxShadow: '0 10px 15px -3px rgba(0,0,0,0.1)' }}
                                    formatter={(v: number) => `₹${v.toLocaleString('en-IN')}`}
                                  />
                                  <Area type="monotone" dataKey="net" fill="url(#colorNet)" stroke="none" />
                                  <Bar dataKey="inflow" name="Cash In" fill="#10b981" radius={[4, 4, 0, 0]} barSize={35} />
                                  <Bar dataKey="outflow" name="Cash Out" fill="#ef4444" radius={[4, 4, 0, 0]} barSize={35} />
                                  <Line type="monotone" dataKey="net" name="Net" stroke="#3b82f6" strokeWidth={3} dot={{ r: 4, fill: '#3b82f6', strokeWidth: 2, stroke: '#fff' }} activeDot={{ r: 6 }} />
                                </ComposedChart>
                              </ResponsiveContainer>
                            </div>
                          </div>
                        )}

                        {/* Activities Breakdown */}
                        <div className="grid grid-cols-3 gap-4">
                          {/* Operating Activities */}
                          <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                            <h3 className={`font-semibold mb-3 ${isDark ? 'text-white' : 'text-gray-900'}`}>Operating Activities</h3>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Cash from Customers</span>
                                <span className="text-emerald-500 font-medium">+₹{(cashFlowData.operatingActivities?.cashFromCustomers || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Paid to Suppliers</span>
                                <span className="text-red-500 font-medium">-₹{(cashFlowData.operatingActivities?.cashPaidToSuppliers || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Operating Expenses</span>
                                <span className="text-red-500 font-medium">-₹{(cashFlowData.operatingActivities?.operatingExpenses || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <div className={`flex justify-between pt-2 border-t font-semibold ${isDark ? 'border-[#3d4148]' : 'border-gray-300'}`}>
                                <span className={isDark ? 'text-white' : 'text-gray-900'}>Net Operating</span>
                                <span className={cashFlowData.operatingActivities?.netOperating >= 0 ? 'text-emerald-500' : 'text-red-500'}>₹{(cashFlowData.operatingActivities?.netOperating || 0).toLocaleString('en-IN')}</span>
                              </div>
                            </div>
                          </div>

                          {/* Investing Activities */}
                          <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                            <h3 className={`font-semibold mb-3 ${isDark ? 'text-white' : 'text-gray-900'}`}>Investing Activities</h3>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Asset Purchases</span>
                                <span className="text-red-500 font-medium">-₹{(cashFlowData.investingActivities?.assetPurchases || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Asset Sales</span>
                                <span className="text-emerald-500 font-medium">+₹{(cashFlowData.investingActivities?.assetSales || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <div className={`flex justify-between pt-2 border-t font-semibold ${isDark ? 'border-[#3d4148]' : 'border-gray-300'}`}>
                                <span className={isDark ? 'text-white' : 'text-gray-900'}>Net Investing</span>
                                <span className={cashFlowData.investingActivities?.netInvesting >= 0 ? 'text-emerald-500' : 'text-red-500'}>₹{(cashFlowData.investingActivities?.netInvesting || 0).toLocaleString('en-IN')}</span>
                              </div>
                            </div>
                          </div>

                          {/* Financing Activities */}
                          <div className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                            <h3 className={`font-semibold mb-3 ${isDark ? 'text-white' : 'text-gray-900'}`}>Financing Activities</h3>
                            <div className="space-y-2 text-sm">
                              <div className="flex justify-between">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Loan Proceeds</span>
                                <span className="text-emerald-500 font-medium">+₹{(cashFlowData.financingActivities?.loanProceeds || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <div className="flex justify-between">
                                <span className={isDark ? 'text-gray-400' : 'text-gray-600'}>Loan Repayments</span>
                                <span className="text-red-500 font-medium">-₹{(cashFlowData.financingActivities?.loanRepayments || 0).toLocaleString('en-IN')}</span>
                              </div>
                              <div className={`flex justify-between pt-2 border-t font-semibold ${isDark ? 'border-[#3d4148]' : 'border-gray-300'}`}>
                                <span className={isDark ? 'text-white' : 'text-gray-900'}>Net Financing</span>
                                <span className={cashFlowData.financingActivities?.netFinancing >= 0 ? 'text-emerald-500' : 'text-red-500'}>₹{(cashFlowData.financingActivities?.netFinancing || 0).toLocaleString('en-IN')}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </>
                    ) : (
                      <div className="py-12 text-center">
                        <Wallet className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                        <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Click Refresh to load Cash Flow Statement</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Customer Balance Summary */}
              {activeTab === 'customer-balance' && (
                <div className="space-y-6">
                  <div className={`rounded-xl border p-5 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center justify-between mb-6">
                      <div>
                        <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Customer Balance Summary</h2>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Outstanding balances by customer</p>
                      </div>
                      <Button variant="outline" onClick={loadCustomerBalanceData} disabled={customerBalanceLoading} className={isDark ? 'border-[#3d4148]' : ''}>
                        <RefreshCw className={`w-4 h-4 mr-2 ${customerBalanceLoading ? 'animate-spin' : ''}`} /> Refresh
                      </Button>
                    </div>

                    {customerBalanceLoading ? (
                      <div className="py-12 text-center"><RefreshCw className="w-8 h-8 mx-auto animate-spin text-blue-600" /></div>
                    ) : customerBalanceData ? (
                      <>
                        {/* Summary Cards */}
                        <div className="grid grid-cols-4 gap-4 mb-6">
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-blue-500/10' : 'bg-blue-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Total Outstanding</p>
                            <p className="text-2xl font-bold text-blue-600">₹{(customerBalanceData.summary?.totalOutstanding || 0).toLocaleString('en-IN')}</p>
                          </div>
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-red-500/10' : 'bg-red-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Overdue Amount</p>
                            <p className="text-2xl font-bold text-red-500">₹{(customerBalanceData.summary?.totalOverdue || 0).toLocaleString('en-IN')}</p>
                          </div>
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-emerald-500/10' : 'bg-emerald-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Unused Credits</p>
                            <p className="text-2xl font-bold text-emerald-500">₹{(customerBalanceData.summary?.totalCredits || 0).toLocaleString('en-IN')}</p>
                          </div>
                          <div className={`p-4 rounded-lg ${isDark ? 'bg-violet-500/10' : 'bg-violet-50'}`}>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Customers with Balance</p>
                            <p className="text-2xl font-bold text-violet-600">{customerBalanceData.summary?.customersWithBalance || 0}</p>
                          </div>
                        </div>

                        {/* Customer Table */}
                        {customerBalanceData.customers?.length > 0 ? (
                          <Table>
                            <TableHeader>
                              <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                <TableHead className={isDark ? 'text-gray-400' : ''}>Customer</TableHead>
                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Invoices</TableHead>
                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Outstanding</TableHead>
                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Overdue</TableHead>
                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Credits</TableHead>
                                <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Net Balance</TableHead>
                              </TableRow>
                            </TableHeader>
                            <TableBody>
                              {customerBalanceData.customers.filter((c: any) => c.netBalance !== 0 || c.unusedCredits > 0).slice(0, 25).map((cust: any) => (
                                <TableRow key={cust.id} className={isDark ? 'border-[#2d3136]' : ''}>
                                  <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{cust.name}</TableCell>
                                  <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{cust.unpaidCount}/{cust.invoiceCount}</TableCell>
                                  <TableCell className={`text-right ${cust.totalOutstanding > 0 ? 'text-blue-500' : isDark ? 'text-gray-400' : 'text-gray-500'} font-medium`}>
                                    ₹{(cust.totalOutstanding || 0).toLocaleString('en-IN')}
                                  </TableCell>
                                  <TableCell className={`text-right ${cust.overdueAmount > 0 ? 'text-red-500 font-semibold' : isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                    {cust.overdueAmount > 0 ? `₹${cust.overdueAmount.toLocaleString('en-IN')}` : '-'}
                                  </TableCell>
                                  <TableCell className={`text-right ${cust.unusedCredits > 0 ? 'text-emerald-500' : isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                    {cust.unusedCredits > 0 ? `₹${cust.unusedCredits.toLocaleString('en-IN')}` : '-'}
                                  </TableCell>
                                  <TableCell className={`text-right font-semibold ${cust.netBalance > 0 ? 'text-amber-500' : cust.netBalance < 0 ? 'text-emerald-500' : isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                    ₹{(cust.netBalance || 0).toLocaleString('en-IN')}
                                  </TableCell>
                                </TableRow>
                              ))}
                            </TableBody>
                          </Table>
                        ) : (
                          <div className="py-12 text-center">
                            <Users className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                            <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>No customers with outstanding balances</p>
                          </div>
                        )}
                      </>
                    ) : (
                      <div className="py-12 text-center">
                        <Users className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                        <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Click Refresh to load Customer Balances</p>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Ledger */}
              {
                activeTab === 'ledger' && (
                  <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="p-5 border-b flex items-center justify-between" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                      <div>
                        <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>General Ledger</h2>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Account transaction details</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <Select value={selectedAccountId} onValueChange={(v) => { setSelectedAccountId(v); if (v) handleFetchLedger(v); }}>
                          <SelectTrigger className={`w-60 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`}>
                            <SelectValue placeholder="Select Account" />
                          </SelectTrigger>
                          <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                            {accountList.map((acc: any) => <SelectItem key={acc.id} value={acc.id}>{acc.name}</SelectItem>)}
                          </SelectContent>
                        </Select>
                        <CanDisable resource="report" action="download">{(disabled) => (
                          <Button variant="outline" size="sm" onClick={handleDownloadLedger} disabled={disabled || !selectedAccountId} className={isDark ? 'border-[#2d3136]' : ''}>
                            <Download className="w-4 h-4 mr-1.5" /> PDF
                          </Button>
                        )}</CanDisable>
                        <CanDisable resource="report" action="send">{(disabled) => (
                          <Button variant="outline" size="sm" onClick={handleEmailLedger} disabled={disabled || !selectedAccountId} className={isDark ? 'border-[#2d3136]' : ''}>
                            <Mail className="w-4 h-4 mr-1.5" /> Email
                          </Button>
                        )}</CanDisable>
                      </div>
                    </div>
                    {ledgerData ? (
                      <div className="overflow-x-auto">
                        <Table>
                          <TableHeader>
                            <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                              <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                              <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                              <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Debit</TableHead>
                              <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Credit</TableHead>
                              <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Balance</TableHead>
                            </TableRow>
                          </TableHeader>
                          <TableBody>
                            {ledgerData.entries?.map((e: any, i: number) => (
                              <TableRow key={i} className={isDark ? 'border-[#2d3136]' : ''}>
                                <TableCell className={isDark ? 'text-gray-300' : ''}>{new Date(e.date).toLocaleDateString()}</TableCell>
                                <TableCell className={isDark ? 'text-white' : ''}>{e.description}</TableCell>
                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{e.debit > 0 ? formatCurrency(e.debit) : '-'}</TableCell>
                                <TableCell className={`text-right ${isDark ? 'text-gray-300' : ''}`}>{e.credit > 0 ? formatCurrency(e.credit) : '-'}</TableCell>
                                <TableCell className={`text-right font-medium ${isDark ? 'text-white' : ''}`}>{formatCurrency(e.balance)}</TableCell>
                              </TableRow>
                            ))}
                          </TableBody>
                        </Table>
                      </div>
                    ) : (
                      <div className="p-12 text-center">
                        <BookOpen className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                        <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>Select an account to view ledger</p>
                      </div>
                    )}
                  </div>
                )
              }

              {/* Payment Flow Report - Real-time Transaction Tracking */}
              {activeTab === 'payment-flow' && (
                <PaymentFlowReport isDark={isDark} />
              )}

              {/* History */}
              {
                activeTab === 'history' && (
                  <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="p-5 border-b" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                      <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Report History</h2>
                    </div>
                    {reportHistory.length > 0 ? (
                      <Table>
                        <TableHeader>
                          <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Type</TableHead>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Period</TableHead>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Generated</TableHead>
                            <TableHead className={isDark ? 'text-gray-400' : ''}>Actions</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {reportHistory.map((r: any) => (
                            <TableRow key={r.id} className={isDark ? 'border-[#2d3136]' : ''}>
                              <TableCell className={`capitalize ${isDark ? 'text-white' : ''}`}>{r.reportType}</TableCell>
                              <TableCell className={isDark ? 'text-gray-300' : ''}>{r.period || '-'}</TableCell>
                              <TableCell className={isDark ? 'text-gray-300' : ''}>{new Date(r.createdAt).toLocaleString()}</TableCell>
                              <TableCell>
                                <div className="flex gap-2">
                                  <CanDisable resource="report" action="view">{(disabled) => (
                                    <Button size="sm" variant="ghost" onClick={() => handleViewReport(r.id)} disabled={disabled || previewLoading}>
                                      {previewLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Eye className="w-4 h-4" />}
                                    </Button>
                                  )}</CanDisable>
                                  <CanDisable resource="report" action="download">{(disabled) => (
                                    <Button size="sm" variant="ghost" onClick={() => dispatch(downloadHistoryReport({ historyId: r.id, action: 'download' }))} disabled={disabled}>
                                      <Download className="w-4 h-4" />
                                    </Button>
                                  )}</CanDisable>
                                </div>
                              </TableCell>
                            </TableRow>
                          ))}
                        </TableBody>
                      </Table>
                    ) : (
                      <div className="p-12 text-center">
                        <History className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                        <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>No report history</p>
                      </div>
                    )}
                  </div>
                )
              }

              {/* GST Reports Tab */}
              {
                activeTab === 'gst' && (
                  <div className="space-y-6">
                    {/* GST Stats Cards */}
                    <div className="grid grid-cols-3 gap-4">
                      {[
                        { label: 'Total Reports', value: gstAnalytics?.totalReports || 0, icon: FileText, color: 'blue' },
                        { label: 'Total Sales', value: gstAnalytics?.totalSales || 0, icon: TrendingUp, color: 'emerald', isCurrency: true },
                        { label: 'Total GST', value: gstAnalytics?.totalGST || 0, icon: Receipt, color: 'violet', isCurrency: true },
                      ].map((stat, i) => (
                        <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                          <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center justify-between mb-3">
                              <span className={`text-xs font-medium uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stat.label}</span>
                              <div className={`p-1.5 rounded-lg ${stat.color === 'blue' ? 'bg-blue-500/20' : stat.color === 'emerald' ? 'bg-emerald-500/20' : 'bg-violet-500/20'}`}>
                                <stat.icon className={`w-4 h-4 ${stat.color === 'blue' ? 'text-blue-500' : stat.color === 'emerald' ? 'text-emerald-500' : 'text-violet-500'}`} />
                              </div>
                            </div>
                            <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                              {stat.isCurrency ? formatCompact(stat.value) : stat.value}
                            </p>
                          </div>
                        </motion.div>
                      ))}
                    </div>

                    {/* Generate Report Card */}
                    <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                      <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Generate New GSTR-1</h3>
                      <div className="flex gap-3">
                        <select
                          value={selectedGstPeriod}
                          onChange={(e) => setSelectedGstPeriod(e.target.value)}
                          className={`flex-1 px-4 py-2.5 rounded-lg border text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'bg-white border-gray-200'}`}
                        >
                          <option value="">Select Period</option>
                          {gstPeriodOptions.map(opt => <option key={opt.value} value={opt.value}>{opt.label}</option>)}
                        </select>
                        <CanDisable resource="gst" action="create">{(disabled) => (
                          <Button onClick={handleGenerateGstReport} disabled={disabled || !selectedGstPeriod || gstLoading} className="bg-blue-600 hover:bg-blue-700">
                            <Plus className="w-4 h-4 mr-1.5" /> Generate Report
                          </Button>
                        )}</CanDisable>
                      </div>
                    </div>

                    {/* Reports List */}
                    <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                      <div className="p-5 border-b" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                        <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Generated GST Reports</h3>
                      </div>

                      {gstLoading && gstReports.length === 0 ? (
                        <div className="p-12 text-center">
                          <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent mx-auto"></div>
                          <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading...</p>
                        </div>
                      ) : gstReports.length === 0 ? (
                        <div className="p-12 text-center">
                          <FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                          <p className={isDark ? 'text-gray-400' : 'text-gray-600'}>No GST reports generated yet</p>
                          <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Select a period above to generate your first report</p>
                        </div>
                      ) : (
                        <div className="divide-y" style={{ borderColor: isDark ? '#2d3136' : '#e5e7eb' }}>
                          {gstReports.map((report: any, i: number) => (
                            <motion.div
                              key={report.id}
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              transition={{ delay: i * 0.03 }}
                              className={`p-4 flex items-center justify-between transition-colors ${isDark ? 'hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}`}
                            >
                              <div className="flex items-center gap-4">
                                <div className={`p-2.5 rounded-lg ${isDark ? 'bg-violet-500/20' : 'bg-violet-100'}`}>
                                  <Sparkles className={`w-5 h-5 ${isDark ? 'text-violet-400' : 'text-violet-600'}`} />
                                </div>
                                <div>
                                  <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{report.reportType}</p>
                                  <div className="flex items-center gap-3 mt-0.5">
                                    <span className={`text-xs flex items-center gap-1 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                      <Calendar className="w-3 h-3" />
                                      {(() => { const [m, y] = report.period.split('-'); return new Date(parseInt(y), parseInt(m) - 1).toLocaleDateString('en-US', { month: 'short', year: 'numeric' }); })()}
                                    </span>
                                    <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>•</span>
                                    <span className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>₹{report.totalSales?.toLocaleString('en-IN')}</span>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className={`text-xs ${report.status === 'Generated' ? 'text-emerald-500 border-emerald-500/30' : 'text-amber-500 border-amber-500/30'}`}>
                                  {report.status}
                                </Badge>
                                <Button variant="ghost" size="sm" onClick={() => handleGstDownload(report.id)} disabled={gstDownloading === report.id} className={isDark ? 'hover:bg-[#2d3136]' : ''}>
                                  {gstDownloading === report.id ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                                </Button>
                                <Button variant="ghost" size="sm" onClick={() => handleGstDelete(report.id)} className={`${isDark ? 'hover:bg-red-500/10 text-red-400' : 'text-red-600 hover:bg-red-50'}`}>
                                  <Trash2 className="w-4 h-4" />
                                </Button>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      )}
                    </div>

                    {gstError && (
                      <div className={`p-4 rounded-lg flex items-center gap-3 ${isDark ? 'bg-red-500/10 border border-red-500/20' : 'bg-red-50 border border-red-200'}`}>
                        <XCircle className={`w-5 h-5 ${isDark ? 'text-red-400' : 'text-red-600'}`} />
                        <p className={isDark ? 'text-red-400' : 'text-red-800'}>{gstError}</p>
                      </div>
                    )}
                  </div>
                )
              }

              {/* Customer Insights */}
              {activeTab === 'customer-insights' && (
                <div className="space-y-6">
                  {/* Segment Overview */}
                  <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    {segments.map((seg, idx) => {
                      const config = customerSegmentConfig[seg.segment] || customerSegmentConfig.New;
                      const Icon = config.icon;
                      const totalLTV = segments.reduce((sum, s) => sum + (s.totalLifetimeValue || 0), 0);
                      const percentage = totalLTV > 0 ? ((seg.totalLifetimeValue / totalLTV) * 100).toFixed(1) : 0;
                      return (
                        <motion.div key={seg.segment} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: idx * 0.05 }}
                          onClick={() => setSegmentFilter(seg.segment === segmentFilter ? '' : seg.segment)}
                          className={cn("p-4 rounded-xl border cursor-pointer transition-all",
                            segmentFilter === seg.segment ? "ring-2 ring-blue-500 border-blue-500"
                              : isDark ? "bg-[#232629] border-[#2d3136] hover:border-[#3d4148]" : "bg-white border-gray-200 hover:border-gray-300"
                          )}>
                          <div className="flex items-center gap-3 mb-3">
                            <div className={cn("p-2 rounded-lg", config.bg)}><Icon className={config.color} size={18} /></div>
                            <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{seg.segment}</span>
                          </div>
                          <div className="space-y-1">
                            <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>{seg.customerCount}</p>
                            <p className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>{percentage}% of LTV</p>
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>

                  {/* At-Risk Alert */}
                  {atRisk.length > 0 && (
                    <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }}
                      className={cn("p-4 rounded-xl border", isDark ? "bg-red-900/20 border-red-700" : "bg-red-50 border-red-200")}>
                      <div className="flex items-start gap-3">
                        <AlertTriangle className="text-red-500 mt-0.5" size={20} />
                        <div>
                          <p className={cn("font-medium", isDark ? "text-red-300" : "text-red-800")}>{atRisk.length} At-Risk Customer{atRisk.length > 1 ? 's' : ''}</p>
                          <p className={cn("text-sm mt-1", isDark ? "text-red-400" : "text-red-700")}>High churn risk detected - action required</p>
                        </div>
                        <Button size="sm" variant="ghost" className="ml-auto" onClick={() => setActiveTab('ar-aging')}>View Aging Report</Button>
                      </div>
                    </motion.div>
                  )}

                  {/* Customer Table */}
                  <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                    <div className={cn("p-4 flex items-center justify-between border-b", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                      <div className="relative w-64">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input type="text" placeholder="Search customers..."
                          className={cn("w-full pl-9 pr-4 py-2 rounded-lg border text-sm", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300 text-gray-900")} />
                      </div>
                      <Button size="sm" onClick={handleCustomerBatchCalculate} disabled={calculatingCustomer}>
                        {calculatingCustomer ? <RefreshCw size={14} className="animate-spin mr-1.5" /> : <SparklesIcon size={14} className="mr-1.5" />}
                        {calculatingCustomer ? 'Analyzing...' : 'Refresh AI Insights'}
                      </Button>
                    </div>

                    <Table>
                      <TableHeader>
                        <TableRow className={isDark ? "border-[#2d3136]" : ""}>
                          <TableHead className={isDark ? "text-gray-400" : ""}>Customer</TableHead>
                          <TableHead className={isDark ? "text-gray-400" : ""}>Segment</TableHead>
                          <TableHead className={cn("text-right", isDark ? "text-gray-400" : "")}>Lifetime Value</TableHead>
                          <TableHead className={cn("text-center", isDark ? "text-gray-400" : "")}>Payment Score</TableHead>
                          <TableHead className={cn("text-center", isDark ? "text-gray-400" : "")}>Churn Risk</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {customerLoading ? (
                          <TableRow><TableCell colSpan={5} className="h-32 text-center text-gray-500">Loading insights...</TableCell></TableRow>
                        ) : customerInsights.length === 0 ? (
                          <TableRow><TableCell colSpan={5} className="h-32 text-center text-gray-500">No data available</TableCell></TableRow>
                        ) : (
                          customerInsights.map((insight) => {
                            const config = customerSegmentConfig[insight.segment] || customerSegmentConfig.New;
                            const Icon = config.icon;
                            const isSelected = selectedInsight?.id === insight.id;
                            return (
                              <React.Fragment key={insight.id}>
                                <TableRow
                                  onClick={() => setSelectedInsight(isSelected ? null : insight)}
                                  className={cn("cursor-pointer transition-colors", isSelected ? (isDark ? "bg-blue-600/10" : "bg-blue-50") : (isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50"))}>
                                  <TableCell>
                                    <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{insight.customer?.name}</p>
                                    <p className="text-xs text-gray-500">{insight.customer?.email}</p>
                                  </TableCell>
                                  <TableCell>
                                    <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium", config.bg, config.color)}>
                                      <Icon size={12} />{insight.segment}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-right font-medium">{formatCurrency(insight.lifetimeValue)}</TableCell>
                                  <TableCell className="text-center">
                                    <div className={cn("w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold mx-auto",
                                      insight.paymentScore >= 80 ? "bg-green-100 text-green-600" : insight.paymentScore >= 50 ? "bg-yellow-100 text-yellow-600" : "bg-red-100 text-red-600"
                                    )}>{insight.paymentScore || 0}</div>
                                  </TableCell>
                                  <TableCell>
                                    <div className="flex items-center justify-center gap-2">
                                      <div className={cn("w-16 h-1.5 rounded-full", isDark ? "bg-gray-700" : "bg-gray-200")}>
                                        <div className={cn("h-full rounded-full", (insight.churnRisk || 0) >= 0.7 ? "bg-red-500" : (insight.churnRisk || 0) >= 0.4 ? "bg-yellow-500" : "bg-green-500")}
                                          style={{ width: `${(insight.churnRisk || 0) * 100}%` }} />
                                      </div>
                                      <span className="text-[11px] font-medium w-8">{(insight.churnRisk * 100).toFixed(0)}%</span>
                                    </div>
                                  </TableCell>
                                </TableRow>
                                {isSelected && (
                                  <TableRow className={isDark ? "bg-[#1a1d21]" : "bg-blue-50/20"}>
                                    <TableCell colSpan={5} className="p-6">
                                      <AIAnalysisPanel
                                        type="customer"
                                        data={insight}
                                        isDark={isDark}
                                        onAnalyze={handleCustomerBatchCalculate}
                                        loading={calculatingCustomer}
                                        aiData={{
                                          reasoning: insight.aiReasoning,
                                          strategy: insight.aiStrategy,
                                          nextBestAction: insight.nextBestAction,
                                          healthScore: (insight.paymentScore + (1 - (insight.churnRisk || 0)) * 100) / 2
                                        }}
                                      />
                                    </TableCell>
                                  </TableRow>
                                )}
                              </React.Fragment>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {/* Vendor Insights */}
              {activeTab === 'vendor-insights' && (
                <div className="space-y-6">
                  <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                    <div className={cn("p-4 flex items-center justify-between border-b", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                      <div className="relative w-64">
                        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
                        <input type="text" placeholder="Search vendors..." value={vendorSearchTerm} onChange={(e) => setVendorSearchTerm(e.target.value)}
                          className={cn("w-full pl-9 pr-4 py-2 rounded-lg border text-sm", isDark ? "bg-[#1a1d21] border-[#2d3136] text-white" : "bg-white border-gray-300 text-gray-900")} />
                      </div>
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] font-bold bg-violet-500/10 text-violet-500 border-violet-500/20">VENDOR STABILITY AI</Badge>
                      </div>
                    </div>

                    <Table>
                      <TableHeader>
                        <TableRow className={isDark ? "border-[#2d3136]" : ""}>
                          <TableHead className={isDark ? "text-gray-400" : ""}>Vendor</TableHead>
                          <TableHead className={isDark ? "text-gray-400" : ""}>Performance</TableHead>
                          <TableHead className={cn("text-right", isDark ? "text-gray-400" : "")}>Reliability</TableHead>
                          <TableHead className={cn("text-right", isDark ? "text-gray-400" : "")}>Lead Time</TableHead>
                          <TableHead className={cn("text-center", isDark ? "text-gray-400" : "")}>Risk Level</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {vendorLoading ? (
                          <TableRow><TableCell colSpan={5} className="h-32 text-center text-gray-500">Loading vendors...</TableCell></TableRow>
                        ) : vendorInsightList.filter(v => v.name?.toLowerCase().includes(vendorSearchTerm.toLowerCase())).length === 0 ? (
                          <TableRow><TableCell colSpan={5} className="h-32 text-center text-gray-500">No vendors found</TableCell></TableRow>
                        ) : (
                          vendorInsightList.filter(v => v.name?.toLowerCase().includes(vendorSearchTerm.toLowerCase())).map((vendor) => {
                            const insight = vendor.insight;
                            const config = vendorSegmentConfig[insight?.segment] || vendorSegmentConfig.New;
                            const Icon = config.icon;
                            const isSelected = selectedVendorInsight?.id === vendor.id;
                            return (
                              <React.Fragment key={vendor.id}>
                                <TableRow
                                  onClick={() => setSelectedVendorInsight(isSelected ? null : vendor)}
                                  className={cn("cursor-pointer transition-colors", isSelected ? (isDark ? "bg-blue-600/10" : "bg-blue-50") : (isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-50"))}>
                                  <TableCell>
                                    <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{vendor.name}</p>
                                    <p className="text-xs text-gray-500">{vendor.email}</p>
                                  </TableCell>
                                  <TableCell>
                                    <span className={cn("inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium", config.bg, config.color)}>
                                      <Icon size={12} />{insight?.segment || 'New'}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-right">
                                    <span className={cn("font-medium", (insight?.reliabilityScore || 0) >= 80 ? "text-emerald-500" : (insight?.reliabilityScore || 0) >= 50 ? "text-amber-500" : "text-red-500")}>
                                      {insight?.reliabilityScore ? `${insight.reliabilityScore}%` : '-'}
                                    </span>
                                  </TableCell>
                                  <TableCell className="text-right text-gray-500 text-sm">
                                    {insight?.averageLeadTime ? `${insight.averageLeadTime} days` : '-'}
                                  </TableCell>
                                  <TableCell className="text-center">
                                    <Badge variant="outline" className={cn("text-[10px]",
                                      insight?.supplyRisk === 'High' ? "text-red-500 border-red-500/30" :
                                        insight?.supplyRisk === 'Medium' ? "text-amber-500 border-amber-500/30" : "text-emerald-500 border-emerald-500/30"
                                    )}>
                                      {insight?.supplyRisk || 'Low'}
                                    </Badge>
                                  </TableCell>
                                </TableRow>
                                {isSelected && (
                                  <TableRow className={isDark ? "bg-[#1a1d21]" : "bg-blue-50/20"}>
                                    <TableCell colSpan={5} className="p-6">
                                      {insight ? (
                                        <AIAnalysisPanel
                                          type="financial"
                                          data={insight}
                                          isDark={isDark}
                                          onAnalyze={() => handleVendorCalculate(vendor.id)}
                                          loading={calculatingVendor}
                                          aiData={{
                                            reasoning: insight.aiReasoning,
                                            strategy: insight.aiStrategy,
                                            nextBestAction: insight.nextBestAction,
                                            healthScore: insight.reliabilityScore
                                          }}
                                        />
                                      ) : (
                                        <div className="text-center py-6">
                                          <Button onClick={() => handleVendorCalculate(vendor.id)} disabled={calculatingVendor}>
                                            {calculatingVendor ? <RefreshCw className="animate-spin mr-2" /> : <SparklesIcon className="mr-2" />}
                                            Generate AI Performance Analysis
                                          </Button>
                                        </div>
                                      )}
                                    </TableCell>
                                  </TableRow>
                                )}
                              </React.Fragment>
                            );
                          })
                        )}
                      </TableBody>
                    </Table>
                  </div>
                </div>
              )}

              {/* CFO Benchmark Tab */}
              {activeTab === 'cfo-benchmark' && (
                <CFOBenchmarkReport isDark={isDark} />
              )}

              {/* {activeTab === 'settings' && (
                <ReportingSettings isDark={isDark} />
              )} */}

            </main >
          </div >
        )}

        {/* Preview Modal */}
        {isPreviewOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 md:p-8">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="absolute inset-0 bg-black/80 backdrop-blur-sm"
              onClick={() => setIsPreviewOpen(false)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              className={cn(
                "relative w-full max-w-6xl h-full rounded-2xl overflow-hidden shadow-2xl flex flex-col",
                isDark ? "bg-[#1a1d21] border border-[#2d3136]" : "bg-white border border-gray-200"
              )}
            >
              <div className={cn(
                "p-4 border-b flex items-center justify-between",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-gray-50 border-gray-200"
              )}>
                <div className="flex items-center gap-3">
                  <div className="p-2 bg-blue-500/10 rounded-lg text-blue-500">
                    <FileText size={20} />
                  </div>
                  <div>
                    <h3 className={cn("font-bold", isDark ? "text-white" : "text-gray-900")}>Report Preview</h3>
                    <p className="text-xs text-gray-500">Viewing generated financial document</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    className={cn(isDark && "border-[#3d4148] hover:bg-[#2d3136]")}
                    onClick={() => window.open(previewUrl, '_blank')}
                  >
                    <ArrowUpRight size={16} className="mr-2" /> Open in New Tab
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className={cn(isDark ? "hover:bg-[#2d3136]" : "hover:bg-gray-200")}
                    onClick={() => setIsPreviewOpen(false)}
                  >
                    <XCircle size={20} />
                  </Button>
                </div>
              </div>

              <div className="flex-1 bg-gray-100 dark:bg-black/20 overflow-hidden">
                <iframe
                  src={previewUrl}
                  className="w-full h-full border-none"
                  title="Report Preview"
                />
              </div>

              <div className={cn(
                "p-4 border-t flex justify-end gap-3 text-xs text-gray-500",
                isDark ? "bg-[#1a1d21] border-[#2d3136]" : "bg-gray-50 border-gray-200"
              )}>
                <p>Press ESC to close preview</p>
              </div>
            </motion.div>
          </div>
        )}
      </div >
    </div >
  );
}
