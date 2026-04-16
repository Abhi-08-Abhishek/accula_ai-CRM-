"use client";

import { useEffect, useState } from "react";
import { useTheme } from "@/contexts/theme-context";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { useToast } from "@/components/ui/use-toast";
import api from "@/lib/api";
import {
    BarChart3, TrendingUp, Users, Bell, AlertTriangle,
    Phone, Mail, MessageSquare, RefreshCcw, Loader2,
    CheckCircle2, XCircle, Clock, Sparkles, ChevronRight
} from "lucide-react";
import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { PredictiveCashInTimeline } from "./PredictiveCashInTimeline";
import { LegalEscalationCandidates } from "./LegalEscalationCandidates";
import { CustomerActivityFeed } from "./CustomerActivityFeed";

interface ChannelStats {
    sent: number;
    success: number;
    paidAfter: number;
}

interface RiskCustomer {
    id: string;
    name: string;
    score: number;
    avgDaysToPay: number;
}

interface DashboardData {
    period: { start: string; end: string };
    totalReminders: number;
    channelStats: Record<string, ChannelStats>;
    highRiskCustomers: RiskCustomer[];
    recommendations: { type: string; message: string }[];
}

export function ReminderAnalyticsDashboard() {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const { toast } = useToast();

    const [loading, setLoading] = useState(true);
    const [data, setData] = useState<DashboardData | null>(null);

    const fetchDashboard = async () => {
        try {
            setLoading(true);
            const res = await api.get("/v1/reminders/analytics/dashboard");
            if (res.data.success) {
                setData(res.data.data);
            }
        } catch (err: any) {
            toast({
                title: "Error",
                description: err.response?.data?.message || "Failed to load analytics",
                variant: "destructive"
            });
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboard();
    }, []);

    const getChannelIcon = (channel: string) => {
        switch (channel) {
            case 'email': return <Mail className="h-4 w-4" />;
            case 'sms': return <MessageSquare className="h-4 w-4" />;
            case 'whatsapp': return <MessageSquare className="h-4 w-4 text-green-500" />;
            case 'call': return <Phone className="h-4 w-4" />;
            default: return <Bell className="h-4 w-4" />;
        }
    };

    const getSuccessRate = (stats: ChannelStats) => {
        if (stats.sent === 0) return 0;
        return Math.round((stats.success / stats.sent) * 100);
    };

    const getConversionRate = (stats: ChannelStats) => {
        if (stats.sent === 0) return 0;
        return Math.round((stats.paidAfter / stats.sent) * 100);
    };

    if (loading) {
        return (
            <div className="flex flex-col items-center justify-center p-20 space-y-4">
                <Loader2 className="h-10 w-10 animate-spin text-blue-600" />
                <p className="text-sm font-medium text-gray-500 animate-pulse">Gathering intelligence...</p>
            </div>
        );
    }

    if (!data) return null;

    return (
        <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-8"
        >
            <div className="space-y-4">
                <PredictiveCashInTimeline />
            </div>

            <LegalEscalationCandidates />

            <div className="flex items-center justify-between mt-12 mb-6">
                <div>
                    <h2 className={cn("text-2xl font-black tracking-tight", isDark ? "text-white" : "text-gray-900")}>
                        Reminder Performance <span className="text-blue-600">Analytics</span>
                    </h2>
                    <p className={cn("text-sm font-medium", isDark ? "text-gray-400" : "text-gray-500")}>
                        Analyzing 30-day touchpoint effectiveness
                    </p>
                </div>
                <Button
                    variant="outline"
                    size="sm"
                    onClick={fetchDashboard}
                    disabled={loading}
                    className="rounded-xl border-blue-200 dark:border-blue-900/30 hover:bg-blue-50 dark:hover:bg-blue-900/10"
                >
                    <RefreshCcw className={cn("h-4 w-4 mr-1.5", loading && "animate-spin")} />
                    Refresh
                </Button>
            </div>

            {/* Summary Cards */}
            <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
                {[
                    { label: 'Touchpoints', value: data.totalReminders, icon: Bell, color: 'blue', border: 'bg-blue-500' },
                    {
                        label: 'Delivery Rate',
                        value: `${data.totalReminders > 0 ? Math.round(Object.values(data.channelStats).reduce((acc, s) => acc + s.success, 0) / data.totalReminders * 100) : 0}%`,
                        icon: CheckCircle2, color: 'emerald', border: 'bg-emerald-500'
                    },
                    {
                        label: 'Paid After',
                        value: `${data.totalReminders > 0 ? Math.round(Object.values(data.channelStats).reduce((acc, s) => acc + s.paidAfter, 0) / data.totalReminders * 100) : 0}%`,
                        icon: TrendingUp, color: 'indigo', border: 'bg-indigo-500'
                    },
                    { label: 'Risk Watch', value: data.highRiskCustomers.length, icon: AlertTriangle, color: 'rose', border: 'bg-rose-500' }
                ].map((stat, i) => (
                    <motion.div
                        key={stat.label}
                        initial={{ opacity: 0, scale: 0.9 }}
                        animate={{ opacity: 1, scale: 1 }}
                        transition={{ delay: i * 0.1 }}
                    >
                        <Card className={cn(
                            "relative overflow-hidden group border-none shadow-xl transition-all hover:-translate-y-1",
                            isDark ? "bg-[#232629]/80 backdrop-blur-xl border border-white/5" : "bg-white/70 backdrop-blur-md border border-gray-100"
                        )}>
                            <div className={cn("absolute top-0 left-0 w-1.5 h-full", stat.border)} />
                            <CardContent className="p-6">
                                <div className="flex items-center gap-4">
                                    <div className={cn(
                                        "p-3 rounded-2xl shadow-lg transition-transform group-hover:scale-110",
                                        isDark ? `bg-${stat.color}-500/10 text-${stat.color}-400` : `bg-${stat.color}-50 text-${stat.color}-600`
                                    )}>
                                        <stat.icon className="h-6 w-6" />
                                    </div>
                                    <div className="space-y-0.5">
                                        <p className={cn("text-[10px] font-black uppercase tracking-[0.2em]", isDark ? "text-gray-500" : "text-gray-400")}>
                                            {stat.label}
                                        </p>
                                        <p className={cn("text-3xl font-black", isDark ? "text-white" : "text-gray-900")}>
                                            {stat.value}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </motion.div>
                ))}
            </div>

            {/* Main Content Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Channel Performance */}
                <Card className={cn(
                    "lg:col-span-2 border-none shadow-2xl",
                    isDark ? "bg-[#232629]/80 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
                )}>
                    <CardHeader className="pb-2">
                        <CardTitle className={cn("text-lg font-black uppercase tracking-tight", isDark ? "text-white" : "")}>
                            Channel Efficiency Matrix
                        </CardTitle>
                        <CardDescription>A/B performance metrics across delivery methods</CardDescription>
                    </CardHeader>
                    <CardContent className="pt-6">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-8">
                            {Object.entries(data.channelStats).map(([channel, stats], i) => (
                                <motion.div
                                    key={channel}
                                    initial={{ opacity: 0, x: -20 }}
                                    animate={{ opacity: 1, x: 0 }}
                                    transition={{ delay: 0.4 + (i * 0.1) }}
                                    className="space-y-4"
                                >
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-3">
                                            <div className={cn(
                                                "p-2 rounded-xl",
                                                isDark ? "bg-white/5" : "bg-gray-50"
                                            )}>
                                                {getChannelIcon(channel)}
                                            </div>
                                            <div>
                                                <p className={cn("text-sm font-black capitalize", isDark ? "text-white" : "text-gray-900")}>
                                                    {channel}
                                                </p>
                                                <p className="text-[10px] font-bold text-gray-500 uppercase">{stats.sent} volume</p>
                                            </div>
                                        </div>
                                        <div className="text-right">
                                            <p className="text-sm font-black text-blue-600">{getSuccessRate(stats)}%</p>
                                            <p className="text-[10px] font-bold text-gray-400 uppercase">Success</p>
                                        </div>
                                    </div>
                                    <div className="relative h-2.5 w-full bg-gray-100 dark:bg-white/5 rounded-full overflow-hidden">
                                        <motion.div
                                            initial={{ width: 0 }}
                                            animate={{ width: `${getSuccessRate(stats)}%` }}
                                            transition={{ duration: 1.5, ease: "circOut" }}
                                            className={cn(
                                                "absolute h-full rounded-full",
                                                channel === 'whatsapp' ? "bg-emerald-500" : "bg-blue-600"
                                            )}
                                        />
                                    </div>
                                    <div className="flex justify-between text-[10px] font-black uppercase tracking-wider">
                                        <span className="text-gray-400">Conversion Rate</span>
                                        <span className="text-emerald-500">{getConversionRate(stats)}% Paid</span>
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    </CardContent>
                </Card>

                {/* Recommendations */}
                <Card className={cn(
                    "border-none shadow-2xl",
                    isDark ? "bg-indigo-600/10 backdrop-blur-xl border border-indigo-500/20" : "bg-indigo-50 border border-indigo-100"
                )}>
                    <CardHeader>
                        <CardTitle className={cn("flex items-center gap-2 font-black uppercase text-sm tracking-widest", isDark ? "text-indigo-300" : "text-indigo-900")}>
                            <BarChart3 className="h-4 w-4" />
                            AI Insights
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {data.recommendations.length === 0 ? (
                            <p className={cn("text-sm italic", isDark ? "text-indigo-400/60" : "text-indigo-400")}>
                                Insufficient data for AI modeling...
                            </p>
                        ) : (
                            <div className="space-y-4">
                                {data.recommendations.map((rec, i) => (
                                    <motion.div
                                        key={i}
                                        initial={{ opacity: 0, y: 10 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        transition={{ delay: 0.6 + (i * 0.1) }}
                                        className={cn(
                                            "relative p-4 rounded-2xl border text-sm font-medium leading-relaxed shadow-sm",
                                            rec.type === 'success' && "bg-white/90 border-emerald-100 text-emerald-900 dark:bg-emerald-900/40 dark:border-emerald-800 dark:text-emerald-200",
                                            rec.type === 'warning' && "bg-white/90 border-amber-100 text-amber-900 dark:bg-amber-900/40 dark:border-amber-800 dark:text-amber-200",
                                            rec.type === 'info' && "bg-white/90 border-blue-100 text-blue-900 dark:bg-blue-900/40 dark:border-blue-800 dark:text-blue-200"
                                        )}
                                    >
                                        <Sparkles className="absolute -top-1.5 -right-1.5 h-4 w-4 text-white p-0.5 rounded-full bg-inherit border inherit" />
                                        {rec.message}
                                    </motion.div>
                                ))}
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Live Activity Feed */}
            <div className="mb-6">
                <CustomerActivityFeed />
            </div>

            {/* High Risk Customers Table-inspired View */}
            <Card className={cn(
                "border-none shadow-2xl overflow-hidden",
                isDark ? "bg-[#232629]/80 backdrop-blur-xl" : "bg-white/70 backdrop-blur-md"
            )}>
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle className={cn("flex items-center gap-2 font-black uppercase tracking-tight", isDark ? "text-white" : "")}>
                            <AlertTriangle className="h-5 w-5 text-rose-500" />
                            High Risk Velocity List
                        </CardTitle>
                        <CardDescription>Customers requiring immediate strategy intervention</CardDescription>
                    </div>
                </CardHeader>
                <CardContent>
                    {data.highRiskCustomers.length === 0 ? (
                        <div className="py-12 text-center">
                            <CheckCircle2 className="h-12 w-12 text-emerald-500/20 mx-auto mb-4" />
                            <p className={cn("text-sm font-bold opacity-50", isDark ? "text-gray-400" : "text-gray-600")}>
                                All accounts within safe velocity thresholds
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {data.highRiskCustomers.map((customer, i) => (
                                <motion.div
                                    key={customer.id}
                                    initial={{ opacity: 0, y: 5 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    transition={{ delay: 0.8 + (i * 0.05) }}
                                    className={cn(
                                        "group flex items-center justify-between p-4 rounded-2xl transition-all cursor-pointer",
                                        isDark ? "hover:bg-white/5" : "hover:bg-gray-50"
                                    )}
                                >
                                    <div className="flex items-center gap-4">
                                        <div className={cn(
                                            "w-10 h-10 rounded-full flex items-center justify-center font-black text-xs",
                                            isDark ? "bg-rose-500/10 text-rose-400" : "bg-rose-50 text-rose-600"
                                        )}>
                                            {customer.name.split(' ').map(n => n[0]).join('')}
                                        </div>
                                        <div>
                                            <p className={cn("font-black tracking-tight", isDark ? "text-white" : "text-gray-900")}>
                                                {customer.name}
                                            </p>
                                            <p className="text-[10px] font-bold text-gray-500 uppercase tracking-tighter">
                                                Avg {customer.avgDaysToPay} Days PDD (Payment Delay Days)
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-6">
                                        <div className="text-right">
                                            <p className={cn("text-lg font-black", i === 0 ? "text-rose-500" : isDark ? "text-white" : "text-gray-900")}>
                                                #{customer.score}
                                            </p>
                                            <p className="text-[10px] font-black text-gray-400 uppercase tracking-widest">Risk Index</p>
                                        </div>
                                        <ChevronRight className="h-5 w-5 text-gray-300 group-hover:text-blue-500 transition-colors" />
                                    </div>
                                </motion.div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </motion.div>
    );
}

export default ReminderAnalyticsDashboard;
