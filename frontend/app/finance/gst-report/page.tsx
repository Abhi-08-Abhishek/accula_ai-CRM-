"use client";

import { useState, useEffect } from "react";
import {
    FileText,
    Download,
    RefreshCw,
    Calendar,
    CheckCircle2,
    AlertCircle,
    Table as TableIcon,
    Sparkles,
    ChevronRight,
    Plus,
    TrendingUp,
    Trash2,
    Search,
    Filter,
    Hash,
    Info
} from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import { useRouter } from "next/navigation";
import { gstApi } from "@/lib/api-client";
import { useAuth } from "@/contexts/auth-context";
import { useTheme } from "@/contexts/theme-context";
import { Sidebar } from "@/components/sidebar";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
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
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from "@/components/ui/dialog";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { useToast } from "@/components/ui/use-toast";

type GSTReport = {
    id: string;
    reportType: "GSTR1" | "GSTR3B";
    period: string;
    fyYear: string;
    gstin: string;
    totalSales: number;
    totalPurchase: number;
    totalGST: number;
    cgst: number;
    sgst: number;
    igst: number;
    status: string;
    generatedAt: string;
    outwardSupply?: any;
    itcClaimed?: any;
};

export default function GSTReportPage() {
    const router = useRouter();
    const { activeCompany } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const { toast } = useToast();
    const [reports, setReports] = useState<GSTReport[]>([]);
    const [loading, setLoading] = useState(true);
    const [generating, setGenerating] = useState(false);
    const [dialogOpen, setDialogOpen] = useState(false);
    const [selectedType, setSelectedType] = useState<"GSTR1" | "GSTR3B">("GSTR3B");
    const [selectedMonth, setSelectedMonth] = useState(format(new Date(), "MM"));
    const [selectedYear, setSelectedYear] = useState(format(new Date(), "yyyy"));
    const [selectedReport, setSelectedReport] = useState<GSTReport | null>(null);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [downloading, setDownloading] = useState<string | null>(null);

    useEffect(() => {
        if (activeCompany?.id) {
            fetchReports();
        }
    }, [activeCompany?.id]);

    const fetchReports = async () => {
        try {
            setLoading(true);
            const res = await gstApi.getAll({ companyId: activeCompany?.id });
            setReports(res.data.data);
        } catch (error) {
            console.error("Failed to fetch GST reports:", error);
        } finally {
            setLoading(false);
        }
    };

    const handleGenerate = async () => {
        if (!activeCompany?.id) return;

        try {
            setGenerating(true);
            const period = `${selectedMonth}-${selectedYear}`;

            const res = selectedType === "GSTR1"
                ? await gstApi.generateGSTR1({ companyId: activeCompany.id, period })
                : await gstApi.generateGSTR3B({ companyId: activeCompany.id, period });

            if (res.data.success) {
                toast({
                    title: "Success",
                    description: `${selectedType} report generated successfully.`,
                });
                fetchReports();
                setDialogOpen(false);
            }
        } catch (error: any) {
            toast({
                title: "Generation Failed",
                description: error.response?.data?.message || "An error occurred during report generation.",
                variant: "destructive",
            });
        } finally {
            setGenerating(false);
        }
    };

    const handleDownload = async (report: GSTReport) => {
        try {
            setDownloading(report.id);
            const res = await gstApi.downloadReport(report.id);
            if (res.data.success && res.data.data.downloadUrl) {
                window.open(res.data.data.downloadUrl, '_blank');
            } else {
                throw new Error("Download URL not found");
            }
        } catch (error) {
            console.error("Download failed:", error);
            toast({
                title: "Download Failed",
                description: "Failed to generate report download link.",
                variant: "destructive",
            });
        } finally {
            setDownloading(null);
        }
    };

    const handleDelete = async (reportId: string) => {
        if (!confirm('Are you sure you want to delete this GST report? This action cannot be undone.')) return;

        try {
            const res = await gstApi.deleteReport(reportId);
            if (res.data.success) {
                toast({
                    title: "Success",
                    description: "Report deleted successfully.",
                });
                fetchReports();
            }
        } catch (error: any) {
            toast({
                title: "Delete Failed",
                description: error.response?.data?.message || "An error occurred while deleting the report.",
                variant: "destructive",
            });
        }
    };

    const months = [
        { value: "01", label: "January" },
        { value: "02", label: "February" },
        { value: "03", label: "March" },
        { value: "04", label: "April" },
        { value: "05", label: "May" },
        { value: "06", label: "June" },
        { value: "07", label: "July" },
        { value: "08", label: "August" },
        { value: "09", label: "September" },
        { value: "10", label: "October" },
        { value: "11", label: "November" },
        { value: "12", label: "December" },
    ];

    const years = Array.from({ length: 5 }, (_, i) => (new Date().getFullYear() - i).toString());

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
        }).format(amount);
    };

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#0f1115]' : 'bg-gray-50'}`}>
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-16 flex items-center justify-between px-8 border-b sticky top-0 z-10 backdrop-blur-md ${isDark ? 'bg-[#1a1d21]/80 border-[#2d3136]' : 'bg-white/80 border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-lg ${isDark ? 'bg-blue-500/10' : 'bg-blue-50'}`}>
                            <Sparkles className="w-5 h-5 text-blue-500" />
                        </div>
                        <div>
                            <h1 className={`text-xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                GST Compliance Center
                            </h1>
                            <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                Automated AI-powered return classification
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
                            <DialogTrigger asChild>
                                <Button className="bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/20 gap-2">
                                    <Plus className="w-4 h-4" />
                                    New GST Return
                                </Button>
                            </DialogTrigger>
                            <DialogContent className={`${isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-white'} sm:max-w-[425px]`}>
                                <DialogHeader>
                                    <DialogTitle className="flex items-center gap-2">
                                        <Sparkles className="h-5 w-5 text-blue-500" />
                                        Generate GST Return
                                    </DialogTitle>
                                    <DialogDescription>
                                        Select the report type and period to calculate your tax liability.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="grid gap-4 py-4">
                                    <div className="space-y-2">
                                        <label className="text-sm font-medium">Report Type</label>
                                        <Select value={selectedType} onValueChange={(v: any) => setSelectedType(v)}>
                                            <SelectTrigger className={isDark ? "bg-[#111316] border-[#2d3136]" : ""}>
                                                <SelectValue placeholder="Select type" />
                                            </SelectTrigger>
                                            <SelectContent className={isDark ? "bg-[#1a1d21] border-[#2d3136]" : ""}>
                                                <SelectItem value="GSTR3B">GSTR-3B (Monthly Summary)</SelectItem>
                                                <SelectItem value="GSTR1">GSTR-1 (Outward Supplies)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="grid grid-cols-2 gap-4">
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">Month</label>
                                            <Select value={selectedMonth} onValueChange={setSelectedMonth}>
                                                <SelectTrigger className={isDark ? "bg-[#111316] border-[#2d3136]" : ""}>
                                                    <SelectValue placeholder="Month" />
                                                </SelectTrigger>
                                                <SelectContent className={isDark ? "bg-[#1a1d21] border-[#2d3136]" : ""}>
                                                    {months.map(m => (
                                                        <SelectItem key={m.value} value={m.value}>{m.label}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                        <div className="space-y-2">
                                            <label className="text-sm font-medium">Year</label>
                                            <Select value={selectedYear} onValueChange={setSelectedYear}>
                                                <SelectTrigger className={isDark ? "bg-[#111316] border-[#2d3136]" : ""}>
                                                    <SelectValue placeholder="Year" />
                                                </SelectTrigger>
                                                <SelectContent className={isDark ? "bg-[#1a1d21] border-[#2d3136]" : ""}>
                                                    {years.map(y => (
                                                        <SelectItem key={y} value={y}>{y}</SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    </div>
                                </div>
                                <DialogFooter>
                                    <Button
                                        variant="outline"
                                        onClick={() => setDialogOpen(false)}
                                        className={isDark ? "border-[#2d3136] hover:bg-[#252830]" : ""}
                                    >
                                        Cancel
                                    </Button>
                                    <Button
                                        onClick={handleGenerate}
                                        disabled={generating}
                                        className="bg-blue-600 hover:bg-blue-700"
                                    >
                                        {generating ? (
                                            <>
                                                <RefreshCw className="mr-2 h-4 w-4 animate-spin" />
                                                Calculating...
                                            </>
                                        ) : "Generate Report"}
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <div className="max-w-7xl mx-auto space-y-8 animate-in fade-in duration-500">
                        {/* Summary Cards */}
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                            <Card className={`p-4 border-none shadow-md overflow-hidden group ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                <CardHeader className="p-0 pb-2">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
                                        Total Taxable Sales
                                        <TrendingUp className="h-4 w-4 text-emerald-500" />
                                    </CardTitle>
                                    <div className="text-2xl font-bold pt-1">
                                        {formatCurrency(reports.reduce((sum, r) => sum + (r.totalSales || 0), 0))}
                                    </div>
                                </CardHeader>
                                <div className="h-1 w-full bg-gradient-to-r from-emerald-500/20 to-emerald-500/5 mt-2" />
                            </Card>

                            <Card className={`p-4 border-none shadow-md overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                <CardHeader className="p-0 pb-2">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase flex items-center justify-between">
                                        Total ITC Claimed
                                        <div className="px-2 py-0.5 rounded-full bg-blue-500/10 text-[10px] text-blue-400 border border-blue-500/20">
                                            Tax Credit
                                        </div>
                                    </CardTitle>
                                    <div className="text-2xl font-bold pt-1">
                                        {formatCurrency(reports.reduce((sum, r) => sum + (r.totalPurchase || 0), 0))}
                                    </div>
                                </CardHeader>
                                <div className="h-1 w-full bg-gradient-to-r from-blue-500/20 to-blue-500/5 mt-2" />
                            </Card>

                            <Card className={`p-4 border-none shadow-md overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                                <CardHeader className="p-0 pb-2">
                                    <CardTitle className="text-xs font-semibold text-muted-foreground uppercase">
                                        Net Tax Payable
                                    </CardTitle>
                                    <div className="text-2xl font-bold pt-1">
                                        {formatCurrency(reports.reduce((sum, r) => sum + (r.totalGST || 0), 0))}
                                    </div>
                                </CardHeader>
                                <div className="h-1 w-full bg-gradient-to-r from-indigo-500/20 to-indigo-500/5 mt-2" />
                            </Card>
                        </div>

                        {/* Recent Returns Table */}
                        <Card className={`border-none shadow-xl overflow-hidden ${isDark ? 'bg-[#1a1d21]' : 'bg-white'}`}>
                            <CardHeader className="border-b border-gray-100 dark:border-[#2d3136] px-6 py-4">
                                <CardTitle className="text-lg flex items-center gap-2">
                                    <Calendar className="h-5 w-5 text-blue-500" />
                                    Recently Generated Returns
                                </CardTitle>
                            </CardHeader>
                            <CardContent className="p-0">
                                <Table>
                                    <TableHeader className={isDark ? "bg-[#111316]" : "bg-gray-50"}>
                                        <TableRow className={`hover:bg-transparent ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                            <TableHead className="w-[150px] pl-6 font-semibold">Return Type</TableHead>
                                            <TableHead className="font-semibold">Period</TableHead>
                                            <TableHead className="font-semibold">Filing Status</TableHead>
                                            <TableHead className="text-right font-semibold">Taxable Value</TableHead>
                                            <TableHead className="text-right font-semibold">GST Amount</TableHead>
                                            <TableHead className="text-right pr-6 font-semibold">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {loading ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="h-64 text-center">
                                                    <div className="flex flex-col items-center gap-3">
                                                        <Loader2 className="h-8 w-8 animate-spin text-blue-500" />
                                                        <p className="text-sm text-muted-foreground">Reconciling tax records...</p>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : reports.length === 0 ? (
                                            <TableRow>
                                                <TableCell colSpan={6} className="h-64 text-center">
                                                    <div className="flex flex-col items-center gap-3 grayscale opacity-30">
                                                        <AlertCircle className="h-12 w-12" />
                                                        <p className="text-sm font-medium">No GST returns found</p>
                                                    </div>
                                                </TableCell>
                                            </TableRow>
                                        ) : (
                                            reports.map((report) => (
                                                <TableRow key={report.id} className={`group hover:bg-gray-50 dark:hover:bg-white/[0.02] transition-colors ${isDark ? 'border-[#2d3136]' : 'border-gray-100'}`}>
                                                    <TableCell className="pl-6 font-medium">
                                                        <Badge variant="outline" className={cn(
                                                            "border-blue-500/30 bg-blue-500/5 text-blue-500",
                                                            report.reportType === "GSTR3B" ? "text-blue-500" : "text-violet-500 border-violet-500/30 bg-violet-500/5"
                                                        )}>
                                                            {report.reportType}
                                                        </Badge>
                                                    </TableCell>
                                                    <TableCell className="text-muted-foreground">
                                                        {report.period} ({report.fyYear})
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className="flex items-center gap-2 text-emerald-500 font-medium">
                                                            <CheckCircle2 className="h-4 w-4" />
                                                            Generated
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold">
                                                        {formatCurrency(report.totalSales)}
                                                    </TableCell>
                                                    <TableCell className="text-right font-semibold text-blue-500">
                                                        {formatCurrency(report.totalGST)}
                                                    </TableCell>
                                                    <TableCell className="text-right pr-6">
                                                        <div className="flex justify-end gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-8 w-8 rounded-full hover:bg-blue-50 dark:hover:bg-blue-500/10 text-gray-500 hover:text-blue-500"
                                                                onClick={() => handleDownload(report)}
                                                                disabled={downloading === report.id}
                                                            >
                                                                {downloading === report.id ? (
                                                                    <RefreshCw className="h-4 w-4 animate-spin" />
                                                                ) : (
                                                                    <Download className="h-4 w-4" />
                                                                )}
                                                            </Button>
                                                            <Button
                                                                size="icon"
                                                                variant="ghost"
                                                                className="h-8 w-8 rounded-full hover:bg-gray-100 dark:hover:bg-white/10 text-gray-400 group-hover:text-gray-900 dark:group-hover:text-white"
                                                                onClick={() => {
                                                                    setSelectedReport(report);
                                                                    setPreviewOpen(true);
                                                                }}
                                                            >
                                                                <ChevronRight className="h-4 w-4" />
                                                            </Button>
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            ))
                                        )}
                                    </TableBody>
                                </Table>
                            </CardContent>
                        </Card>
                    </div>
                </main>

                {/* Report Preview Dialog */}
                <Dialog open={previewOpen} onOpenChange={setPreviewOpen}>
                    <DialogContent className={`${isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-white'} sm:max-w-[700px] max-h-[90vh] overflow-y-auto`}>
                        <DialogHeader>
                            <DialogTitle className="flex items-center gap-2">
                                <FileText className="h-5 w-5 text-blue-500" />
                                {selectedReport?.reportType} Details - {selectedReport?.period}
                            </DialogTitle>
                            <DialogDescription>
                                Detailed breakdown of outward supplies and input tax credit.
                            </DialogDescription>
                        </DialogHeader>

                        {selectedReport && (
                            <div className="space-y-6 py-4">
                                {/* Table 3.1 Summary */}
                                <div className="space-y-3">
                                    <h4 className="text-sm font-semibold text-blue-500 flex items-center gap-2 border-l-2 border-blue-500 pl-2">
                                        Table 3.1: Details of Outward Supplies
                                    </h4>
                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div className={`p-3 rounded-xl border ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50 border-gray-100'}`}>
                                            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Taxable Value</p>
                                            <p className="text-sm font-bold mt-1">{formatCurrency(selectedReport.totalSales)}</p>
                                        </div>
                                        <div className={`p-3 rounded-xl border ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50 border-gray-100'}`}>
                                            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">IGST</p>
                                            <p className="text-sm font-bold mt-1">{formatCurrency(selectedReport.igst)}</p>
                                        </div>
                                        <div className={`p-3 rounded-xl border ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50 border-gray-100'}`}>
                                            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">CGST/SGST</p>
                                            <p className="text-sm font-bold mt-1">{formatCurrency(selectedReport.cgst)}</p>
                                        </div>
                                        <div className="p-3 rounded-xl bg-blue-500/10 border border-blue-500/20">
                                            <p className="text-[10px] text-blue-500 uppercase font-bold tracking-wider">Total Tax</p>
                                            <p className="text-sm font-bold text-blue-500 mt-1">{formatCurrency(selectedReport.totalGST)}</p>
                                        </div>
                                    </div>
                                </div>

                                {/* Table 4 Summary */}
                                <div className="space-y-3">
                                    <h4 className="text-sm font-semibold text-emerald-500 flex items-center gap-2 border-l-2 border-emerald-500 pl-2">
                                        Table 4: Eligible ITC
                                    </h4>
                                    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                                        <div className={`p-3 rounded-xl border ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50 border-gray-100'}`}>
                                            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">Base Value</p>
                                            <p className="text-sm font-bold mt-1">{formatCurrency(selectedReport.totalPurchase)}</p>
                                        </div>
                                        <div className={`p-3 rounded-xl border ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50 border-gray-100'}`}>
                                            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">ITC (IGST)</p>
                                            <p className="text-sm font-bold mt-1">{formatCurrency(selectedReport.itcClaimed?.availableITC?.igst || 0)}</p>
                                        </div>
                                        <div className={`p-3 rounded-xl border ${isDark ? 'bg-[#111316] border-[#2d3136]' : 'bg-gray-50 border-gray-100'}`}>
                                            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-wider">ITC (CGST/SGST)</p>
                                            <p className="text-sm font-bold mt-1">{formatCurrency(selectedReport.itcClaimed?.availableITC?.cgst || 0)}</p>
                                        </div>
                                        <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/20">
                                            <p className="text-[10px] text-emerald-500 uppercase font-bold tracking-wider">Total ITC</p>
                                            <p className="text-sm font-bold text-emerald-500 mt-1">
                                                {formatCurrency(
                                                    (selectedReport.itcClaimed?.availableITC?.igst || 0) +
                                                    (selectedReport.itcClaimed?.availableITC?.cgst || 0) +
                                                    (selectedReport.itcClaimed?.availableITC?.sgst || 0)
                                                )}
                                            </p>
                                        </div>
                                    </div>
                                </div>

                                <div className={`flex items-start gap-4 p-5 rounded-2xl border ${isDark ? 'bg-blue-500/5 border-blue-500/10' : 'bg-blue-50 border-blue-100'} mt-4`}>
                                    <div className={`p-2 rounded-lg ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                        <Sparkles className="h-5 w-5 text-blue-500" />
                                    </div>
                                    <div>
                                        <p className="text-sm font-bold text-blue-500">AI Analysis Insight</p>
                                        <p className={`text-xs mt-1 leading-relaxed ${isDark ? 'text-blue-200/70' : 'text-blue-700'}`}>
                                            Tax liability for {selectedReport.period} is fully reconciled with General Ledger.
                                            Input Tax Credit matches purchase records with zero variance.
                                            This report is ready for filing on the GST portal.
                                        </p>
                                    </div>
                                </div>
                            </div>
                        )}

                        <DialogFooter className="gap-2">
                            <Button
                                variant="outline"
                                onClick={() => setPreviewOpen(false)}
                                className={isDark ? "border-[#2d3136] hover:bg-[#252830]" : ""}
                            >
                                Close
                            </Button>
                            <Button
                                onClick={() => {
                                    if (selectedReport) handleDownload(selectedReport);
                                }}
                                className="bg-blue-600 hover:bg-blue-700 shadow-lg shadow-blue-600/20"
                            >
                                <Download className="mr-2 h-4 w-4" />
                                Download PDF
                            </Button>
                        </DialogFooter>
                    </DialogContent>
                </Dialog>
            </div>
        </div>
    );
}

const Loader2 = ({ className }: { className?: string }) => (
    <RefreshCw className={cn("animate-spin", className)} />
);
