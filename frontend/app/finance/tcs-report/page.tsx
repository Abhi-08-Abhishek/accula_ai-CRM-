"use client";

import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { tcsApi } from "@/lib/api-client";
import { motion, AnimatePresence } from "framer-motion";
import {
    Calculator, Filter, Download, ChevronDown, Building2, FileText,
    Calendar, TrendingUp, IndianRupee, AlertTriangle, CheckCircle2,
    FileSpreadsheet, Sparkles, Loader2, Search, Shield, ShieldAlert,
    ShieldCheck, Users, Eye, AlertCircle, Clock, ArrowUpRight,
    ChevronRight, BarChart3, Activity, Zap, RefreshCw
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { Sidebar } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
    Dialog, DialogContent, DialogDescription, DialogFooter,
    DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

// ── Types ──
interface TCSInvoice {
    id: string; invoiceNumber: string; date: string; customerName: string;
    customerId: string; pan: string | null; gstin: string | null;
    amount: number; tcsSection: string; tcsRate: number; tcsAmount: number;
    totalAmount: number; natureOfCollection?: string; status: string;
}
interface SectionSummary {
    section: string; description: string; natureOfCollection: string;
    rate: number; totalTcs: number; totalBase: number; count: number;
}
interface CustomerSummary {
    customerId: string; customerName: string; pan: string | null;
    gstin: string | null; tcsSection: string | null;
    totalTcs: number; totalBase: number; count: number;
}
interface QuarterSummary {
    quarter: string; financialYear: string; period: string;
    depositDueDate: string; statementDueDate: string;
    totalTcs: number; totalBase: number; count: number;
}
interface CustomerAggregate {
    customerId: string; customerName: string; pan: string | null;
    gstin: string | null; tcsSection: string | null;
    fyAggregate: number; tcsCollected: number; threshold: number;
    progress: number; invoiceCount: number; status: string; hasPan: boolean;
}
interface ComplianceAlert {
    type: string; severity: string; message: string;
    customerId: string; action: string;
}
interface ComplianceSummary {
    score: number; totalCustomers: number; compliant: number;
    atRisk: number; nonCompliant: number; missingPan: number; totalAlerts: number;
}
interface TCSReport {
    totalTcs: number; totalBase: number; invoiceCount: number;
    financialYear: string;
    bySection: SectionSummary[]; byCustomer: CustomerSummary[];
    byQuarter: QuarterSummary[]; invoices: TCSInvoice[];
    customerAggregates: CustomerAggregate[];
    complianceAlerts: ComplianceAlert[];
    complianceSummary: ComplianceSummary;
}

type TabKey = "overview" | "aggregates" | "bySection" | "byCustomer" | "byQuarter" | "invoices" | "alerts";

export default function TCSReportPage() {
    const router = useRouter();
    const { activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const [report, setReport] = useState<TCSReport | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<TabKey>("overview");
    const [filterOpen, setFilterOpen] = useState(false);
    const [exporting, setExporting] = useState(false);
    const [isScanning, setIsScanning] = useState(false);
    const [auditData, setAuditData] = useState<any>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [downloadingCert, setDownloadingCert] = useState<string | null>(null);

    // FY selector
    const currentYear = new Date().getFullYear();
    const currentMonth = new Date().getMonth();
    const defaultFY = currentMonth >= 3 ? `${currentYear}-${currentYear + 1}` : `${currentYear - 1}-${currentYear}`;
    const [selectedFY, setSelectedFY] = useState(defaultFY);

    const fyOptions = useMemo(() => {
        const opts = [];
        for (let i = 0; i < 5; i++) {
            const y = currentYear - i;
            opts.push(`${y}-${y + 1}`);
            if (i > 0) opts.push(`${y - 1}-${y}`);
        }
        return [...new Set(opts)].sort().reverse();
    }, [currentYear]);

    useEffect(() => { fetchReport(); }, [selectedFY]);

    const fetchReport = async () => {
        setLoading(true);
        try {
            const res = await tcsApi.getReport({ financialYear: selectedFY });
            setReport(res.data.report);
        } catch (err) {
            console.error("Failed to fetch TCS report:", err);
        } finally {
            setLoading(false);
        }
    };

    const handleDeepScan = async () => {
        setIsScanning(true);
        try {
            const res = await tcsApi.runDeepScan();
            setAuditData(res.data.audit);
        } catch (err) {
            console.error("Deep scan failed:", err);
        } finally {
            setIsScanning(false);
        }
    };

    const handleExport = async () => {
        setExporting(true);
        try {
            const res = await tcsApi.exportExcel({ financialYear: selectedFY });
            const url = window.URL.createObjectURL(new Blob([JSON.stringify(res.data, null, 2)], { type: 'application/json' }));
            const link = document.createElement('a');
            link.href = url;
            link.setAttribute('download', `TCS_Report_${selectedFY}_${new Date().toISOString().split('T')[0]}.json`);
            document.body.appendChild(link);
            link.click();
            link.remove();
        } catch (err) {
            console.error("Export failed:", err);
        } finally {
            setExporting(false);
        }
    };

    const handleDownloadCertificate = async (customerId: string, customerName: string) => {
        setDownloadingCert(customerId);
        try {
            const res = await tcsApi.generateCertificate({ customerId, financialYear: selectedFY, quarter: 'Q1' });

            // Extract filename from Content-Disposition header (server-authoritative)
            const disposition = res.headers?.['content-disposition'] || '';
            const fileNameMatch = disposition.match(/filename[^;=\n]*=(['"]?)([^'";\n]*)\1/);
            const fileName = fileNameMatch?.[2] || `Form27D_${customerName.replace(/\s+/g, '_')}.pdf`;

            // res.data is already a Blob when responseType is 'blob'
            const blob = res.data instanceof Blob ? res.data : new Blob([res.data], { type: 'application/pdf' });
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = fileName;
            document.body.appendChild(link);
            link.click();
            link.remove();
            window.URL.revokeObjectURL(url);
        } catch (err) {
            console.error("Certificate download failed:", err);
        } finally {
            setDownloadingCert(null);
        }
    };

    const fmt = (val: number) => new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 }).format(val);
    const fmtLakh = (val: number) => `₹${(val / 100000).toFixed(1)}L`;

    const filteredInvoices = useMemo(() => {
        if (!report?.invoices) return [];
        if (!searchQuery) return report.invoices;
        const q = searchQuery.toLowerCase();
        return report.invoices.filter(inv =>
            inv.invoiceNumber.toLowerCase().includes(q) ||
            inv.customerName?.toLowerCase().includes(q) ||
            inv.pan?.toLowerCase().includes(q)
        );
    }, [report?.invoices, searchQuery]);

    const tabs: { key: TabKey; label: string; icon: any; count?: number }[] = [
        { key: "overview", label: "Overview", icon: BarChart3 },
        { key: "aggregates", label: "Threshold Tracker", icon: Activity, count: report?.customerAggregates?.length },
        { key: "alerts", label: "Alerts", icon: ShieldAlert, count: report?.complianceAlerts?.length },
        { key: "bySection", label: "By Section", icon: Calculator },
        { key: "byCustomer", label: "By Customer", icon: Users },
        { key: "byQuarter", label: "Quarterly (27EQ)", icon: Calendar },
        { key: "invoices", label: "Invoices", icon: FileText, count: report?.invoiceCount },
    ];

    const getScoreColor = (score: number) => {
        if (score >= 90) return 'text-emerald-400';
        if (score >= 70) return 'text-amber-400';
        return 'text-red-400';
    };
    const getScoreBg = (score: number) => {
        if (score >= 90) return 'from-emerald-500/20 to-emerald-500/5';
        if (score >= 70) return 'from-amber-500/20 to-amber-500/5';
        return 'from-red-500/20 to-red-500/5';
    };
    const getStatusBadge = (status: string) => {
        switch (status) {
            case 'exceeded': return <Badge className="bg-red-500/15 text-red-400 border-red-500/30 text-[10px]">Exceeded</Badge>;
            case 'approaching': return <Badge className="bg-amber-500/15 text-amber-400 border-amber-500/30 text-[10px]">Approaching</Badge>;
            case 'monitor': return <Badge className="bg-blue-500/15 text-blue-400 border-blue-500/30 text-[10px]">Monitor</Badge>;
            default: return <Badge className="bg-emerald-500/15 text-emerald-400 border-emerald-500/30 text-[10px]">Safe</Badge>;
        }
    };
    const getSeverityColor = (sev: string) => {
        switch (sev) {
            case 'CRITICAL': return 'border-red-500/40 bg-red-500/10';
            case 'HIGH': return 'border-orange-500/40 bg-orange-500/10';
            case 'MEDIUM': return 'border-amber-500/40 bg-amber-500/10';
            default: return 'border-blue-500/40 bg-blue-500/10';
        }
    };
    const getSeverityDot = (sev: string) => {
        switch (sev) {
            case 'CRITICAL': return 'bg-red-500';
            case 'HIGH': return 'bg-orange-500';
            case 'MEDIUM': return 'bg-amber-500';
            default: return 'bg-blue-500';
        }
    };

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#0f1115]' : 'bg-gray-50'}`}>
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* ── Header ── */}
                <header className={`h-16 flex items-center justify-between px-8 border-b sticky top-0 z-10 backdrop-blur-md ${isDark ? 'bg-[#1a1d21]/80 border-[#2d3136]' : 'bg-white/80 border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-xl bg-gradient-to-br ${isDark ? 'from-indigo-500/20 to-purple-500/10' : 'from-indigo-50 to-purple-50'}`}>
                            <Shield className="w-5 h-5 text-indigo-500" />
                        </div>
                        <div>
                            <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'} flex items-center gap-2`}>
                                TCS Compliance
                                <Badge variant="outline" className="text-[10px] font-mono py-0 h-5 border-indigo-500/30 text-indigo-500">Section 206C</Badge>
                            </h1>
                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                Tax Collected at Source — Zoho-style Reporting & Compliance
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        {/* FY Selector */}
                        <Select value={selectedFY} onValueChange={setSelectedFY}>
                            <SelectTrigger className={cn("w-[160px] h-9 text-xs font-mono", isDark ? "bg-slate-900/50 border-slate-700/50" : "bg-white border-gray-200")}>
                                <Calendar className="w-3.5 h-3.5 mr-1.5 text-indigo-500" />
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                {fyOptions.map(fy => (
                                    <SelectItem key={fy} value={fy} className="text-xs font-mono">FY {fy}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>

                        <Button variant="outline" size="sm" onClick={fetchReport} disabled={loading} className={cn("h-9 gap-1.5", isDark ? "bg-slate-900/50 border-slate-700/50" : "")}>
                            <RefreshCw className={cn("w-3.5 h-3.5", loading && "animate-spin")} />
                        </Button>

                        <Button size="sm" onClick={handleExport} disabled={exporting} className="h-9 bg-indigo-600 hover:bg-indigo-700 text-white shadow-lg shadow-indigo-500/20 gap-1.5">
                            <FileSpreadsheet className="w-3.5 h-3.5" />
                            Export
                        </Button>

                        <Button size="sm" onClick={handleDeepScan} disabled={isScanning} className="h-9 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white shadow-lg shadow-purple-500/20 gap-1.5">
                            <Sparkles className={cn("w-3.5 h-3.5", isScanning && "animate-spin")} />
                            Deep Scan
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">

                        {/* ── Deep Scan Results ── */}
                        <AnimatePresence>
                            {(auditData || isScanning) && (
                                <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden">
                                    <Card className={cn("border shadow-2xl relative overflow-hidden", isDark ? "bg-gradient-to-br from-indigo-950/30 to-purple-950/20 border-indigo-500/20" : "bg-gradient-to-br from-indigo-50/80 to-purple-50/50 border-indigo-200")}>
                                        <div className="absolute top-0 right-0 p-6 opacity-5"><Sparkles className="w-40 h-40" /></div>
                                        <CardHeader className="relative z-10 pb-3">
                                            <div className="flex items-center justify-between">
                                                <div className="flex items-center gap-3">
                                                    <div className="p-2.5 bg-gradient-to-br from-indigo-500/30 to-purple-500/20 rounded-xl">
                                                        <Sparkles className="w-5 h-5 text-indigo-400" />
                                                    </div>
                                                    <div>
                                                        <CardTitle className="text-lg">AI Compliance Audit</CardTitle>
                                                        <CardDescription className="text-xs">Real-time analysis of TCS compliance for FY {selectedFY}</CardDescription>
                                                    </div>
                                                </div>
                                                {auditData && (
                                                    <div className="text-right">
                                                        <div className={cn("text-4xl font-black", getScoreColor(auditData.complianceScore))}>{auditData.complianceScore}%</div>
                                                        <div className="text-[9px] uppercase font-bold tracking-[0.2em] opacity-50">Compliance Score</div>
                                                    </div>
                                                )}
                                            </div>
                                        </CardHeader>
                                        <CardContent className="relative z-10">
                                            {isScanning ? (
                                                <div className="flex flex-col items-center justify-center py-10 space-y-4">
                                                    <div className="relative">
                                                        <div className="w-14 h-14 border-[3px] border-indigo-500/20 border-t-indigo-500 rounded-full animate-spin" />
                                                        <Zap className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-5 h-5 text-indigo-400" />
                                                    </div>
                                                    <p className="text-sm font-medium opacity-70">Analyzing compliance data...</p>
                                                </div>
                                            ) : auditData && (
                                                <div className="space-y-4">
                                                    <p className="text-sm opacity-70">{auditData.auditSummary}</p>
                                                    <div className="grid grid-cols-4 gap-3">
                                                        {[
                                                            { label: 'Total Customers', value: auditData.metrics?.totalCustomers || 0, color: 'text-blue-400' },
                                                            { label: 'Compliant', value: auditData.metrics?.compliant || 0, color: 'text-emerald-400' },
                                                            { label: 'At Risk', value: auditData.metrics?.atRisk || 0, color: 'text-amber-400' },
                                                            { label: 'Missing PAN', value: auditData.metrics?.missingPan || 0, color: 'text-red-400' },
                                                        ].map((m, i) => (
                                                            <div key={i} className={cn("p-3 rounded-xl text-center", isDark ? "bg-black/30" : "bg-white/50")}>
                                                                <div className={cn("text-2xl font-black", m.color)}>{m.value}</div>
                                                                <div className="text-[10px] uppercase font-bold tracking-wider opacity-50">{m.label}</div>
                                                            </div>
                                                        ))}
                                                    </div>
                                                    {auditData.risks?.length > 0 && (
                                                        <div className="space-y-2 pt-2">
                                                            <div className="text-[10px] uppercase font-bold tracking-[0.15em] opacity-40 flex items-center gap-1.5">
                                                                <AlertTriangle className="w-3 h-3 text-amber-400" /> Action Items
                                                            </div>
                                                            {auditData.risks.slice(0, 4).map((risk: any, i: number) => (
                                                                <div key={i} className={cn("p-3 rounded-lg flex gap-3 items-start border", getSeverityColor(risk.severity))}>
                                                                    <div className={cn("mt-1.5 w-2 h-2 rounded-full flex-shrink-0", getSeverityDot(risk.severity))} />
                                                                    <div>
                                                                        <p className="text-xs font-medium">{risk.message}</p>
                                                                        {risk.action && <p className="text-[10px] opacity-50 mt-1">{risk.action}</p>}
                                                                    </div>
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>
                                            )}
                                        </CardContent>
                                    </Card>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {/* ── Metric Cards (matching TDS report style) ── */}
                        {report && (
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                <Card className={`p-4 border-none shadow-md overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1 flex items-center justify-between">
                                        Total TCS Collected
                                        <IndianRupee className="h-4 w-4 text-indigo-500" />
                                    </p>
                                    <p className="text-2xl font-bold bg-gradient-to-r from-indigo-400 to-purple-500 bg-clip-text text-transparent">
                                        {fmt(report.totalTcs)}
                                    </p>
                                    <div className="h-1 w-full bg-gradient-to-r from-indigo-500/20 to-indigo-500/5 mt-3" />
                                </Card>
                                <Card className={`p-4 border-none shadow-md overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1 flex items-center justify-between">
                                        Total Base Amount
                                        <TrendingUp className="h-4 w-4 text-blue-500" />
                                    </p>
                                    <p className="text-2xl font-bold bg-gradient-to-r from-blue-400 to-indigo-500 bg-clip-text text-transparent">
                                        {fmt(report.totalBase)}
                                    </p>
                                    <div className="h-1 w-full bg-gradient-to-r from-blue-500/20 to-blue-500/5 mt-3" />
                                </Card>
                                <Card className={`p-4 border-none shadow-md overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest mb-1 flex items-center justify-between">
                                        Invoice Count
                                        <FileText className="h-4 w-4 text-emerald-500" />
                                    </p>
                                    <p className="text-2xl font-bold bg-gradient-to-r from-emerald-400 to-teal-500 bg-clip-text text-transparent">
                                        {report.invoiceCount}
                                    </p>
                                    <div className="h-1 w-full bg-gradient-to-r from-emerald-500/20 to-emerald-500/5 mt-3" />
                                </Card>
                            </div>
                        )}

                        {/* ── Tabs ── */}
                        <div className="space-y-4">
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
                                        {tab.count !== undefined && tab.count > 0 && (
                                            <span className={cn("ml-1 px-1.5 py-0.5 rounded-full text-[9px] font-bold",
                                                activeTab === tab.key ? "bg-white/20" : isDark ? "bg-slate-700" : "bg-gray-200"
                                            )}>{tab.count}</span>
                                        )}
                                    </button>
                                ))}
                            </div>

                            <AnimatePresence mode="wait">
                                <motion.div key={activeTab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>

                                    {/* ── OVERVIEW TAB ── */}
                                    {activeTab === "overview" && (
                                        <Card className={cn("border shadow-2xl overflow-hidden", isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-200")}>
                                            <CardContent className="p-0">
                                                <table className="w-full text-left border-collapse">
                                                    <thead className={cn(isDark ? "bg-slate-800/40" : "bg-slate-50")}>
                                                        <tr>
                                                            <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">TCS Section</th>
                                                            <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Nature of Collection</th>
                                                            <th className="p-4 text-center text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Invoices</th>
                                                            <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Base Amount</th>
                                                            <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">TCS Collected</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className={cn("divide-y", isDark ? "divide-slate-800/50" : "divide-gray-100")}>
                                                        {report?.bySection?.map((item, i) => (
                                                            <tr key={i} className="hover:bg-indigo-500/5 transition-colors">
                                                                <td className="p-4">
                                                                    <div className="flex items-center gap-2">
                                                                        <div className="w-2 h-2 rounded-full bg-indigo-500" />
                                                                        <span className="font-bold text-sm">{item.section}</span>
                                                                    </div>
                                                                </td>
                                                                <td className="p-4 text-xs opacity-60">{item.description || item.natureOfCollection}</td>
                                                                <td className="p-4 text-center text-sm font-mono">{item.count}</td>
                                                                <td className="p-4 text-right text-sm font-mono opacity-70">{fmt(item.totalBase)}</td>
                                                                <td className="p-4 text-right text-sm font-bold text-indigo-400">{fmt(item.totalTcs)}</td>
                                                            </tr>
                                                        ))}
                                                        {(!report?.bySection || report.bySection.length === 0) && (
                                                            <tr><td colSpan={5} className="p-12 text-center opacity-40">No TCS data for this period</td></tr>
                                                        )}
                                                    </tbody>
                                                    {report?.bySection && report.bySection.length > 0 && (
                                                        <tfoot className={cn(isDark ? "bg-indigo-950/20" : "bg-indigo-50/50")}>
                                                            <tr>
                                                                <td colSpan={2} className="p-4 text-sm font-bold">Total</td>
                                                                <td className="p-4 text-center text-sm font-bold">{report.invoiceCount}</td>
                                                                <td className="p-4 text-right text-sm font-bold">{fmt(report.totalBase)}</td>
                                                                <td className="p-4 text-right text-sm font-black text-indigo-400">{fmt(report.totalTcs)}</td>
                                                            </tr>
                                                        </tfoot>
                                                    )}
                                                </table>
                                            </CardContent>
                                        </Card>
                                    )}

                                    {/* ── THRESHOLD TRACKER TAB ── */}
                                    {activeTab === "aggregates" && (
                                        <div className="space-y-4">
                                            <div className="flex items-center justify-between">
                                                <div>
                                                    <h3 className="text-sm font-bold opacity-80">Customer Threshold Tracker</h3>
                                                    <p className="text-xs opacity-40">FY aggregate sales vs ₹50L threshold per customer (Section 206C(1H))</p>
                                                </div>
                                            </div>
                                            <div className="grid gap-3">
                                                {report?.customerAggregates?.map((agg) => (
                                                    <Card key={agg.customerId} className={cn("border shadow-lg overflow-hidden transition-all hover:shadow-xl", isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-200")}>
                                                        <CardContent className="p-5">
                                                            <div className="flex items-center justify-between mb-3">
                                                                <div className="flex items-center gap-3">
                                                                    <div className={cn("p-2.5 rounded-xl", isDark ? "bg-slate-800" : "bg-gray-100")}>
                                                                        <Building2 className="w-4 h-4 text-slate-400" />
                                                                    </div>
                                                                    <div>
                                                                        <div className="font-bold text-sm">{agg.customerName}</div>
                                                                        <div className="flex items-center gap-3 mt-0.5">
                                                                            <span className="text-[10px] font-mono opacity-40">PAN: {agg.pan || 'N/A'}</span>
                                                                            {agg.gstin && <span className="text-[10px] font-mono opacity-40">GSTIN: {agg.gstin}</span>}
                                                                            <span className="text-[10px] font-mono opacity-40">{agg.invoiceCount} invoices</span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div className="flex items-center gap-3">
                                                                    {!agg.hasPan && <Badge className="bg-red-500/15 text-red-400 border-red-500/30 text-[9px]">No PAN</Badge>}
                                                                    {getStatusBadge(agg.status)}
                                                                </div>
                                                            </div>

                                                            {/* Progress Bar */}
                                                            <div className="space-y-2">
                                                                <div className="flex justify-between text-xs">
                                                                    <span className="opacity-50">FY Aggregate: <span className="font-bold opacity-100">{fmt(agg.fyAggregate)}</span></span>
                                                                    <span className="opacity-50">Threshold: <span className="font-bold opacity-100">{fmtLakh(agg.threshold)}</span></span>
                                                                </div>
                                                                <div className={cn("h-2.5 rounded-full overflow-hidden", isDark ? "bg-slate-800" : "bg-gray-200")}>
                                                                    <motion.div
                                                                        className={cn("h-full rounded-full transition-colors", agg.status === 'exceeded' ? "bg-red-500" : agg.status === 'approaching' ? "bg-amber-500" : agg.status === 'monitor' ? "bg-blue-500" : "bg-emerald-500")}
                                                                        initial={{ width: 0 }}
                                                                        animate={{ width: `${Math.min(agg.progress, 100)}%` }}
                                                                        transition={{ duration: 0.8, ease: "easeOut" }}
                                                                    />
                                                                </div>
                                                                <div className="flex justify-between text-[10px]">
                                                                    <span className="font-bold opacity-60">{agg.progress.toFixed(1)}% of threshold</span>
                                                                    <span className="font-bold text-emerald-400">TCS: {fmt(agg.tcsCollected)}</span>
                                                                </div>
                                                            </div>
                                                        </CardContent>
                                                    </Card>
                                                ))}
                                                {(!report?.customerAggregates || report.customerAggregates.length === 0) && (
                                                    <Card className={cn("border", isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-200")}>
                                                        <CardContent className="p-12 text-center">
                                                            <Users className="w-10 h-10 mx-auto mb-3 text-slate-600" />
                                                            <p className="font-medium">No TCS-enabled customers found</p>
                                                            <p className="text-xs opacity-40 mt-1">Enable TCS for customers in their profile settings</p>
                                                        </CardContent>
                                                    </Card>
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {/* ── ALERTS TAB ── */}
                                    {activeTab === "alerts" && (
                                        <div className="space-y-3">
                                            {report?.complianceAlerts?.map((alert, i) => (
                                                <Card key={i} className={cn("border transition-all hover:shadow-lg", getSeverityColor(alert.severity), isDark ? "" : "")}>
                                                    <CardContent className="p-4 flex items-start gap-4">
                                                        <div className={cn("mt-0.5 w-3 h-3 rounded-full flex-shrink-0", getSeverityDot(alert.severity))} />
                                                        <div className="flex-1">
                                                            <div className="flex items-center gap-2 mb-1">
                                                                <Badge variant="outline" className="text-[9px] font-mono">{alert.type.replace(/_/g, ' ')}</Badge>
                                                                <Badge className={cn("text-[9px]", alert.severity === 'CRITICAL' ? "bg-red-500/20 text-red-400 border-red-500/30" : alert.severity === 'HIGH' ? "bg-orange-500/20 text-orange-400 border-orange-500/30" : "bg-amber-500/20 text-amber-400 border-amber-500/30")}>{alert.severity}</Badge>
                                                            </div>
                                                            <p className="text-sm font-medium">{alert.message}</p>
                                                            {alert.action && <p className="text-xs opacity-50 mt-1.5 flex items-center gap-1"><ChevronRight className="w-3 h-3" />{alert.action}</p>}
                                                        </div>
                                                    </CardContent>
                                                </Card>
                                            ))}
                                            {(!report?.complianceAlerts || report.complianceAlerts.length === 0) && (
                                                <Card className={cn("border", isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-200")}>
                                                    <CardContent className="p-12 text-center">
                                                        <CheckCircle2 className="w-12 h-12 mx-auto mb-3 text-emerald-500" />
                                                        <p className="font-bold text-lg">All Clear!</p>
                                                        <p className="text-xs opacity-40 mt-1">No compliance alerts for FY {selectedFY}</p>
                                                    </CardContent>
                                                </Card>
                                            )}
                                        </div>
                                    )}

                                    {/* ── BY SECTION TAB ── */}
                                    {activeTab === "bySection" && (
                                        <Card className={cn("border shadow-2xl overflow-hidden", isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-200")}>
                                            <CardContent className="p-0">
                                                <table className="w-full text-left border-collapse">
                                                    <thead className={cn(isDark ? "bg-slate-800/40" : "bg-slate-50")}>
                                                        <tr>
                                                            <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Section</th>
                                                            <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Nature</th>
                                                            <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50 text-center">Rate</th>
                                                            <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50 text-center">Count</th>
                                                            <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Base Amount</th>
                                                            <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">TCS Collected</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className={cn("divide-y", isDark ? "divide-slate-800/50" : "divide-gray-100")}>
                                                        {report?.bySection?.map((s, i) => (
                                                            <tr key={i} className="hover:bg-indigo-500/5 transition-colors">
                                                                <td className="p-4 font-bold text-sm"><div className="flex items-center gap-2"><div className="w-2 h-2 rounded-full bg-indigo-500" />{s.section}</div></td>
                                                                <td className="p-4 text-xs opacity-60">{s.natureOfCollection}</td>
                                                                <td className="p-4 text-center text-xs font-mono">{s.rate}%</td>
                                                                <td className="p-4 text-center text-sm font-mono">{s.count}</td>
                                                                <td className="p-4 text-right text-sm font-mono opacity-70">{fmt(s.totalBase)}</td>
                                                                <td className="p-4 text-right text-sm font-bold text-indigo-400">{fmt(s.totalTcs)}</td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </CardContent>
                                        </Card>
                                    )}

                                    {/* ── BY CUSTOMER TAB ── */}
                                    {activeTab === "byCustomer" && (
                                        <Card className={cn("border shadow-2xl overflow-hidden", isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-200")}>
                                            <CardContent className="p-0">
                                                <table className="w-full text-left border-collapse">
                                                    <thead className={cn(isDark ? "bg-slate-800/40" : "bg-slate-50")}>
                                                        <tr>
                                                            <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Customer</th>
                                                            <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">PAN</th>
                                                            <th className="p-4 text-center text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Invoices</th>
                                                            <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Taxable Value</th>
                                                            <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">TCS Collected</th>
                                                            <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Form 27D</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody className={cn("divide-y", isDark ? "divide-slate-800/50" : "divide-gray-100")}>
                                                        {report?.byCustomer?.map((cust) => (
                                                            <tr key={cust.customerId} className="hover:bg-indigo-500/5 transition-colors">
                                                                <td className="p-4">
                                                                    <div className="flex items-center gap-2">
                                                                        <Building2 className="w-4 h-4 text-slate-500 flex-shrink-0" />
                                                                        <div>
                                                                            <span className="font-bold text-sm">{cust.customerName}</span>
                                                                            {!cust.pan && <Badge className="ml-2 bg-red-500/15 text-red-400 border-red-500/30 text-[8px]">No PAN</Badge>}
                                                                        </div>
                                                                    </div>
                                                                </td>
                                                                <td className="p-4 font-mono text-xs opacity-50 uppercase">{cust.pan || '—'}</td>
                                                                <td className="p-4 text-center text-sm font-mono">{cust.count}</td>
                                                                <td className="p-4 text-right text-sm font-mono opacity-70">{fmt(cust.totalBase)}</td>
                                                                <td className="p-4 text-right text-sm font-bold text-amber-400">{fmt(cust.totalTcs)}</td>
                                                                <td className="p-4 text-right">
                                                                    <Button size="sm" variant="outline" onClick={() => handleDownloadCertificate(cust.customerId, cust.customerName)} disabled={downloadingCert === cust.customerId} className="h-7 text-[10px] gap-1">
                                                                        {downloadingCert === cust.customerId ? <Loader2 className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
                                                                        27D
                                                                    </Button>
                                                                </td>
                                                            </tr>
                                                        ))}
                                                    </tbody>
                                                </table>
                                            </CardContent>
                                        </Card>
                                    )}

                                    {/* ── QUARTERLY (FORM 27EQ) TAB ── */}
                                    {activeTab === "byQuarter" && (
                                        <div className="space-y-4">
                                            <div>
                                                <h3 className="text-sm font-bold opacity-80">Quarterly Summary — Form 27EQ</h3>
                                                <p className="text-xs opacity-40">TCS deposit and filing schedule per quarter</p>
                                            </div>
                                            <Card className={cn("border shadow-2xl overflow-hidden", isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-200")}>
                                                <CardContent className="p-0">
                                                    <table className="w-full text-left border-collapse">
                                                        <thead className={cn(isDark ? "bg-slate-800/40" : "bg-slate-50")}>
                                                            <tr>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Quarter</th>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Period</th>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Deposit Due</th>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">27EQ Filing</th>
                                                                <th className="p-4 text-center text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Invoices</th>
                                                                <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Base Amount</th>
                                                                <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">TCS Collected</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className={cn("divide-y", isDark ? "divide-slate-800/50" : "divide-gray-100")}>
                                                            {report?.byQuarter?.map((q, i) => (
                                                                <tr key={i} className="hover:bg-indigo-500/5 transition-colors">
                                                                    <td className="p-4"><Badge variant="outline" className="border-indigo-500/40 text-indigo-400 font-mono text-xs">{q.quarter}</Badge></td>
                                                                    <td className="p-4 text-xs font-medium opacity-70">{q.period}</td>
                                                                    <td className="p-4"><div className="flex items-center gap-1.5 text-xs"><Clock className="w-3 h-3 text-amber-400" />{q.depositDueDate}</div></td>
                                                                    <td className="p-4"><div className="flex items-center gap-1.5 text-xs"><FileText className="w-3 h-3 text-blue-400" />{q.statementDueDate}</div></td>
                                                                    <td className="p-4 text-center text-sm font-mono opacity-60">{q.count}</td>
                                                                    <td className="p-4 text-right text-sm font-mono opacity-70">{fmt(q.totalBase)}</td>
                                                                    <td className="p-4 text-right text-sm font-bold text-emerald-400">{fmt(q.totalTcs)}</td>
                                                                </tr>
                                                            ))}
                                                            {(!report?.byQuarter || report.byQuarter.length === 0) && (
                                                                <tr><td colSpan={7} className="p-12 text-center opacity-40">No quarterly data for FY {selectedFY}</td></tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </CardContent>
                                            </Card>
                                        </div>
                                    )}

                                    {/* ── INVOICES TAB ── */}
                                    {activeTab === "invoices" && (
                                        <div className="space-y-4">
                                            <div className={cn("flex items-center gap-3 p-3 rounded-xl border", isDark ? "bg-slate-900/50 border-slate-800" : "bg-white border-gray-200")}>
                                                <Search className="w-4 h-4 text-slate-500 flex-shrink-0" />
                                                <Input placeholder="Search by invoice #, customer, or PAN..." value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} className={cn("border-0 shadow-none focus-visible:ring-0 h-8 text-sm", isDark ? "bg-transparent" : "bg-transparent")} />
                                                {searchQuery && <span className="text-[10px] font-mono opacity-40 flex-shrink-0">{filteredInvoices.length} results</span>}
                                            </div>
                                            <Card className={cn("border shadow-2xl overflow-hidden", isDark ? "bg-slate-900/40 border-slate-800" : "bg-white border-gray-200")}>
                                                <CardContent className="p-0">
                                                    <table className="w-full text-left border-collapse">
                                                        <thead className={cn(isDark ? "bg-slate-800/40" : "bg-slate-50")}>
                                                            <tr>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Date</th>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Invoice #</th>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Customer</th>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">PAN</th>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Section</th>
                                                                <th className="p-4 text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Nature</th>
                                                                <th className="p-4 text-center text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Rate</th>
                                                                <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">Base Amount</th>
                                                                <th className="p-4 text-right text-[10px] font-bold uppercase tracking-[0.15em] opacity-50">TCS Collected</th>
                                                            </tr>
                                                        </thead>
                                                        <tbody className={cn("divide-y", isDark ? "divide-slate-800/50" : "divide-gray-100")}>
                                                            {filteredInvoices.map((inv) => (
                                                                <tr key={inv.id} className="hover:bg-indigo-500/5 transition-colors cursor-default">
                                                                    <td className="p-4 text-xs font-mono opacity-60">{new Date(inv.date).toLocaleDateString('en-IN')}</td>
                                                                    <td className="p-4 text-sm font-bold">{inv.invoiceNumber}</td>
                                                                    <td className="p-4 text-sm font-medium">{inv.customerName}</td>
                                                                    <td className="p-4 text-xs font-mono opacity-50 uppercase">{inv.pan || '—'}</td>
                                                                    <td className="p-4"><Badge variant="secondary" className="bg-indigo-500/10 text-indigo-400 border-indigo-500/20 text-[10px]">{inv.tcsSection}</Badge></td>
                                                                    <td className="p-4 text-xs opacity-50">{inv.natureOfCollection}</td>
                                                                    <td className="p-4 text-center text-xs font-mono font-medium">{inv.tcsRate}%</td>
                                                                    <td className="p-4 text-right text-sm font-mono opacity-70">{fmt(inv.amount)}</td>
                                                                    <td className="p-4 text-right text-sm font-bold text-emerald-400">{fmt(inv.tcsAmount)}</td>
                                                                </tr>
                                                            ))}
                                                            {filteredInvoices.length === 0 && (
                                                                <tr>
                                                                    <td colSpan={9} className="p-12 text-center">
                                                                        <Search className="w-8 h-8 mx-auto mb-2 text-slate-600" />
                                                                        <p className="font-medium">No invoices found</p>
                                                                        <p className="text-xs opacity-40 mt-1">{searchQuery ? 'Try different search terms' : 'No TCS invoices for this period'}</p>
                                                                    </td>
                                                                </tr>
                                                            )}
                                                        </tbody>
                                                    </table>
                                                </CardContent>
                                            </Card>
                                        </div>
                                    )}
                                </motion.div>
                            </AnimatePresence>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
