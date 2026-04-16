"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { proformaApi, customerApi, itemApi } from "@/lib/api-client";
import { useToast } from "@/components/ui/use-toast";
import { useTheme } from "@/contexts/theme-context";
import { useAuth } from "@/contexts/auth-context";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import {
    FileCheck,
    ChevronLeft,
    Plus,
    Trash2,
    Loader2,
    Package,
    Calendar,
    User,
    ClipboardList,
    Receipt,
    ChevronRight,
    Save,
    Clock
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Sidebar } from "@/components/sidebar";

interface LineItem {
    itemId: string;
    title: string;
    description: string;
    quantity: number;
    rate: number;
    gstRate: number;
    discount: number;
    hsnCode: string;
    unit: string;
}

const emptyItem = (): LineItem => ({
    itemId: "",
    title: "",
    description: "",
    quantity: 1,
    rate: 0,
    gstRate: 18,
    discount: 0,
    hsnCode: "",
    unit: "Nos",
});

export default function NewProformaPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const { activeCompany } = useAuth();
    const isDark = theme === "dark";
    const [customers, setCustomers] = useState<any[]>([]);
    const [products, setProducts] = useState<any[]>([]);
    const [customerId, setCustomerId] = useState("");
    const [issueDate, setIssueDate] = useState(new Date().toISOString().split("T")[0]);
    const [dueDate, setDueDate] = useState("");
    const [notes, setNotes] = useState("");
    const [items, setItems] = useState<LineItem[]>([emptyItem()]);
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        customerApi.getAll().then(r => setCustomers(r.data.customers || r.data.data || [])).catch(() => { });
        itemApi.getAll().then(r => setProducts(r.data.items || r.data.data || [])).catch(() => { });
    }, []);

    const updateItem = (idx: number, field: keyof LineItem, value: any) => {
        setItems(prev => {
            const updated = [...prev];
            updated[idx] = { ...updated[idx], [field]: value };
            return updated;
        });
    };

    const selectProduct = (idx: number, productId: string) => {
        const product = products.find((p: any) => p.id === productId);
        if (!product) return;
        setItems(prev => {
            const updated = [...prev];
            updated[idx] = {
                ...updated[idx],
                itemId: product.id,
                title: product.title,
                description: product.description || "",
                rate: product.sellingPrice || product.rate || 0,
                gstRate: product.gstRate || 18,
                hsnCode: product.hsnCode || "",
                unit: product.unit || "Nos",
            };
            return updated;
        });
    };

    const addItem = () => setItems(prev => [...prev, emptyItem()]);

    const removeItem = (idx: number) => {
        if (items.length <= 1) return;
        setItems(prev => prev.filter((_, i) => i !== idx));
    };

    const getLineTotal = (item: LineItem) => {
        const base = item.quantity * item.rate - item.discount;
        const tax = base * (item.gstRate / 100);
        return base + tax;
    };

    const subTotal = items.reduce((s, i) => s + (i.quantity * i.rate - i.discount), 0);
    const totalTax = items.reduce((s, i) => s + ((i.quantity * i.rate - i.discount) * (i.gstRate / 100)), 0);
    const grandTotal = subTotal + totalTax;

    const formatCurrency = (amount: number) =>
        new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", minimumFractionDigits: 2 }).format(amount || 0);

    const handleSubmit = async () => {
        if (!customerId) {
            toast({ title: "Validation", description: "Please select a customer", variant: "destructive" });
            return;
        }
        if (items.some(i => !i.title || i.rate <= 0)) {
            toast({ title: "Validation", description: "All items need a title and rate", variant: "destructive" });
            return;
        }

        setSaving(true);
        try {
            await proformaApi.create({
                customer: customerId,
                items,
                issueDate,
                dueDate: dueDate || undefined,
                notes: notes || undefined,
            });
            toast({ title: "Success", description: "Pro-forma invoice created" });
            router.push("/finance/proforma-invoices");
        } catch (err: any) {
            toast({ title: "Error", description: err.response?.data?.message || "Failed to create", variant: "destructive" });
        } finally {
            setSaving(false);
        }
    };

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
                            <h1 className={`text-xl font-bold ${isDark ? "text-white" : "text-gray-900"}`}>
                                New Pro-forma
                            </h1>
                            <p className={`text-xs ${isDark ? "text-gray-400" : "text-gray-500"}`}>
                                No ledger impact until converted
                            </p>
                        </div>
                    </div>

                    <div className="flex items-center gap-3">
                        <Button variant="ghost" className="hidden md:flex h-9" onClick={() => router.push("/finance/proforma-invoices")}>
                            Cancel
                        </Button>
                        <Button
                            className="bg-violet-600 hover:bg-violet-700 shadow-lg shadow-violet-500/20 gap-2 h-9"
                            onClick={handleSubmit}
                            disabled={saving}
                        >
                            {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                            Create Pro-forma
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-8 custom-scrollbar">
                    <div className="max-w-5xl mx-auto space-y-8 pb-12">
                        {/* Summary Section */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            <Card className={cn("border-none shadow-sm", isDark ? "bg-[#1a1d21]" : "bg-white")}>
                                <CardContent className="p-6">
                                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground flex items-center gap-2 mb-4">
                                        <User className="w-3 h-3" /> Select Customer
                                    </Label>
                                    <Select value={customerId} onValueChange={setCustomerId}>
                                        <SelectTrigger className={isDark ? "bg-[#111316] border-[#2d3136]" : "bg-gray-50 border-gray-200"}>
                                            <SelectValue placeholder="Choose customer" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {customers.map((c: any) => (
                                                <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </CardContent>
                            </Card>

                            <Card className={cn("border-none shadow-sm", isDark ? "bg-[#1a1d21]" : "bg-white")}>
                                <CardContent className="p-6">
                                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground flex items-center gap-2 mb-4">
                                        <Calendar className="w-3 h-3" /> Issue Date
                                    </Label>
                                    <Input
                                        type="date"
                                        value={issueDate}
                                        onChange={e => setIssueDate(e.target.value)}
                                        className={isDark ? "bg-[#111316] border-[#2d3136]" : "bg-gray-50 border-gray-200"}
                                    />
                                </CardContent>
                            </Card>

                            <Card className={cn("border-none shadow-sm", isDark ? "bg-[#1a1d21]" : "bg-white")}>
                                <CardContent className="p-6">
                                    <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground flex items-center gap-2 mb-4">
                                        <Clock className="w-3 h-3" /> Expiry Date
                                    </Label>
                                    <Input
                                        type="date"
                                        value={dueDate}
                                        onChange={e => setDueDate(e.target.value)}
                                        className={isDark ? "bg-[#111316] border-[#2d3136]" : "bg-gray-50 border-gray-200"}
                                    />
                                </CardContent>
                            </Card>
                        </div>

                        {/* Items Section */}
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h3 className="text-lg font-bold flex items-center gap-2">
                                    <Package className="w-5 h-5 text-violet-500" /> Line Items
                                </h3>
                                <Badge variant="outline" className="border-violet-500/20 text-violet-500">
                                    {items.length} Items Selected
                                </Badge>
                            </div>

                            <div className="space-y-4">
                                {items.map((item, idx) => (
                                    <Card key={idx} className={cn(
                                        "border-none shadow-lg overflow-hidden group",
                                        isDark ? "bg-[#1a1d21]" : "bg-white"
                                    )}>
                                        <div className="absolute top-0 left-0 w-1 h-full bg-violet-500 opacity-20 group-hover:opacity-100 transition-opacity" />

                                        <CardContent className="p-6">
                                            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                                                <div className="lg:col-span-4 space-y-4">
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Product/Service</Label>
                                                        <Select value={item.itemId} onValueChange={(v) => selectProduct(idx, v)}>
                                                            <SelectTrigger className={isDark ? "bg-[#111316] border-[#2d3136]" : "bg-gray-50 border-gray-200"}>
                                                                <SelectValue placeholder="Search products..." />
                                                            </SelectTrigger>
                                                            <SelectContent>
                                                                {products.map((p: any) => (
                                                                    <SelectItem key={p.id} value={p.id}>{p.title}</SelectItem>
                                                                ))}
                                                            </SelectContent>
                                                        </Select>
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground">Description</Label>
                                                        <Input
                                                            placeholder="Additional details..."
                                                            value={item.description}
                                                            onChange={e => updateItem(idx, "description", e.target.value)}
                                                            className={isDark ? "bg-[#111316] border-[#2d3136]" : "bg-gray-50 border-gray-200"}
                                                        />
                                                    </div>
                                                </div>

                                                <div className="lg:col-span-8 grid grid-cols-2 lg:grid-cols-5 gap-4">
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground text-center block">Qty</Label>
                                                        <Input
                                                            type="number"
                                                            value={item.quantity}
                                                            onChange={e => updateItem(idx, "quantity", Number(e.target.value))}
                                                            className={cn("text-center font-bold", isDark ? "bg-[#111316] border-[#2d3136]" : "bg-gray-50 border-gray-200")}
                                                        />
                                                    </div>
                                                    <div className="space-y-2 lg:col-span-2">
                                                        <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground block text-right">Rate</Label>
                                                        <Input
                                                            type="number"
                                                            value={item.rate}
                                                            onChange={e => updateItem(idx, "rate", Number(e.target.value))}
                                                            className={cn("text-right font-mono", isDark ? "bg-[#111316] border-[#2d3136]" : "bg-gray-50 border-gray-200")}
                                                        />
                                                    </div>
                                                    <div className="space-y-2">
                                                        <Label className="text-[10px] uppercase font-bold tracking-widest text-muted-foreground block text-center">GST %</Label>
                                                        <Input
                                                            type="number"
                                                            value={item.gstRate}
                                                            onChange={e => updateItem(idx, "gstRate", Number(e.target.value))}
                                                            className={cn("text-center font-bold text-amber-500", isDark ? "bg-[#111316] border-[#2d3136]" : "bg-gray-50 border-gray-200")}
                                                        />
                                                    </div>
                                                    <div className="flex items-center justify-center pt-6">
                                                        <Button
                                                            variant="ghost"
                                                            size="icon"
                                                            className="text-red-500 hover:bg-red-500/10 rounded-full"
                                                            onClick={() => removeItem(idx)}
                                                            disabled={items.length <= 1}
                                                        >
                                                            <Trash2 className="w-4 h-4" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>

                                            <div className="mt-6 pt-6 border-t border-dashed flex justify-end items-center gap-4">
                                                <span className="text-xs font-bold text-muted-foreground uppercase tracking-widest italic">Line Total:</span>
                                                <span className="text-lg font-black tracking-tight text-violet-500">{formatCurrency(getLineTotal(item))}</span>
                                            </div>
                                        </CardContent>
                                    </Card>
                                ))}
                            </div>

                            <Button
                                variant="outline"
                                onClick={addItem}
                                className="w-full border-dashed h-12 hover:bg-violet-500/5 hover:border-violet-500/50 group transition-all"
                            >
                                <Plus className="h-4 w-4 mr-2 group-hover:scale-125 transition-transform" /> Add Another Item
                            </Button>
                        </div>

                        {/* Footer Section */}
                        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                            <div className="space-y-4">
                                <h3 className="text-sm font-bold flex items-center gap-2">
                                    <ClipboardList className="w-4 h-4 text-violet-500" /> Additional Notes
                                </h3>
                                <Textarea
                                    placeholder="Include terms of payment, project scope, or special instructions..."
                                    value={notes}
                                    onChange={e => setNotes(e.target.value)}
                                    className={cn("min-h-[140px] resize-none", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "bg-white border-gray-200")}
                                />
                            </div>

                            <Card className={cn("border-none shadow-xl overflow-hidden", isDark ? "bg-[#1a1d21]" : "bg-white")}>
                                <div className={`p-4 ${isDark ? "bg-[#111316]" : "bg-gray-50"} border-b flex items-center gap-2`}>
                                    <Receipt className="w-4 h-4 text-violet-500" />
                                    <span className="text-xs font-bold uppercase tracking-widest">Financial Summary</span>
                                </div>
                                <CardContent className="p-6 space-y-4">
                                    <div className="flex justify-between items-center text-sm font-medium">
                                        <span className="text-muted-foreground italic tracking-tight">Taxable Amount</span>
                                        <span className="font-mono">{formatCurrency(subTotal)}</span>
                                    </div>
                                    <div className="flex justify-between items-center text-sm font-medium">
                                        <span className="text-muted-foreground italic tracking-tight">GST (Integrated)</span>
                                        <span className="font-mono text-amber-500">{formatCurrency(totalTax)}</span>
                                    </div>
                                    <div className={`h-px w-full my-4 ${isDark ? "bg-[#2d3136]" : "bg-gray-100"}`} />
                                    <div className="flex justify-between items-end">
                                        <div>
                                            <p className="text-[10px] font-black uppercase tracking-[0.2em] text-violet-500">Net Estimated Total</p>
                                            <h2 className="text-3xl font-black tracking-tighter mt-1 leading-none">{formatCurrency(grandTotal)}</h2>
                                        </div>
                                        <ChevronRight className="w-8 h-8 text-violet-500 opacity-20" />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </div>
                </main>
            </div>
        </div>
    );
}
