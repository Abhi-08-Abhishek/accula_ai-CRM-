"use client";

import { useEffect, useState, useCallback } from "react";
import { useTheme } from "@/contexts/theme-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/components/ui/use-toast";
import api from "@/lib/api";
import {
    FileText, Building2, ScrollText, RefreshCcw, Loader2,
    AlertTriangle, Clock, Calendar, CheckCircle2, ChevronRight, Zap, Target, ShieldAlert, TrendingUp, Activity
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { cn } from "@/lib/utils";

interface ReminderItem {
    id: string;
    title: string;
    subtitle: string;
    type: 'invoice' | 'bill' | 'contract';
    dueDate: string;
    amount?: number;
    urgency: string;
    description?: string;
}

interface ConsolidatedData {
    success: boolean;
    summary: {
        total: number;
        critical: number;
        invoices: number;
        vendorBills: number;
        contracts: number;
    };
    invoices: any[];
    vendorBills: any[];
    contracts: any[];
}

export function MultiEntityReminderDashboard() {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const { toast } = useToast();

    const [loading, setLoading] = useState(true);
    const [data, setData] = useState<ConsolidatedData | null>(null);
    const [activeTab, setActiveTab] = useState("all");

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const res = await api.get("/v1/reminders/multi-entity/dashboard");
            if (res.data.success) {
                setData(res.data);
            }
        } catch (err: any) {
            toast({
                title: "Oversight Link Failed",
                description: err.response?.data?.message || "Failed to synchronize entity data.",
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    }, [toast]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const getTypeIcon = (type: string) => {
        switch (type) {
            case 'invoice': return <FileText className="h-5 w-5 text-blue-500" />;
            case 'bill': return <Building2 className="h-5 w-5 text-orange-500" />;
            case 'contract': return <ScrollText className="h-5 w-5 text-purple-500" />;
            default: return <FileText className="h-5 w-5" />;
        }
    };

    const mapToReminderItem = (item: any, type: 'invoice' | 'bill' | 'contract'): ReminderItem => {
        if (type === 'invoice') {
            return {
                id: item.id,
                title: item.invoiceNumber,
                subtitle: item.customerName || 'Unknown Customer',
                type,
                dueDate: item.dueDate,
                amount: item.totalAmount,
                urgency: item.urgency,
                description: `${item.daysOverdue} days overdue`
            };
        } else if (type === 'bill') {
            return {
                id: item.id,
                title: item.billNumber,
                subtitle: item.vendorName || 'Unknown Vendor',
                type,
                dueDate: item.dueDate,
                amount: item.totalAmount,
                urgency: item.urgency,
                description: item.isOverdue ? `${Math.abs(item.daysUntilDue)} days overdue` : `Due in ${item.daysUntilDue} days`
            };
        } else {
            return {
                id: item.id,
                title: item.title || item.contractNumber,
                subtitle: item.vendorName || 'Vendor Contract',
                type,
                dueDate: item.endDate,
                urgency: item.urgency,
                description: `Expires in ${item.daysUntilExpiry} days`
            };
        }
    };

    const ReminderCard = ({ item, index }: { item: ReminderItem, index: number }) => (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: index * 0.05, type: "spring", stiffness: 100 }}
            className="group relative mb-4"
        >
            {/* Animated gradient border */}
            <div className={cn(
                "absolute -inset-[1px] rounded-3xl opacity-0 group-hover:opacity-100 transition-opacity duration-500",
                item.urgency === 'critical' ? "bg-gradient-to-r from-rose-500 via-pink-500 to-rose-500" :
                    item.urgency === 'high' ? "bg-gradient-to-r from-orange-500 via-amber-500 to-orange-500" :
                        "bg-gradient-to-r from-blue-500 via-cyan-500 to-blue-500"
            )} />

            <div className={cn(
                "relative p-6 rounded-3xl border backdrop-blur-xl transition-all duration-300 hover:translate-x-2 hover:shadow-2xl",
                isDark ? "bg-gradient-to-br from-white/10 to-white/5 border-white/10 hover:from-white/15 hover:to-white/10" :
                    "bg-gradient-to-br from-white via-white to-gray-50/50 border-gray-200/50 hover:border-gray-300 shadow-lg hover:shadow-xl"
            )}>
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-6">
                        {/* Icon with gradient background */}
                        <div className="relative">
                            <div className={cn(
                                "absolute inset-0 rounded-2xl blur-xl opacity-50",
                                item.type === 'invoice' ? "bg-blue-500" :
                                    item.type === 'bill' ? "bg-orange-500" : "bg-purple-500"
                            )} />
                            <div className={cn(
                                "relative p-4 rounded-2xl backdrop-blur-sm",
                                isDark ? "bg-gradient-to-br from-black/40 to-black/20" : "bg-gradient-to-br from-white to-gray-50",
                                "ring-1 ring-white/20"
                            )}>
                                {getTypeIcon(item.type)}
                                {item.urgency === 'critical' && (
                                    <span className="absolute -top-1 -right-1 flex h-4 w-4">
                                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-rose-500 opacity-75"></span>
                                        <span className="relative inline-flex rounded-full h-4 w-4 bg-gradient-to-br from-rose-400 to-rose-600 ring-2 ring-white dark:ring-black"></span>
                                    </span>
                                )}
                            </div>
                        </div>

                        <div className="flex-1">
                            <div className="flex items-center gap-3 mb-2">
                                <span className={cn(
                                    "text-lg font-black tracking-tight bg-gradient-to-r bg-clip-text text-transparent",
                                    isDark ? "from-white to-gray-300" : "from-gray-900 to-gray-700"
                                )}>
                                    {item.title}
                                </span>
                                <Badge variant="outline" className={cn(
                                    "text-[9px] font-black uppercase tracking-widest h-6 px-3 rounded-full",
                                    "bg-gradient-to-r backdrop-blur-sm",
                                    item.type === 'invoice' ? "from-blue-500/10 to-cyan-500/10 text-blue-600 border-blue-200/50" :
                                        item.type === 'bill' ? "from-orange-500/10 to-amber-500/10 text-orange-600 border-orange-200/50" :
                                            "from-purple-500/10 to-pink-500/10 text-purple-600 border-purple-200/50"
                                )}>
                                    {item.type}
                                </Badge>
                            </div>
                            <p className={cn("text-sm font-semibold mb-3", isDark ? "text-gray-400" : "text-gray-600")}>
                                {item.subtitle}
                            </p>
                            <div className="flex items-center gap-5 text-[11px] font-bold uppercase tracking-wider">
                                <span className={cn(
                                    "flex items-center gap-2 px-3 py-1.5 rounded-full",
                                    isDark ? "bg-white/5 text-gray-400" : "bg-gray-100 text-gray-600"
                                )}>
                                    <Calendar className="h-3.5 w-3.5" />
                                    {new Date(item.dueDate).toLocaleDateString()}
                                </span>
                                {item.amount && (
                                    <span className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-blue-500/10 to-cyan-500/10 text-blue-600 font-black">
                                        <TrendingUp className="h-3.5 w-3.5" />
                                        ₹{item.amount.toLocaleString()}
                                    </span>
                                )}
                                {item.description && (
                                    <span className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-gradient-to-r from-rose-500/10 to-pink-500/10 text-rose-600 font-black">
                                        <Target className="h-3.5 w-3.5" />
                                        {item.description}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-4">
                        {item.urgency === 'critical' ? (
                            <Badge className="bg-gradient-to-r from-rose-500 to-pink-600 text-white border-none font-black uppercase text-[10px] tracking-[0.2em] px-4 h-8 shadow-lg shadow-rose-500/50">
                                <Activity className="h-3 w-3 mr-2" />
                                Critical
                            </Badge>
                        ) : item.urgency === 'high' ? (
                            <Badge className="bg-gradient-to-r from-orange-500 to-amber-600 text-white border-none font-black uppercase text-[10px] tracking-[0.2em] px-4 h-8 shadow-lg shadow-orange-500/50">
                                <AlertTriangle className="h-3 w-3 mr-2" />
                                High
                            </Badge>
                        ) : (
                            <Badge className="bg-gradient-to-r from-blue-500 to-cyan-600 text-white border-none font-black uppercase text-[10px] tracking-[0.2em] px-4 h-8 shadow-lg shadow-blue-500/50">
                                <CheckCircle2 className="h-3 w-3 mr-2" />
                                Routine
                            </Badge>
                        )}
                        <Button
                            variant="ghost"
                            size="icon"
                            className={cn(
                                "rounded-full opacity-0 group-hover:opacity-100 transition-all duration-300",
                                "hover:bg-gradient-to-r hover:from-blue-500 hover:to-cyan-500 hover:text-white"
                            )}
                        >
                            <ChevronRight className="h-5 w-5" />
                        </Button>
                    </div>
                </div>
            </div>
        </motion.div>
    );

    if (loading) {
        return (
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6 p-8">
                {[1, 2, 3, 4].map(i => (
                    <div key={i} className="h-32 rounded-3xl bg-gray-100 dark:bg-white/5 animate-pulse" />
                ))}
            </div>
        );
    }

    if (!data) return null;

    const allItems: ReminderItem[] = [
        ...data.invoices.map(i => mapToReminderItem(i, 'invoice')),
        ...data.vendorBills.map(b => mapToReminderItem(b, 'bill')),
        ...data.contracts.map(c => mapToReminderItem(c, 'contract'))
    ].sort((a, b) => new Date(a.dueDate).getTime() - new Date(b.dueDate).getTime());

    return (
        <div className="space-y-8">
            {/* Enhanced Command Header */}
            <div className="flex items-center justify-between">
                <div>
                    <h2 className={cn(
                        "text-4xl font-black tracking-tighter bg-gradient-to-r bg-clip-text text-transparent",
                        isDark ? "from-white via-gray-200 to-gray-400" : "from-gray-900 via-gray-700 to-gray-500"
                    )}>
                        Global <span className="bg-gradient-to-r from-blue-600 via-cyan-500 to-blue-600 bg-clip-text text-transparent">Command Center</span>
                    </h2>
                    <div className="flex items-center gap-3 mt-2">
                        <p className={cn(
                            "text-xs font-black uppercase tracking-[0.3em]",
                            isDark ? "text-gray-500" : "text-gray-400"
                        )}>
                            Synchronized Multi-Entity Telemetry
                        </p>
                        <div className="flex items-center gap-1.5">
                            <span className="relative flex h-2 w-2">
                                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-green-400 opacity-75"></span>
                                <span className="relative inline-flex rounded-full h-2 w-2 bg-green-500"></span>
                            </span>
                            <span className="text-[10px] font-bold uppercase tracking-wider text-green-600">Live</span>
                        </div>
                    </div>
                </div>
                <Button
                    variant="outline"
                    onClick={fetchData}
                    disabled={loading}
                    className={cn(
                        "relative rounded-2xl h-12 px-7 font-black uppercase text-[11px] tracking-widest gap-3 overflow-hidden group",
                        "border-2 transition-all duration-300",
                        isDark ? "border-white/20 hover:border-blue-500/50" : "border-gray-200 hover:border-blue-500/50"
                    )}
                >
                    {/* Gradient background on hover */}
                    <div className="absolute inset-0 bg-gradient-to-r from-blue-500 to-cyan-500 opacity-0 group-hover:opacity-10 transition-opacity duration-300" />
                    <RefreshCcw className={cn("h-4 w-4 relative z-10", loading && "animate-spin")} />
                    <span className="relative z-10">Refresh Node</span>
                </Button>
            </div>

            {/* Enhanced Metrics HUD with Glassmorphism */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                {[
                    { label: 'Exposed Capital', value: data.summary.critical, sub: 'CRITICAL HOTSPOTS', icon: ShieldAlert, gradient: 'from-rose-500 to-pink-600', glow: 'rose' },
                    { label: 'Total Obligations', value: data.summary.total, sub: 'ACTIVE ENTRIES', icon: Target, gradient: 'from-blue-500 to-cyan-600', glow: 'blue' },
                    { label: 'Vendor Pipeline', value: data.summary.vendorBills, sub: 'PENDING BILLS', icon: Building2, gradient: 'from-orange-500 to-amber-600', glow: 'orange' },
                    { label: 'Contract Ledger', value: data.summary.contracts, sub: 'EXPIRY ALERTS', icon: ScrollText, gradient: 'from-purple-500 to-pink-600', glow: 'purple' },
                ].map((stat, i) => (
                    <motion.div
                        key={i}
                        initial={{ opacity: 0, y: 30, scale: 0.9 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        transition={{ delay: i * 0.1, type: "spring", stiffness: 100 }}
                        className="group"
                    >
                        <div className="relative">
                            {/* Animated gradient glow */}
                            <div className={cn(
                                "absolute -inset-1 rounded-3xl opacity-0 group-hover:opacity-75 blur-xl transition-opacity duration-500",
                                `bg-gradient-to-r ${stat.gradient}`
                            )} />

                            <Card className={cn(
                                "relative border-none shadow-2xl overflow-hidden backdrop-blur-xl transition-all duration-300 hover:scale-105",
                                isDark ? "bg-gradient-to-br from-white/10 to-white/5" : "bg-gradient-to-br from-white via-white to-gray-50/80"
                            )}>
                                {/* Animated gradient accent bar */}
                                <div className={cn(
                                    "absolute top-0 left-0 w-full h-1 bg-gradient-to-r",
                                    stat.gradient,
                                    "group-hover:h-2 transition-all duration-300"
                                )} />

                                {/* Subtle pattern overlay */}
                                <div className="absolute inset-0 opacity-5" style={{
                                    backgroundImage: `radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)`,
                                    backgroundSize: '24px 24px'
                                }} />

                                <CardContent className="relative p-7">
                                    <div className="flex items-center justify-between mb-5">
                                        <div className="relative">
                                            {/* Icon glow */}
                                            <div className={cn(
                                                "absolute inset-0 rounded-2xl blur-lg opacity-50",
                                                `bg-gradient-to-r ${stat.gradient}`
                                            )} />
                                            <div className={cn(
                                                "relative p-4 rounded-2xl bg-gradient-to-br backdrop-blur-sm ring-1 ring-white/20",
                                                isDark ? "from-black/40 to-black/20" : "from-white to-gray-50"
                                            )}>
                                                <stat.icon className={cn("h-6 w-6 bg-gradient-to-r bg-clip-text text-transparent", stat.gradient)} />
                                            </div>
                                        </div>
                                        <div className={cn(
                                            "p-2 rounded-full bg-gradient-to-r opacity-20 group-hover:opacity-100 transition-opacity",
                                            stat.gradient
                                        )}>
                                            <Zap className="h-4 w-4 text-white" />
                                        </div>
                                    </div>

                                    <p className={cn(
                                        "text-[10px] font-black uppercase tracking-[0.2em] mb-2",
                                        isDark ? "text-gray-500" : "text-gray-400"
                                    )}>
                                        {stat.label}
                                    </p>

                                    <div className="flex items-end gap-3">
                                        <p className={cn(
                                            "text-4xl font-black tracking-tight bg-gradient-to-r bg-clip-text text-transparent",
                                            isDark ? "from-white to-gray-300" : "from-gray-900 to-gray-700"
                                        )}>
                                            {stat.value}
                                        </p>
                                        <p className={cn(
                                            "text-[10px] font-black uppercase tracking-widest pb-1.5 bg-gradient-to-r bg-clip-text text-transparent",
                                            stat.gradient
                                        )}>
                                            {stat.sub}
                                        </p>
                                    </div>

                                    {/* Progress indicator */}
                                    <div className="mt-4 h-1.5 bg-gray-200 dark:bg-white/10 rounded-full overflow-hidden">
                                        <motion.div
                                            className={cn("h-full bg-gradient-to-r", stat.gradient)}
                                            initial={{ width: 0 }}
                                            animate={{ width: `${Math.min((stat.value / data.summary.total) * 100, 100)}%` }}
                                            transition={{ delay: i * 0.1 + 0.5, duration: 1, ease: "easeOut" }}
                                        />
                                    </div>
                                </CardContent>
                            </Card>
                        </div>
                    </motion.div>
                ))}
            </div>

            {/* Unified Feed */}
            <Card className={cn(
                "border-none shadow-2xl overflow-hidden",
                isDark ? "bg-[#232629]/70 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
            )}>
                <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
                    <CardHeader className="border-b border-gray-100 dark:border-white/5 p-8 pb-0">
                        <TabsList className="bg-transparent gap-8 h-auto p-0">
                            {[
                                { id: 'all', label: 'Universal Feed', count: allItems.length },
                                { id: 'invoices', label: 'AR Pipeline', count: data.invoices.length },
                                { id: 'bills', label: 'AP Ledger', count: data.vendorBills.length },
                                { id: 'contracts', label: 'Risk Docs', count: data.contracts.length },
                            ].map(tab => (
                                <TabsTrigger
                                    key={tab.id}
                                    value={tab.id}
                                    className="px-0 py-4 data-[state=active]:bg-transparent data-[state=active]:shadow-none font-black uppercase text-[10px] tracking-widest border-b-2 border-transparent data-[state=active]:border-blue-600 data-[state=active]:text-blue-600 transition-all gap-2"
                                >
                                    {tab.label}
                                    <Badge variant="outline" className="h-5 min-w-[20px] px-1.5 flex items-center justify-center border-inherit text-[8px] bg-gray-50 dark:bg-white/5">{tab.count}</Badge>
                                </TabsTrigger>
                            ))}
                        </TabsList>
                    </CardHeader>

                    <CardContent className="p-8">
                        <TabsContent value="all" className="mt-0">
                            <AnimatePresence mode="popLayout">
                                {allItems.length === 0 ? (
                                    <div className="py-20 text-center opacity-20">
                                        <CheckCircle2 className="h-12 w-12 mx-auto mb-4" />
                                        <p className="font-black uppercase tracking-widest text-xs">Awaiting New Signals</p>
                                    </div>
                                ) : (
                                    allItems.map((item, idx) => (
                                        <ReminderCard key={item.id} item={item} index={idx} />
                                    ))
                                )}
                            </AnimatePresence>
                        </TabsContent>

                        <TabsContent value="invoices" className="mt-0">
                            {data.invoices.length === 0 ? (
                                <div className="py-20 text-center opacity-20">
                                    <CheckCircle2 className="h-12 w-12 mx-auto mb-4" />
                                    <p className="font-black uppercase tracking-widest text-xs">Signals Stabilized</p>
                                </div>
                            ) : (
                                data.invoices.map((item, idx) => (
                                    <ReminderCard key={item.id} item={mapToReminderItem(item, 'invoice')} index={idx} />
                                ))
                            )}
                        </TabsContent>

                        <TabsContent value="bills" className="mt-0">
                            {data.vendorBills.length === 0 ? (
                                <div className="py-20 text-center opacity-20">
                                    <CheckCircle2 className="h-12 w-12 mx-auto mb-4" />
                                    <p className="font-black uppercase tracking-widest text-xs">No Pending Bills</p>
                                </div>
                            ) : (
                                data.vendorBills.map((item, idx) => (
                                    <ReminderCard key={item.id} item={mapToReminderItem(item, 'bill')} index={idx} />
                                ))
                            )}
                        </TabsContent>

                        <TabsContent value="contracts" className="mt-0">
                            {data.contracts.length === 0 ? (
                                <div className="py-20 text-center opacity-20">
                                    <CheckCircle2 className="h-12 w-12 mx-auto mb-4" />
                                    <p className="font-black uppercase tracking-widest text-xs">Contracts Current</p>
                                </div>
                            ) : (
                                data.contracts.map((item, idx) => (
                                    <ReminderCard key={item.id} item={mapToReminderItem(item, 'contract')} index={idx} />
                                ))
                            )}
                        </TabsContent>
                    </CardContent>
                </Tabs>
            </Card>
        </div>
    );
}

export default MultiEntityReminderDashboard;
