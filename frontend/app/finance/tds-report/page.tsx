"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { tdsApi, vendorApi } from "@/lib/api-client";
import { motion, AnimatePresence } from "framer-motion";
import {
    Calculator,
    Filter,
    Download,
    ChevronDown,
    Building2,
    FileText,
    Calendar,
    TrendingUp,
    IndianRupee,
    X,
    AlertTriangle,
    CheckCircle2,
    FileSpreadsheet,
    Sparkles,
    ChevronRight,
    RefreshCw,
    Search,
    Info,
    Import
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { Sidebar } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";

interface TDSBill {
    id: string;
    referenceNumber: string;
    date: string;
    vendorName: string;
    pan: string;
    amount: number;
    tdsSection: string;
    tdsRate: number;
    tdsAmount: number;
    totalAmount: number;
    tdsChallanId?: string;
    tdsChallan?: {
        bsrCode: string;
        challanNumber: string;
        challanDate: string;
        bankName: string;
    };
    natureOfPayment?: string;
}

interface SectionSummary {
    section: string;
    totalTds: number;
    totalBase: number;
    count: number;
}

interface VendorSummary {
    vendorId: string;
    vendorName: string;
    pan: string;
    totalTds: number;
    totalBase: number;
    count: number;
}

interface QuarterSummary {
    quarter: string;
    financialYear: string;
    totalTds: number;
    totalBase: number;
    count: number;
}

interface TDSReport {
    totalTds: number;
    totalBase: number;
    billCount: number;
    bySection: SectionSummary[];
    byVendor: VendorSummary[];
    byQuarter: QuarterSummary[];
    bills: TDSBill[];
}

type TabKey = "summary" | "bySection" | "byVendor" | "byQuarter" | "bills";

export default function TDSReportPage() {
    const router = useRouter();
    const { activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const [report, setReport] = useState<TDSReport | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabKey>("summary");
    const [startDate, setStartDate] = useState("");
    const [endDate, setEndDate] = useState("");
    const [filterOpen, setFilterOpen] = useState(false);
    const [exportOpen, setExportOpen] = useState(false);
    const [exportQuarter, setExportQuarter] = useState("Q1");
    const [exportFY, setExportFY] = useState("");
    const [exporting, setExporting] = useState(false);
    const [selectedTransactions, setSelectedTransactions] = useState<string[]>([]);
    const [auditData, setAuditData] = useState<any>(null);
    const [isScanning, setIsScanning] = useState(false);
    const [challanDialogOpen, setChallanDialogOpen] = useState(false);

    // Challan Form State
    const [bsrCode, setBsrCode] = useState("");
    const [challanNumber, setChallanNumber] = useState("");
    const [challanDate, setChallanDate] = useState("");
    const [challanAmount, setChallanAmount] = useState(0);
    const [challanInterest, setChallanInterest] = useState(0);
    const [challanFee, setChallanFee] = useState(0);
    const [bankName, setBankName] = useState("");
    const [submittingChallan, setSubmittingChallan] = useState(false);

    useEffect(() => {
        if (selectedTransactions.length > 0 && report) {
            const sum = report.bills
                .filter(b => selectedTransactions.includes(b.id))
                .reduce((acc, curr) => acc + curr.tdsAmount, 0);
            setChallanAmount(sum);
        }
    }, [selectedTransactions, report]);

    useEffect(() => {
        fetchReport();
    }, []);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const params: any = {};
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            const res = await tdsApi.getReport(params);
            setReport(res.data.report);
        } catch (err) {
            console.error("Failed to fetch TDS report:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleRecordChallan = async () => {
        setSubmittingChallan(true);
        try {
            // Determine Quarter and FY based on today or selections
            const now = new Date();
            const m = now.getMonth();
            const y = now.getFullYear();
            const q = m < 3 ? 'Q4' : m < 6 ? 'Q1' : m < 9 ? 'Q2' : 'Q3';
            const fy = m < 3 ? `${y - 1}-${y}` : `${y}-${y + 1}`;

            await tdsApi.recordChallan({
                bsrCode,
                challanNumber,
                challanDate,
                amount: challanAmount,
                interest: challanInterest,
                fee: challanFee,
                bankName,
                quarter: q,
                financialYear: fy,
                transactionIds: selectedTransactions
            });

            setChallanDialogOpen(false);
            setSelectedTransactions([]);
            fetchReport();
        } catch (err) {
            console.error("Failed to record challan:", err);
        } finally {
            setSubmittingChallan(false);
        }
    };

    const handleDeepScan = async () => {
        setIsScanning(true);
        try {
            const res = await tdsApi.runDeepScan();
            setAuditData(res.data.audit);
        } catch (err) {
            console.error("Deep Scan failed:", err);
        } finally {
            setIsScanning(false);
        }
    };

    const applyFilters = () => {
        fetchReport();
        setFilterOpen(false);
    };

    const handleExport26Q = async () => {
        if (!exportFY) return;
        setExporting(true);
        try {
            const res = await tdsApi.export26Q({ quarter: exportQuarter, financialYear: exportFY });
            const blob = new Blob([res.data], { type: 'text/plain' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `26Q_${exportQuarter}_${exportFY}.txt`;
            a.click();
            window.URL.revokeObjectURL(url);
            setExportOpen(false);
        } catch (err) {
            console.error('Export failed:', err);
        } finally {
            setExporting(false);
        }
    };

    const handleExportExcel = async () => {
        if (!exportFY) return;
        setExporting(true);
        try {
            const res = await tdsApi.export26QExcel({ quarter: exportQuarter, financialYear: exportFY });
            const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `TDS_Audit_${exportQuarter}_${exportFY}.xlsx`;
            a.click();
            window.URL.revokeObjectURL(url);
            setExportOpen(false);
        } catch (err) {
            console.error('Excel Export failed:', err);
        } finally {
            setExporting(false);
        }
    };

    const handleExportReportExcel = async () => {
        setExporting(true);
        try {
            const params: any = {};
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            const res = await tdsApi.exportReportExcel(params);
            const blob = new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `TDS_Full_Report_${new Date().toISOString().split('T')[0]}.xlsx`;
            a.click();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error('Full Excel Export failed:', err);
        } finally {
            setExporting(false);
        }
    };

    const formatCurrency = (n: number) =>
        new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(n);

    const tabs: { key: TabKey; label: string; icon: any }[] = [
        { key: "summary", label: "Summary", icon: TrendingUp },
        { key: "bySection", label: "By Section", icon: FileText },
        { key: "byVendor", label: "By Vendor", icon: Building2 },
        { key: "byQuarter", label: "By Quarter", icon: Calendar },
        { key: "bills", label: "All Deductions", icon: IndianRupee },
    ];

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#0f1115]' : 'bg-gray-50'}`}>
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-16 flex items-center justify-between px-8 border-b sticky top-0 z-10 backdrop-blur-md ${isDark ? 'bg-[#1a1d21]/80 border-[#2d3136]' : 'bg-white/80 border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-lg ${isDark ? 'bg-amber-500/10' : 'bg-amber-50'}`}>
                            <Calculator className="w-5 h-5 text-amber-500" />
                        </div>
                        <div>
                            <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                TDS Compliance
                            </h1>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                Tax Deducted at Source — Audit & Filing
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <Button
                            variant="outline"
                            onClick={handleDeepScan}
                            disabled={isScanning}
                            className={`gap-2 border-amber-500/30 font-semibold ${isDark ? 'text-amber-400 hover:bg-amber-600/10' : 'text-amber-600 hover:bg-amber-50'}`}
                        >
                            {isScanning ? (
                                <RefreshCw className="w-4 h-4 animate-spin" />
                            ) : (
                                <Sparkles className="w-4 h-4" />
                            )}
                            {isScanning ? "Scanning..." : "Deep Scan"}
                        </Button>
                        <AnimatePresence>
                            {selectedTransactions.length > 0 && (
                                <motion.div
                                    initial={{ opacity: 0, scale: 0.9 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.9 }}
                                >
                                    <Button
                                        onClick={() => setChallanDialogOpen(true)}
                                        className="bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-500/20 gap-2 font-bold"
                                    >
                                        <CheckCircle2 className="h-4 w-4" />
                                        Record Challan ({selectedTransactions.length})
                                    </Button>
                                </motion.div>
                            )}
                        </AnimatePresence>
                        <Button
                            variant="outline"
                            onClick={() => router.push('/import?type=vendor_tds')}
                            className={`gap-2 ${isDark ? 'bg-[#1a1d21] border-[#2d3136] hover:bg-[#252830]' : 'bg-white'}`}
                        >
                            <Import className="h-4 w-4 text-blue-500" />
                            Import TDS Data
                        </Button>
                        <Button
                            variant="outline"
                            onClick={handleExportReportExcel}
                            disabled={exporting}
                            className={`gap-2 ${isDark ? 'bg-[#1a1d21] border-[#2d3136] hover:bg-[#252830]' : 'bg-white'}`}
                        >
                            <FileSpreadsheet className="h-4 w-4 text-emerald-500" />
                            Export Excel
                        </Button>
                        <Button
                            onClick={() => {
                                const now = new Date();
                                const m = now.getMonth();
                                const y = now.getFullYear();
                                const fyStart = m >= 3 ? y : y - 1;
                                setExportFY(`${fyStart}-${fyStart + 1}`);
                                setExportOpen(true);
                            }}
                            className="bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 gap-2"
                        >
                            <Download className="h-4 w-4" />
                            Export 26Q
                        </Button>
                        <Button
                            variant="ghost"
                            onClick={() => setFilterOpen(!filterOpen)}
                            className={cn(
                                "gap-2",
                                filterOpen && "bg-amber-500/10 text-amber-500"
                            )}
                        >
                            <Filter className="h-4 w-4" />
                            Filters
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
                        {/* Filter Panel */}
                        <AnimatePresence>
                            {filterOpen && (
                                <motion.div
                                    initial={{ opacity: 0, height: 0 }}
                                    animate={{ opacity: 1, height: "auto" }}
                                    exit={{ opacity: 0, height: 0 }}
                                    className={`p-6 rounded-2xl border ${isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-white border-gray-200'} shadow-xl overflow-hidden`}
                                >
                                    <div className="flex items-end gap-4 flex-wrap">
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">Start Date</label>
                                            <input
                                                type="date"
                                                value={startDate}
                                                onChange={(e) => setStartDate(e.target.value)}
                                                className={`block px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-amber-500/20 ${isDark ? 'bg-[#111316] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200'}`}
                                            />
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-xs font-bold text-muted-foreground uppercase tracking-wider">End Date</label>
                                            <input
                                                type="date"
                                                value={endDate}
                                                onChange={(e) => setEndDate(e.target.value)}
                                                className={`block px-3 py-2 rounded-lg border text-sm outline-none focus:ring-2 focus:ring-amber-500/20 ${isDark ? 'bg-[#111316] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200'}`}
                                            />
                                        </div>
                                        <div className="flex gap-2">
                                            <Button onClick={applyFilters} className="bg-amber-500 hover:bg-amber-600">
                                                Apply Filters
                                            </Button>
                                            <Button variant="ghost" onClick={() => { setStartDate(""); setEndDate(""); fetchReport(); setFilterOpen(false); }}>
                                                Clear
                                            </Button>
                                        </div>
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* Summary Cards */}
                        {report && (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <Card className={`p-4 border-none shadow-md overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1 flex items-center justify-between">
                                        Total TDS Deducted
                                        <IndianRupee className="h-4 w-4 text-amber-500" />
                                    </p>
                                    <p className="text-2xl font-bold bg-gradient-to-r from-amber-400 to-orange-500 bg-clip-text text-transparent">
                                        {formatCurrency(report.totalTds)}
                                    </p>
                                    <div className="h-1 w-full bg-gradient-to-r from-amber-500/20 to-amber-500/5 mt-3" />
                                </Card>
                                <Card className={`p-4 border-none shadow-md overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1 flex items-center justify-between">
                                        Total Base Amount
                                        <TrendingUp className="h-4 w-4 text-blue-500" />
                                    </p>
                                    <p className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
                                        {formatCurrency(report.totalBase)}
                                    </p>
                                    <div className="h-1 w-full bg-gradient-to-r from-blue-500/20 to-blue-500/5 mt-3" />
                                </Card>
                                <Card className={`p-4 border-none shadow-md overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1 flex items-center justify-between">
                                        Bill Count
                                        <FileText className="h-4 w-4 text-emerald-500" />
                                    </p>
                                    <p className="text-2xl font-bold bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent">
                                        {report.billCount}
                                    </p>
                                    <div className="h-1 w-full bg-gradient-to-r from-emerald-500/20 to-emerald-500/5 mt-3" />
                                </Card>
                            </div>
                        )}

                        {/* Tabs content remains largely similar but with updated theming */}
                        <div className={`p-1 rounded-xl flex gap-1 ${isDark ? 'bg-[#1a1d21] border border-[#2d3136]' : 'bg-gray-100 border border-gray-200'}`}>
                            {tabs.map((tab) => (
                                <button
                                    key={tab.key}
                                    onClick={() => setActiveTab(tab.key)}
                                    className={`flex items-center gap-2 px-6 py-2 rounded-lg text-sm font-semibold transition-all ${activeTab === tab.key
                                        ? "bg-blue-600 text-white shadow-lg"
                                        : "text-muted-foreground hover:text-foreground"
                                        }`}
                                >
                                    <tab.icon className="h-4 w-4" />
                                    {tab.label}
                                </button>
                            ))}
                        </div>

                        {report && (
                            <Card className={`border-none shadow-xl overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                {loading ? (
                                    <div className="flex items-center justify-center h-64">
                                        <RefreshCw className="h-8 w-8 animate-spin text-amber-500" />
                                    </div>
                                ) : (
                                    <div className="overflow-x-auto">
                                        {/* Table logic same as before but with updated classes */}
                                        {activeTab === "summary" && (
                                            <div className="p-8 space-y-8">
                                                <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                                                    <div className="space-y-4">
                                                        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground border-l-2 border-amber-500 pl-3">Deductions by Section</h3>
                                                        <div className="space-y-2">
                                                            {report.bySection.map(s => (
                                                                <div key={s.section} className={`flex items-center justify-between p-4 rounded-xl border ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50'}`}>
                                                                    <span className="font-mono font-bold text-amber-500">{s.section}</span>
                                                                    <div className="text-right">
                                                                        <p className="font-bold">{formatCurrency(s.totalTds)}</p>
                                                                        <p className="text-[10px] text-muted-foreground">{s.count} Bills</p>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                    <div className="space-y-4">
                                                        <h3 className="text-sm font-bold uppercase tracking-widest text-muted-foreground border-l-2 border-blue-500 pl-3">Deductions by Quarter</h3>
                                                        <div className="space-y-2">
                                                            {report.byQuarter.map(q => (
                                                                <div key={`${q.quarter}-${q.financialYear}`} className={`flex items-center justify-between p-4 rounded-xl border ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50'}`}>
                                                                    <span className="font-bold text-blue-500">{q.quarter}FY{q.financialYear}</span>
                                                                    <div className="text-right">
                                                                        <p className="font-bold">{formatCurrency(q.totalTds)}</p>
                                                                        <p className="text-[10px] text-muted-foreground">{q.count} Bills</p>
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    </div>
                                                </div>

                                                <AnimatePresence>
                                                    {auditData && (
                                                        <motion.div
                                                            initial={{ opacity: 0, y: 20 }}
                                                            animate={{ opacity: 1, y: 0 }}
                                                            className={`p-6 rounded-2xl border ${isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-white border-gray-200'} shadow-lg space-y-4`}
                                                        >
                                                            <div className="flex items-center justify-between">
                                                                <div className="flex items-center gap-3">
                                                                    <div className={`p-2 rounded-lg ${auditData.complianceScore > 80 ? 'bg-emerald-500/20 text-emerald-500' : 'bg-amber-500/20 text-amber-500'}`}>
                                                                        <Sparkles className="h-5 w-5" />
                                                                    </div>
                                                                    <div>
                                                                        <h4 className="font-bold">AI Compliance Audit</h4>
                                                                        <p className="text-xs text-muted-foreground">{auditData.auditSummary}</p>
                                                                    </div>
                                                                </div>
                                                                <div className="text-right flex flex-col items-end">
                                                                    <div className="flex items-center gap-4">
                                                                        {auditData.totalInterest && parseFloat(auditData.totalInterest) > 0 && (
                                                                            <div className="text-right mr-4 pr-4 border-r border-[#2d3136]">
                                                                                <div className="text-lg font-bold text-rose-500">₹{parseFloat(auditData.totalInterest).toLocaleString('en-IN')}</div>
                                                                                <p className="text-[10px] uppercase font-bold text-muted-foreground">Estimated Interest</p>
                                                                            </div>
                                                                        )}
                                                                        <div className="text-right">
                                                                            <div className="text-2xl font-black text-blue-500">{auditData.complianceScore}%</div>
                                                                            <p className="text-[10px] uppercase font-bold text-muted-foreground">Compliance Score</p>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>

                                                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                                                {auditData.risks.map((risk: any, i: number) => (
                                                                    <div key={i} className={`p-3 rounded-xl border flex gap-3 ${risk.severity === 'CRITICAL' || risk.severity === 'HIGH'
                                                                        ? 'bg-rose-500/5 border-rose-500/20'
                                                                        : 'bg-amber-500/5 border-amber-500/20'
                                                                        }`}>
                                                                        <AlertTriangle className={`h-5 w-5 shrink-0 ${risk.severity === 'CRITICAL' || risk.severity === 'HIGH' ? 'text-rose-500' : 'text-amber-500'}`} />
                                                                        <div>
                                                                            <p className="text-xs font-bold leading-tight">{risk.message}</p>
                                                                            <Badge variant="outline" className={`mt-2 text-[10px] uppercase ${risk.severity === 'CRITICAL' || risk.severity === 'HIGH'
                                                                                ? 'text-rose-500 border-rose-500/30'
                                                                                : 'text-amber-500 border-amber-500/30'
                                                                                }`}>{risk.severity}</Badge>
                                                                        </div>
                                                                    </div>
                                                                ))}
                                                            </div>
                                                        </motion.div>
                                                    )}
                                                </AnimatePresence>

                                                {!auditData && (
                                                    <div className={`p-6 rounded-2xl border ${isDark ? 'bg-amber-500/5 border-amber-500/10' : 'bg-amber-50 border-amber-100'}`}>
                                                        <div className="flex gap-4">
                                                            <div className="p-2 rounded-lg bg-amber-500/20">
                                                                <AlertTriangle className="h-5 w-5 text-amber-500" />
                                                            </div>
                                                            <div>
                                                                <h3 className="font-bold text-amber-500">Compliance Audit Recommended</h3>
                                                                <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-amber-200/70' : 'text-amber-700'}`}>
                                                                    Run a "Deep Scan" to check for missing PANs, 194C aggregate limit risks, and interest liabilities.
                                                                    Our AI identifies high-risk vendors and approaching statutory deadlines.
                                                                </p>
                                                                <Button
                                                                    variant="link"
                                                                    onClick={handleDeepScan}
                                                                    className="p-0 h-auto text-amber-500 font-bold text-xs mt-2 underline"
                                                                >
                                                                    Start Compliance Audit Now
                                                                </Button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                )}
                                            </div>
                                        )}
                                        {/* Other tabs rendering follows same pattern as GST report */}
                                        {activeTab === "bills" && (
                                            <table className="w-full text-sm">
                                                <thead className={isDark ? "bg-[#111316]" : "bg-gray-50"}>
                                                    <tr>
                                                        <th className="p-4 pl-8 w-10">
                                                            <input
                                                                type="checkbox"
                                                                checked={selectedTransactions.length === report.bills.length && report.bills.length > 0}
                                                                onChange={(e) => {
                                                                    if (e.target.checked) setSelectedTransactions(report.bills.map(b => b.id));
                                                                    else setSelectedTransactions([]);
                                                                }}
                                                                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                            />
                                                        </th>
                                                        <th className="text-left p-4 font-bold uppercase text-[10px] tracking-widest">Bill Ref</th>
                                                        <th className="text-left p-4 font-bold uppercase text-[10px] tracking-widest">Date</th>
                                                        <th className="text-left p-4 font-bold uppercase text-[10px] tracking-widest">Vendor</th>
                                                        <th className="text-left p-4 font-bold uppercase text-[10px] tracking-widest">Nature of Payment</th>
                                                        <th className="text-left p-4 font-bold uppercase text-[10px] tracking-widest">Section</th>
                                                        <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">TDS Amt</th>
                                                        <th className="text-left p-4 font-bold uppercase text-[10px] tracking-widest pr-8">Filing Status</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {report.bills.map((b) => (
                                                        <tr key={b.id} className={cn(
                                                            "hover:bg-gray-50 dark:hover:bg-white/[0.02] border-b transition-colors",
                                                            selectedTransactions.includes(b.id) && (isDark ? "bg-blue-500/5" : "bg-blue-50"),
                                                            isDark ? 'border-[#2d3136]' : 'border-gray-100'
                                                        )}>
                                                            <td className="p-4 pl-8">
                                                                <input
                                                                    type="checkbox"
                                                                    checked={selectedTransactions.includes(b.id)}
                                                                    onChange={() => {
                                                                        if (selectedTransactions.includes(b.id)) {
                                                                            setSelectedTransactions(prev => prev.filter(id => id !== b.id));
                                                                        } else {
                                                                            setSelectedTransactions(prev => [...prev, b.id]);
                                                                        }
                                                                    }}
                                                                    className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                                                />
                                                            </td>
                                                            <td className="p-4 font-mono text-xs text-muted-foreground">{b.referenceNumber}</td>
                                                            <td className="p-4 text-xs">{new Date(b.date).toLocaleDateString()}</td>
                                                            <td className="p-4">
                                                                <p className="font-bold">{b.vendorName}</p>
                                                                <p className="text-[10px] font-mono text-muted-foreground">{b.pan || 'NO PAN'}</p>
                                                            </td>
                                                            <td className="p-4">
                                                                <p className="text-xs font-semibold">{b.natureOfPayment || 'N/A'}</p>
                                                            </td>
                                                            <td className="p-4">
                                                                <Badge variant="outline" className="font-mono text-amber-500 border-amber-500/30 bg-amber-500/5">
                                                                    {b.tdsSection}
                                                                </Badge>
                                                            </td>
                                                            <td className="p-4 text-right font-bold text-amber-500">{formatCurrency(b.tdsAmount)}</td>
                                                            <td className="p-4 pr-8">
                                                                {b.tdsChallan ? (
                                                                    <div className="flex flex-col gap-1">
                                                                        <Badge className="bg-emerald-500/10 text-emerald-500 border-emerald-500/20 gap-1 w-fit">
                                                                            <CheckCircle2 className="h-3 w-3" />
                                                                            Deposited
                                                                        </Badge>
                                                                        <p className="text-[9px] font-mono text-muted-foreground">
                                                                            BSR: {b.tdsChallan.bsrCode} | {new Date(b.tdsChallan.challanDate).toLocaleDateString()}
                                                                        </p>
                                                                    </div>
                                                                ) : (
                                                                    <Badge variant="outline" className="text-rose-500 border-rose-500/30 bg-rose-500/5">
                                                                        Pending
                                                                    </Badge>
                                                                )}
                                                            </td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                        {/* Logic for bySection, byVendor, byQuarter similar with new theming */}
                                        {activeTab === "bySection" && (
                                            <table className="w-full text-sm">
                                                <thead className={isDark ? "bg-[#111316]" : "bg-gray-50"}>
                                                    <tr>
                                                        <th className="text-left p-4 pl-8 font-bold uppercase text-[10px] tracking-widest">Section</th>
                                                        <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">Bills</th>
                                                        <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">Base Amount</th>
                                                        <th className="text-right p-4 pr-8 font-bold uppercase text-[10px] tracking-widest">TDS Deducted</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {report.bySection.map((s) => (
                                                        <tr key={s.section} className={`hover:bg-gray-50 dark:hover:bg-white/[0.02] border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                                            <td className="p-4 pl-8 font-mono font-bold text-amber-500">{s.section}</td>
                                                            <td className="p-4 text-right text-muted-foreground">{s.count}</td>
                                                            <td className="p-4 text-right">{formatCurrency(s.totalBase)}</td>
                                                            <td className="p-4 text-right pr-8 font-bold text-white">{formatCurrency(s.totalTds)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}

                                        {activeTab === "byVendor" && (
                                            <table className="w-full text-sm">
                                                <thead className={isDark ? "bg-[#111316]" : "bg-gray-50"}>
                                                    <tr>
                                                        <th className="text-left p-4 pl-8 font-bold uppercase text-[10px] tracking-widest">Vendor</th>
                                                        <th className="text-left p-4 font-bold uppercase text-[10px] tracking-widest">PAN</th>
                                                        <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">Bills</th>
                                                        <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">Base Amount</th>
                                                        <th className="text-right p-4 pr-8 font-bold uppercase text-[10px] tracking-widest">TDS Deducted</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {report.byVendor.map((v) => (
                                                        <tr key={v.vendorId} className={`hover:bg-gray-50 dark:hover:bg-white/[0.02] border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                                            <td className="p-4 pl-8">
                                                                <p className="font-bold">{v.vendorName}</p>
                                                            </td>
                                                            <td className="p-4 font-mono text-xs text-muted-foreground">{v.pan}</td>
                                                            <td className="p-4 text-right text-muted-foreground">{v.count}</td>
                                                            <td className="p-4 text-right">{formatCurrency(v.totalBase)}</td>
                                                            <td className="p-4 text-right pr-8 font-bold text-white">{formatCurrency(v.totalTds)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}

                                        {activeTab === "byQuarter" && (
                                            <table className="w-full text-sm">
                                                <thead className={isDark ? "bg-[#111316]" : "bg-gray-50"}>
                                                    <tr>
                                                        <th className="text-left p-4 pl-8 font-bold uppercase text-[10px] tracking-widest">Quarter</th>
                                                        <th className="text-left p-4 font-bold uppercase text-[10px] tracking-widest">FY</th>
                                                        <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">Bills</th>
                                                        <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">Base Amount</th>
                                                        <th className="text-right p-4 pr-8 font-bold uppercase text-[10px] tracking-widest">TDS Deducted</th>
                                                    </tr>
                                                </thead>
                                                <tbody>
                                                    {report.byQuarter.map((q) => (
                                                        <tr key={`${q.quarter}-${q.financialYear}`} className={`hover:bg-gray-50 dark:hover:bg-white/[0.02] border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                                            <td className="p-4 pl-8 font-bold text-blue-500">{q.quarter}</td>
                                                            <td className="p-4 text-muted-foreground">{q.financialYear}</td>
                                                            <td className="p-4 text-right text-muted-foreground">{q.count}</td>
                                                            <td className="p-4 text-right">{formatCurrency(q.totalBase)}</td>
                                                            <td className="p-4 text-right pr-8 font-bold text-white">{formatCurrency(q.totalTds)}</td>
                                                        </tr>
                                                    ))}
                                                </tbody>
                                            </table>
                                        )}
                                    </div>
                                )}
                            </Card>
                        )}
                    </div>
                </main>

                {/* Record Challan Modal */}
                {challanDialogOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className={`w-full max-w-lg p-6 rounded-2xl shadow-2xl border ${isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-white'}`}
                        >
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 rounded-lg bg-blue-500/20">
                                        <CheckCircle2 className="h-5 w-5 text-blue-500" />
                                    </div>
                                    <h3 className="text-lg font-bold">Record TDS Challan</h3>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => setChallanDialogOpen(false)}>
                                    <X className="h-5 w-5" />
                                </Button>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-muted-foreground uppercase">BSR Code (7 Digits)</label>
                                    <input
                                        type="text"
                                        maxLength={7}
                                        value={bsrCode}
                                        onChange={(e) => setBsrCode(e.target.value)}
                                        className={`w-full px-4 py-2 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500/20 ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50'}`}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-muted-foreground uppercase">Challan Number (5 Digits)</label>
                                    <input
                                        type="text"
                                        maxLength={5}
                                        value={challanNumber}
                                        onChange={(e) => setChallanNumber(e.target.value)}
                                        className={`w-full px-4 py-2 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500/20 ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50'}`}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-muted-foreground uppercase">Challan Date</label>
                                    <input
                                        type="date"
                                        value={challanDate}
                                        onChange={(e) => setChallanDate(e.target.value)}
                                        className={`w-full px-4 py-2 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500/20 ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50'}`}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-muted-foreground uppercase">Bank Name</label>
                                    <input
                                        type="text"
                                        value={bankName}
                                        onChange={(e) => setBankName(e.target.value)}
                                        className={`w-full px-4 py-2 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500/20 ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50'}`}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-muted-foreground uppercase">Income Tax (TDS)</label>
                                    <input
                                        type="number"
                                        value={challanAmount}
                                        onChange={(e) => setChallanAmount(Number(e.target.value))}
                                        className={`w-full px-4 py-2 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500/20 ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50'}`}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-muted-foreground uppercase">Interest</label>
                                    <input
                                        type="number"
                                        value={challanInterest}
                                        onChange={(e) => setChallanInterest(Number(e.target.value))}
                                        className={`w-full px-4 py-2 rounded-lg border outline-none focus:ring-2 focus:ring-blue-500/20 ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50'}`}
                                    />
                                </div>
                            </div>

                            <div className={`mt-6 p-4 rounded-xl flex items-center justify-between ${isDark ? 'bg-blue-500/10' : 'bg-blue-50'}`}>
                                <span className="text-sm font-bold text-blue-500">Total Deposit Amount</span>
                                <span className="text-xl font-black text-blue-500">{formatCurrency(challanAmount + challanInterest + challanFee)}</span>
                            </div>

                            <div className="flex gap-3 mt-8">
                                <Button
                                    variant="outline"
                                    onClick={() => setChallanDialogOpen(false)}
                                    className="flex-1 h-12"
                                >
                                    Cancel
                                </Button>
                                <Button
                                    onClick={handleRecordChallan}
                                    disabled={submittingChallan || !bsrCode || !challanNumber || !challanDate}
                                    className="flex-1 bg-blue-600 hover:bg-blue-700 h-12 shadow-lg shadow-blue-600/20"
                                >
                                    {submittingChallan ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <CheckCircle2 className="h-4 w-4 mr-2" />}
                                    Confirm Deposit
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                )}

                {/* Export 26Q Modal */}
                {exportOpen && (
                    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
                        <motion.div
                            initial={{ opacity: 0, scale: 0.95 }}
                            animate={{ opacity: 1, scale: 1 }}
                            className={`w-full max-w-md p-6 rounded-2xl shadow-2xl border ${isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-white'}`}
                        >
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 rounded-lg bg-emerald-500/20">
                                        <Download className="h-5 w-5 text-emerald-500" />
                                    </div>
                                    <h3 className="text-lg font-bold">Export Form 26Q</h3>
                                </div>
                                <Button variant="ghost" size="icon" onClick={() => setExportOpen(false)}>
                                    <X className="h-5 w-5" />
                                </Button>
                            </div>

                            <div className="space-y-4">
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-muted-foreground uppercase">Financial Year</label>
                                    <input
                                        type="text"
                                        value={exportFY}
                                        onChange={(e) => setExportFY(e.target.value)}
                                        placeholder="e.g. 2025-26"
                                        className={`w-full px-4 py-2 rounded-lg border outline-none focus:ring-2 focus:ring-emerald-500/20 ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50'}`}
                                    />
                                </div>
                                <div className="space-y-2">
                                    <label className="text-xs font-bold text-muted-foreground uppercase">Quarter</label>
                                    <div className="grid grid-cols-4 gap-2">
                                        {["Q1", "Q2", "Q3", "Q4"].map((q) => (
                                            <button
                                                key={q}
                                                onClick={() => setExportQuarter(q)}
                                                className={`py-2 rounded-lg text-sm font-bold transition-all ${exportQuarter === q
                                                    ? "bg-emerald-600 text-white shadow-lg shadow-emerald-600/20"
                                                    : isDark ? "bg-[#111316] text-muted-foreground hover:bg-[#252830]" : "bg-gray-100"
                                                    }`}
                                            >
                                                {q}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            </div>

                            <div className="flex flex-col gap-2 mt-8">
                                <Button
                                    onClick={handleExport26Q}
                                    disabled={exporting || !exportFY}
                                    className="w-full bg-emerald-600 hover:bg-emerald-700 h-12"
                                >
                                    {exporting ? <RefreshCw className="h-4 w-4 animate-spin mr-2" /> : <Download className="h-4 w-4 mr-2" />}
                                    Download .TXT (NSDL Format)
                                </Button>
                                <Button
                                    variant="outline"
                                    onClick={handleExportExcel}
                                    disabled={exporting || !exportFY}
                                    className={`w-full h-12 ${isDark ? 'border-[#2d3136] hover:bg-[#252830]' : ''}`}
                                >
                                    Download Audit Excel
                                </Button>
                            </div>
                        </motion.div>
                    </div>
                )}
            </div>
        </div>
    );
}
