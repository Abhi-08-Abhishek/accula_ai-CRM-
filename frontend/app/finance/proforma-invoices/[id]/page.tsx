"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import { proformaApi } from "@/lib/api-client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { format } from "date-fns";
import { motion } from "framer-motion";
import {
    FileCheck,
    ArrowLeft,
    ArrowRight,
    Trash2,
    Loader2,
    User,
    Calendar,
    Package,
    Receipt,
    Tag,
    ChevronLeft,
    Download,
    Share2,
    Clock
} from "lucide-react";
import { useTheme } from "@/contexts/theme-context";
import { Sidebar } from "@/components/sidebar";
import { cn } from "@/lib/utils";

export default function ProformaDetailPage() {
    const params = useParams();
    const id = params.id as string;
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const [proforma, setProforma] = useState<any>(null);
    const [loading, setLoading] = useState(true);
    const [converting, setConverting] = useState(false);
    const [downloading, setDownloading] = useState(false);
    const [sending, setSending] = useState(false);

    useEffect(() => {
        if (id) loadProforma();
    }, [id]);

    const loadProforma = async () => {
        setLoading(true);
        try {
            const res = await proformaApi.getById(id);
            setProforma(res.data.data);
        } catch {
            toast({ title: "Error", description: "Failed to load pro-forma invoice", variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    const handleConvert = async () => {
        if (!confirm("Convert this pro-forma to a real invoice?\n\nThis will:\n• Generate a new invoice number\n• Deduct inventory stock\n• Create accounting entries")) return;
        setConverting(true);
        try {
            const res = await proformaApi.convertToInvoice(id);
            toast({ title: "Converted!", description: res.data.message });
            router.push("/finance/invoices");
        } catch (err: any) {
            toast({ title: "Error", description: err.response?.data?.message || "Failed to convert", variant: "destructive" });
        } finally {
            setConverting(false);
        }
    };

    const handleDownload = async () => {
        setDownloading(true);
        try {
            const res = await proformaApi.download(id);
            if (res.data.success && res.data.downloadUrl) {
                window.open(res.data.downloadUrl, "_blank");
            } else {
                toast({ title: "Error", description: "Failed to generate download link", variant: "destructive" });
            }
        } catch (err: any) {
            toast({ title: "Error", description: err.response?.data?.message || "Failed to download", variant: "destructive" });
        } finally {
            setDownloading(false);
        }
    };

    const handleSend = async () => {
        if (!confirm("Send this pro-forma invoice to the customer?")) return;
        setSending(true);
        try {
            await proformaApi.send(id);
            toast({ title: "Sent!", description: "Pro-forma invoice sent to customer" });
        } catch (err: any) {
            toast({ title: "Error", description: err.response?.data?.message || "Failed to send", variant: "destructive" });
        } finally {
            setSending(false);
        }
    };

    const handleDelete = async () => {
        if (!confirm("Delete this pro-forma invoice? This cannot be undone.")) return;
        try {
            await proformaApi.delete(id);
            toast({ title: "Deleted", description: "Pro-forma invoice deleted" });
            router.push("/finance/proforma-invoices");
        } catch (err: any) {
            toast({ title: "Error", description: err.response?.data?.message || "Failed to delete", variant: "destructive" });
        }
    };

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(amount || 0);

    return (
        <div className={`flex h-screen ${isDark ? "bg-[#0f1115]" : "bg-gray-50"}`}>
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-16 flex items-center justify-between px-8 border-b sticky top-0 z-10 backdrop-blur-md ${isDark ? "bg-[#1a1d21]/80 border-[#2d3136]" : "bg-white/80 border-gray-200"}`}>
                    <div className="flex items-center gap-4">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => router.push("/finance/proforma-invoices")}
                            className="rounded-full hover:bg-violet-500/10 hover:text-violet-500"
                        >
                            <ChevronLeft className="h-5 w-5" />
                        </Button>
                        <div className={`p-2 rounded-lg ${isDark ? "bg-violet-500/10" : "bg-violet-50"}`}>
                            <FileCheck className="w-5 h-5 text-violet-500" />
                        </div>
                        <div>
                            <div className="flex items-center gap-2">
                                <h1 className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                                    {loading ? "Loading..." : proforma?.invoiceNumber}
                                </h1>
                                <Badge variant="outline" className="text-[10px] uppercase font-bold text-violet-500 border-violet-500/20 bg-violet-500/5 px-2">
                                    Pro-forma
                                </Badge>
                            </div>
                            <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                                {loading ? "Fetching details..." : `Created on ${format(new Date(proforma?.createdAt), "dd MMM yyyy")}`}
                            </p>
                        </div>
                    </div>

                    {!loading && proforma && (
                        <div className="flex items-center gap-3">
                            <Button variant="outline" className="hidden md:flex gap-2 h-9 border-red-500/20 text-red-500 hover:bg-red-500/10" onClick={handleDelete}>
                                <Trash2 className="h-4 w-4" /> Delete
                            </Button>
                            <Button
                                className="bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-500/20 gap-2 h-9"
                                onClick={handleConvert}
                                disabled={converting}
                            >
                                {converting ? <Loader2 className="h-4 w-4 animate-spin" /> : <ArrowRight className="h-4 w-4" />}
                                Convert to Invoice
                            </Button>
                        </div>
                    )}
                </header>

                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <div className="max-w-6xl mx-auto space-y-8">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-24 gap-4 animate-in fade-in duration-700">
                                <Loader2 className="h-10 w-10 animate-spin text-violet-500" />
                                <p className="text-sm font-medium text-muted-foreground">Fetching pro-forma details...</p>
                            </div>
                        ) : !proforma ? (
                            <Card className={`border-dashed py-20 ${isDark ? "bg-[#1a1d21]/50 border-[#2d3136]" : "bg-white border-gray-200"}`}>
                                <div className="flex flex-col items-center justify-center text-center px-4">
                                    <h3 className="text-xl font-bold">Pro-forma invoice not found</h3>
                                    <p className="text-muted-foreground mt-2">The requested document might have been deleted or moved.</p>
                                    <Button variant="outline" className="mt-8 gap-2" onClick={() => router.push("/finance/proforma-invoices")}>
                                        <ArrowLeft className="h-4 w-4" /> Back to list
                                    </Button>
                                </div>
                            </Card>
                        ) : (
                            <>
                                {/* Summary Cards */}
                                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}>
                                        <Card className={cn("border-none shadow-sm", isDark ? "bg-[#1a1d21]/50 border-[#2d3136]" : "bg-white")}>
                                            <CardContent className="p-6 flex items-center gap-4">
                                                <div className="p-3 bg-blue-500/10 rounded-xl relative">
                                                    <User className="h-6 w-6 text-blue-500" />
                                                </div>
                                                <div>
                                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Customer</p>
                                                    <h3 className="font-bold text-lg mt-0.5">{proforma.customer?.name || "N/A"}</h3>
                                                    <p className="text-xs text-muted-foreground truncate">{proforma.customer?.email || "No email"}</p>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </motion.div>

                                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
                                        <Card className={cn("border-none shadow-sm", isDark ? "bg-[#1a1d21]/50 border-[#2d3136]" : "bg-white")}>
                                            <CardContent className="p-6 flex items-center gap-4">
                                                <div className="p-3 bg-amber-500/10 rounded-xl">
                                                    <Calendar className="h-6 w-6 text-amber-500" />
                                                </div>
                                                <div>
                                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Issue Date</p>
                                                    <h3 className="font-bold text-lg mt-0.5">{format(new Date(proforma.issueDate || proforma.createdAt), "dd MMM yyyy")}</h3>
                                                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                                                        <Clock className="w-3 h-3" /> Quotation Valid
                                                    </p>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </motion.div>

                                    <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }}>
                                        <Card className={cn("border-none shadow-sm overflow-hidden group", isDark ? "bg-[#1a1d21]/50 border-[#2d3136]" : "bg-white")}>
                                            <div className="absolute top-0 right-0 p-3 opacity-10 rotate-12 group-hover:rotate-0 transition-transform">
                                                <Receipt className="h-16 w-16 text-violet-500" />
                                            </div>
                                            <CardContent className="p-6 flex items-center gap-4 relative">
                                                <div className="p-3 bg-violet-500/10 rounded-xl">
                                                    <Receipt className="h-6 w-6 text-violet-500" />
                                                </div>
                                                <div>
                                                    <p className="text-xs font-bold text-muted-foreground uppercase tracking-widest">Total Valuation</p>
                                                    <h3 className="font-black text-2xl text-violet-500 mt-0.5 tracking-tight">{formatCurrency(proforma.totalAmount)}</h3>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    </motion.div>
                                </div>

                                {/* Items Table */}
                                <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.4 }}>
                                    <Card className={cn("border-none shadow-xl overflow-hidden", isDark ? "bg-[#1a1d21]" : "bg-white")}>
                                        <CardHeader className="pb-0">
                                            <div className="flex items-center justify-between">
                                                <CardTitle className="flex items-center gap-2 text-xl font-bold">
                                                    <Package className="h-5 w-5 text-violet-500" /> Line Items
                                                </CardTitle>
                                                <div className="flex items-center gap-2">
                                                    <Button variant="ghost" size="sm" className="h-8 gap-2 px-3 hover:bg-violet-500/10">
                                                        <Download className="w-4 h-4" /> Export
                                                    </Button>
                                                </div>
                                            </div>
                                        </CardHeader>
                                        <CardContent className="p-0 mt-6">
                                            <div className="overflow-x-auto">
                                                <table className="w-full text-sm">
                                                    <thead className={isDark ? "bg-[#111316]" : "bg-gray-50"}>
                                                        <tr>
                                                            <th className="text-left p-4 pl-8 font-bold uppercase text-[10px] tracking-widest">Description</th>
                                                            <th className="text-left p-4 font-bold uppercase text-[10px] tracking-widest">HSN</th>
                                                            <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">Quantity</th>
                                                            <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">Rate</th>
                                                            <th className="text-right p-4 font-bold uppercase text-[10px] tracking-widest">GST</th>
                                                            <th className="text-right p-4 pr-8 font-bold uppercase text-[10px] tracking-widest">Total</th>
                                                        </tr>
                                                    </thead>
                                                    <tbody>
                                                        {(proforma.items || []).map((item: any) => {
                                                            const lineBase = (item.quantity * item.rate) - (item.discount || 0);
                                                            const lineTax = lineBase * ((item.gstRate || 0) / 100);
                                                            return (
                                                                <tr key={item.id} className={`hover:bg-gray-50 dark:hover:bg-white/[0.02] border-b ${isDark ? "border-[#2d3136]" : "border-gray-100"}`}>
                                                                    <td className="p-4 pl-8">
                                                                        <div className="font-bold">{item.title}</div>
                                                                        {item.description && <div className="text-xs text-muted-foreground mt-0.5">{item.description}</div>}
                                                                    </td>
                                                                    <td className="p-4 font-mono text-xs text-muted-foreground">
                                                                        {item.hsnCode || "-"}
                                                                    </td>
                                                                    <td className="p-4 text-right">
                                                                        <span className="font-bold">{item.quantity}</span> <span className="text-muted-foreground text-xs">{item.unit || "pcs"}</span>
                                                                    </td>
                                                                    <td className="p-4 text-right font-mono">{formatCurrency(item.rate)}</td>
                                                                    <td className="p-4 text-right">
                                                                        <Badge variant="outline" className="text-[10px] border-violet-500/20 text-violet-500">
                                                                            {item.gstRate}%
                                                                        </Badge>
                                                                    </td>
                                                                    <td className="p-4 text-right pr-8 font-bold text-violet-500">
                                                                        {formatCurrency(lineBase + lineTax)}
                                                                    </td>
                                                                </tr>
                                                            );
                                                        })}
                                                    </tbody>
                                                </table>
                                            </div>

                                            {/* Financial Totals */}
                                            <div className={`p-8 flex justify-end ${isDark ? "bg-[#111316]/50" : "bg-gray-50/50"}`}>
                                                <div className="w-full max-w-xs space-y-3">
                                                    <div className="flex justify-between items-center text-sm">
                                                        <span className="text-muted-foreground font-medium italic">Taxable Value</span>
                                                        <span className="font-mono">{formatCurrency(proforma.subTotal)}</span>
                                                    </div>
                                                    {proforma.igst > 0 ? (
                                                        <div className="flex justify-between items-center text-sm">
                                                            <span className="text-muted-foreground font-medium italic">IGST Amount</span>
                                                            <span className="font-mono text-amber-500">{formatCurrency(proforma.igst)}</span>
                                                        </div>
                                                    ) : (
                                                        <>
                                                            <div className="flex justify-between items-center text-sm">
                                                                <span className="text-muted-foreground font-medium italic">CGST Amount</span>
                                                                <span className="font-mono text-amber-500">{formatCurrency(proforma.cgst)}</span>
                                                            </div>
                                                            <div className="flex justify-between items-center text-sm">
                                                                <span className="text-muted-foreground font-medium italic">SGST Amount</span>
                                                                <span className="font-mono text-amber-500">{formatCurrency(proforma.sgst)}</span>
                                                            </div>
                                                        </>
                                                    )}
                                                    <div className={`h-px w-full my-4 ${isDark ? "bg-[#2d3136]" : "bg-gray-200"}`} />
                                                    <div className="flex justify-between items-center">
                                                        <span className="text-lg font-black uppercase tracking-tighter">Grand Total</span>
                                                        <span className="text-2xl font-black text-violet-500 tracking-tighter">
                                                            {formatCurrency(proforma.totalAmount)}
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </CardContent>
                                    </Card>
                                </motion.div>

                                {/* Bottom Sections */}
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-12">
                                    <motion.div initial={{ opacity: 0, x: -20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.5 }}>
                                        <Card className={cn("h-full border-none shadow-sm", isDark ? "bg-[#1a1d21]/50 border-[#2d3136]" : "bg-white")}>
                                            <CardHeader className="pb-2">
                                                <CardTitle className="text-sm font-bold flex items-center gap-2">
                                                    <Tag className="w-4 h-4 text-violet-500" /> Quotation Notes
                                                </CardTitle>
                                            </CardHeader>
                                            <CardContent>
                                                <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed italic">
                                                    {proforma.notes || "No special instructions or notes included for this quotation."}
                                                </p>
                                            </CardContent>
                                        </Card>
                                    </motion.div>

                                    <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.6 }}>
                                        <Card className={cn("h-full border-none shadow-sm", isDark ? "bg-[#1a1d21]/50 border-[#2d3136]" : "bg-white")}>
                                            <CardHeader className="pb-2">
                                                <CardTitle className="text-sm font-bold flex items-center gap-2">
                                                    <Share2 className="w-4 h-4 text-blue-500" /> Share & Actions
                                                </CardTitle>
                                            </CardHeader>
                                            <CardContent className="space-y-3">
                                                <Button
                                                    variant="outline"
                                                    className="w-full justify-start gap-3 h-10 border-violet-500/10 hover:bg-violet-500/5"
                                                    onClick={handleDownload}
                                                    disabled={downloading}
                                                >
                                                    {downloading ? <Loader2 className="w-4 h-4 animate-spin text-violet-500" /> : <Download className="w-4 h-4 text-violet-500" />}
                                                    Download PDF Quote
                                                </Button>
                                                <Button
                                                    variant="outline"
                                                    className="w-full justify-start gap-3 h-10 border-blue-500/10 hover:bg-blue-500/5"
                                                    onClick={handleSend}
                                                    disabled={sending}
                                                >
                                                    {sending ? <Loader2 className="w-4 h-4 animate-spin text-blue-500" /> : <Share2 className="w-4 h-4 text-blue-500" />}
                                                    Send via Email
                                                </Button>
                                            </CardContent>
                                        </Card>
                                    </motion.div>
                                </div>
                            </>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
