"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { proformaApi } from "@/lib/api-client";
import { useToast } from "@/components/ui/use-toast";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { format } from "date-fns";
import { motion, AnimatePresence } from "framer-motion";
import {
    FileCheck,
    Plus,
    Search,
    Loader2,
    Trash2,
    ArrowRight,
    Eye,
    ChevronRight,
    SearchX
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useTheme } from "@/contexts/theme-context";
import { Sidebar } from "@/components/sidebar";

export default function ProformaInvoicesPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const [proformas, setProformas] = useState<any[]>([]);
    const [loading, setLoading] = useState(true);
    const [search, setSearch] = useState("");

    useEffect(() => {
        loadProformas();
    }, []);

    const loadProformas = async () => {
        setLoading(true);
        try {
            const res = await proformaApi.getAll();
            setProformas(res.data.data || []);
        } catch {
            toast({ title: "Error", description: "Failed to load pro-forma invoices", variant: "destructive" });
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Delete this pro-forma invoice?")) return;
        try {
            await proformaApi.delete(id);
            toast({ title: "Deleted", description: "Pro-forma invoice deleted" });
            loadProformas();
        } catch (err: any) {
            toast({ title: "Error", description: err.response?.data?.message || "Failed to delete", variant: "destructive" });
        }
    };

    const handleConvert = async (id: string) => {
        if (!confirm("Convert this pro-forma to a real invoice? This will deduct stock and create ledger entries.")) return;
        try {
            const res = await proformaApi.convertToInvoice(id);
            toast({ title: "Converted!", description: res.data.message });
            loadProformas();
        } catch (err: any) {
            toast({ title: "Error", description: err.response?.data?.message || "Failed to convert", variant: "destructive" });
        }
    };

    const filtered = proformas.filter((p: any) =>
        (p.invoiceNumber || "").toLowerCase().includes(search.toLowerCase()) ||
        (p.customer?.name || "").toLowerCase().includes(search.toLowerCase())
    );

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(amount || 0);

    return (
        <div className={`flex h-screen ${isDark ? "bg-[#0f1115]" : "bg-gray-50"}`}>
            <Sidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-16 flex items-center justify-between px-8 border-b sticky top-0 z-10 backdrop-blur-md ${isDark ? "bg-[#1a1d21]/80 border-[#2d3136]" : "bg-white/80 border-gray-200"}`}>
                    <div className="flex items-center gap-4">
                        <div className={`p-2 rounded-lg ${isDark ? "bg-violet-500/10" : "bg-violet-50"}`}>
                            <FileCheck className="w-5 h-5 text-violet-500" />
                        </div>
                        <div>
                            <h1 className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                                Pro-forma Invoices
                            </h1>
                            <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                                Draft quotations and estimates
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        <div className="relative w-64">
                            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? "text-gray-500" : "text-gray-400"}`} />
                            <Input
                                placeholder="Search..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className={`pl-9 h-9 text-sm rounded-full ${isDark ? "bg-[#111316] border-[#2d3136] focus:border-violet-500/50" : "bg-gray-100 border-transparent focus:bg-white"}`}
                            />
                        </div>
                        <Button
                            onClick={() => router.push("/finance/proforma-invoices/new")}
                            className="bg-violet-600 hover:bg-violet-700 shadow-lg shadow-violet-500/20 gap-2 h-9"
                        >
                            <Plus className="h-4 w-4" /> New Pro-forma
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <div className="max-w-7xl mx-auto space-y-6">
                        {loading ? (
                            <div className="flex flex-col items-center justify-center py-24 gap-4 animate-in fade-in duration-700">
                                <Loader2 className="h-10 w-10 animate-spin text-violet-500" />
                                <p className="text-sm font-medium text-muted-foreground">Syncing your pro-formas...</p>
                            </div>
                        ) : filtered.length === 0 ? (
                            <Card className={`border-dashed py-20 ${isDark ? "bg-[#1a1d21]/50 border-[#2d3136]" : "bg-white border-gray-200"}`}>
                                <div className="flex flex-col items-center justify-center text-center px-4">
                                    <div className={`p-6 rounded-full ${isDark ? "bg-violet-500/10" : "bg-violet-50"} mb-6`}>
                                        <SearchX className="h-12 w-12 text-violet-500/50" />
                                    </div>
                                    <h3 className="text-xl font-bold">No pro-forma invoices found</h3>
                                    <p className="text-muted-foreground max-w-sm mt-2">
                                        {search ? "Try adjusting your search terms or filters" : "Start by creating your first quotation-style invoice."}
                                    </p>
                                    {!search && (
                                        <Button
                                            className="mt-8 bg-violet-600 hover:bg-violet-700 h-11 px-8 rounded-full"
                                            onClick={() => router.push("/finance/proforma-invoices/new")}
                                        >
                                            <Plus className="h-4 w-4 mr-2" /> Create Pro-forma
                                        </Button>
                                    )}
                                </div>
                            </Card>
                        ) : (
                            <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-6">
                                <AnimatePresence mode="popLayout">
                                    {filtered.map((p: any, i: number) => (
                                        <motion.div
                                            key={p.id}
                                            layout
                                            initial={{ opacity: 0, scale: 0.95 }}
                                            animate={{ opacity: 1, scale: 1 }}
                                            exit={{ opacity: 0, scale: 0.95 }}
                                            transition={{ duration: 0.2, delay: i * 0.05 }}
                                        >
                                            <Card className={cn(
                                                "group border-none shadow-md hover:shadow-xl transition-all duration-300 relative overflow-hidden",
                                                isDark ? "bg-[#1a1d21] hover:bg-[#20242a]" : "bg-white"
                                            )}>
                                                <div className="absolute top-0 left-0 w-1 h-full bg-violet-500 opacity-50 group-hover:opacity-100 transition-opacity" />

                                                <CardContent className="p-6">
                                                    <div className="flex items-start justify-between mb-4">
                                                        <div className="space-y-1">
                                                            <div className="flex items-center gap-2">
                                                                <h3 className="font-bold text-lg">{p.invoiceNumber}</h3>
                                                                <Badge variant="outline" className="text-[10px] uppercase font-bold text-violet-500 border-violet-500/20 bg-violet-500/5 px-2">
                                                                    Draft
                                                                </Badge>
                                                            </div>
                                                            <p className="text-sm font-medium text-muted-foreground truncate max-w-[180px]">
                                                                {p.customer?.name || "Unknown Customer"}
                                                            </p>
                                                        </div>
                                                        <div className="text-right">
                                                            <p className="font-black text-xl tracking-tight">
                                                                {formatCurrency(p.totalAmount)}
                                                            </p>
                                                            <p className="text-[10px] text-muted-foreground uppercase font-bold tracking-widest mt-1">
                                                                {format(new Date(p.issueDate || p.createdAt), "dd MMM yyyy")}
                                                            </p>
                                                        </div>
                                                    </div>

                                                    <div className={`h-px w-full my-4 ${isDark ? "bg-[#2d3136]" : "bg-gray-100"}`} />

                                                    <div className="flex items-center justify-between pt-2">
                                                        <div className="flex items-center gap-1">
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-9 w-9 rounded-full hover:bg-violet-500/10 hover:text-violet-500"
                                                                onClick={() => router.push(`/finance/proforma-invoices/${p.id}`)}
                                                            >
                                                                <Eye className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-9 w-9 rounded-full hover:bg-emerald-500/10 hover:text-emerald-500"
                                                                title="Convert to Invoice"
                                                                onClick={() => handleConvert(p.id)}
                                                            >
                                                                <ArrowRight className="h-4 w-4" />
                                                            </Button>
                                                            <Button
                                                                size="sm"
                                                                variant="ghost"
                                                                className="h-9 w-9 rounded-full hover:bg-red-500/10 hover:text-red-500"
                                                                onClick={() => handleDelete(p.id)}
                                                            >
                                                                <Trash2 className="h-4 w-4" />
                                                            </Button>
                                                        </div>

                                                        <Button
                                                            variant="ghost"
                                                            size="sm"
                                                            className="text-xs font-bold gap-1 pr-0 hover:bg-transparent hover:text-violet-500"
                                                            onClick={() => router.push(`/finance/proforma-invoices/${p.id}`)}
                                                        >
                                                            Details <ChevronRight className="h-3 w-3" />
                                                        </Button>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        </motion.div>
                                    ))}
                                </AnimatePresence>
                            </div>
                        )}
                    </div>
                </main>
            </div>
        </div>
    );
}
