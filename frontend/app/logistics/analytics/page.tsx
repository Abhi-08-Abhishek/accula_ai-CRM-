"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
    BarChart3,
    TrendingUp,
    TrendingDown,
    Package,
    Truck,
    Users,
    DollarSign,
    Clock,
    CheckCircle2,
    XCircle,
    RefreshCw,
    Calendar,
    Star,
    Target,
    ArrowUpRight,
    ArrowDownRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { toast } from "sonner";
import { logisticsApi } from "@/lib/api-client";
import { format, subDays, subMonths } from "date-fns";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { CompanySwitcher } from "@/components/company-switcher";
import { useTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";

interface AnalyticsData {
    deliveryMetrics: {
        summary: {
            total: number;
            delivered: number;
            failed: number;
            pending: number;
            inTransit: number;
            deliveryRate: number;
            failureRate: number;
            onTimeRate: number;
        };
        avgDeliveryHours: number;
        failedReasons: { reason: string; count: number }[];
    };
    topDrivers: {
        id: string;
        name: string;
        rating: number;
        periodStats: {
            assigned: number;
            delivered: number;
            deliveryRate: number;
        };
    }[];
    driverSummary: {
        totalDrivers: number;
        avgRating: number;
        avgDeliveryRate: number;
    };
    costSummary: {
        totalCost: number;
        totalShipments: number;
        avgCostPerShipment: number;
        breakdown: {
            shipping: number;
            cod: number;
            fuel: number;
            handling: number;
            insurance: number;
        };
    };
    costByCarrier: {
        carrierName: string;
        totalCost: number;
        shipmentCount: number;
    }[];
}

export default function AnalyticsPage() {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const [loading, setLoading] = useState(true);
    const [data, setData] = useState<AnalyticsData | null>(null);
    const [dateRange, setDateRange] = useState("30d");

    const getDateRange = () => {
        const endDate = new Date();
        let startDate: Date;
        switch (dateRange) {
            case "7d": startDate = subDays(endDate, 7); break;
            case "30d": startDate = subDays(endDate, 30); break;
            case "90d": startDate = subDays(endDate, 90); break;
            case "12m": startDate = subMonths(endDate, 12); break;
            default: startDate = subDays(endDate, 30);
        }
        return {
            startDate: format(startDate, "yyyy-MM-dd"),
            endDate: format(endDate, "yyyy-MM-dd"),
        };
    };

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const { startDate, endDate } = getDateRange();
            const res = await logisticsApi.getAnalyticsDashboard({ startDate, endDate });
            if (res.data.success) {
                setData(res.data.data);
            }
        } catch (error) {
            console.error("Failed to fetch analytics:", error);
            toast.error("Failed to load analytics");
        } finally {
            setLoading(false);
        }
    }, [dateRange]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat("en-IN", {
            style: "currency",
            currency: "INR",
            maximumFractionDigits: 0,
        }).format(amount);
    };

    // Enhanced KPI Card with ring indicator
    const KPICard = ({ title, value, subtitle, icon: Icon, trend, color, percentage }: any) => {
        const colorConfig: Record<string, { bg: string; text: string; ring: string; gradient: string }> = {
            blue: {
                bg: isDark ? "bg-blue-500/10" : "bg-blue-50",
                text: isDark ? "text-blue-400" : "text-blue-600",
                ring: "stroke-blue-500",
                gradient: "from-blue-500 to-blue-600"
            },
            green: {
                bg: isDark ? "bg-emerald-500/10" : "bg-emerald-50",
                text: isDark ? "text-emerald-400" : "text-emerald-600",
                ring: "stroke-emerald-500",
                gradient: "from-emerald-500 to-emerald-600"
            },
            red: {
                bg: isDark ? "bg-red-500/10" : "bg-red-50",
                text: isDark ? "text-red-400" : "text-red-600",
                ring: "stroke-red-500",
                gradient: "from-red-500 to-red-600"
            },
            purple: {
                bg: isDark ? "bg-purple-500/10" : "bg-purple-50",
                text: isDark ? "text-purple-400" : "text-purple-600",
                ring: "stroke-purple-500",
                gradient: "from-purple-500 to-purple-600"
            },
            yellow: {
                bg: isDark ? "bg-amber-500/10" : "bg-amber-50",
                text: isDark ? "text-amber-400" : "text-amber-600",
                ring: "stroke-amber-500",
                gradient: "from-amber-500 to-amber-600"
            },
            teal: {
                bg: isDark ? "bg-teal-500/10" : "bg-teal-50",
                text: isDark ? "text-teal-400" : "text-teal-600",
                ring: "stroke-teal-500",
                gradient: "from-teal-500 to-teal-600"
            },
            indigo: {
                bg: isDark ? "bg-indigo-500/10" : "bg-indigo-50",
                text: isDark ? "text-indigo-400" : "text-indigo-600",
                ring: "stroke-indigo-500",
                gradient: "from-indigo-500 to-indigo-600"
            },
            orange: {
                bg: isDark ? "bg-orange-500/10" : "bg-orange-50",
                text: isDark ? "text-orange-400" : "text-orange-600",
                ring: "stroke-orange-500",
                gradient: "from-orange-500 to-orange-600"
            },
        };

        const config = colorConfig[color] || colorConfig.blue;
        const circumference = 2 * Math.PI * 20;
        const strokeDashoffset = circumference - ((percentage || 0) / 100) * circumference;

        return (
            <Card className={cn(
                "border-0 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 group",
                isDark ? "bg-[#1e2124]" : "bg-white"
            )}>
                <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                        <div className="space-y-1">
                            <p className={cn(
                                "text-xs font-medium uppercase tracking-wide",
                                isDark ? "text-gray-500" : "text-gray-400"
                            )}>
                                {title}
                            </p>
                            <p className={cn(
                                "text-3xl font-bold tracking-tight",
                                isDark ? "text-white" : "text-gray-900"
                            )}>
                                {value}
                            </p>
                            {subtitle && (
                                <p className={cn(
                                    "text-xs",
                                    isDark ? "text-gray-500" : "text-gray-400"
                                )}>
                                    {subtitle}
                                </p>
                            )}
                        </div>
                        {/* Icon with optional ring progress */}
                        <div className="relative">
                            {percentage !== undefined && (
                                <svg className="w-14 h-14 -rotate-90 absolute -top-1 -right-1">
                                    <circle
                                        cx="28"
                                        cy="28"
                                        r="20"
                                        fill="none"
                                        strokeWidth="3"
                                        className={isDark ? "stroke-gray-700" : "stroke-gray-100"}
                                    />
                                    <circle
                                        cx="28"
                                        cy="28"
                                        r="20"
                                        fill="none"
                                        strokeWidth="3"
                                        strokeLinecap="round"
                                        className={config.ring}
                                        style={{
                                            strokeDasharray: circumference,
                                            strokeDashoffset,
                                            transition: "stroke-dashoffset 0.5s ease"
                                        }}
                                    />
                                </svg>
                            )}
                            <div className={cn(
                                "w-12 h-12 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                                config.bg
                            )}>
                                <Icon className={cn("w-6 h-6", config.text)} />
                            </div>
                        </div>
                    </div>
                    {trend !== undefined && (
                        <div className="mt-3 flex items-center gap-1.5">
                            <span className={cn(
                                "inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded",
                                trend >= 0
                                    ? "bg-emerald-500/10 text-emerald-500"
                                    : "bg-red-500/10 text-red-500"
                            )}>
                                {trend >= 0 ? (
                                    <ArrowUpRight className="w-3 h-3" />
                                ) : (
                                    <ArrowDownRight className="w-3 h-3" />
                                )}
                                {Math.abs(trend)}%
                            </span>
                            <span className={cn(
                                "text-xs",
                                isDark ? "text-gray-500" : "text-gray-400"
                            )}>
                                vs last period
                            </span>
                        </div>
                    )}
                </CardContent>
            </Card>
        );
    };

    return (
        <div className={cn("min-h-screen", isDark ? "bg-[#1a1d21]" : "bg-gray-50")}>
            {/* Header */}
            <div className={cn("border-b px-6 py-4", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white")}>
                <div className="flex items-center justify-between max-w-7xl mx-auto">
                    <div className="flex items-center gap-4">
                        <Link href="/logistics">
                            <Button variant="ghost" size="sm">← Back</Button>
                        </Link>
                        <div>
                            <h1 className={cn("text-2xl font-bold flex items-center gap-2", isDark && "text-white")}>
                                <BarChart3 className="w-6 h-6 text-purple-500" />
                                Logistics Analytics
                            </h1>
                            <p className="text-muted-foreground">
                                Delivery performance & insights
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Select value={dateRange} onValueChange={setDateRange}>
                            <SelectTrigger className="w-[140px]">
                                <Calendar className="w-4 h-4 mr-2" />
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="7d">Last 7 days</SelectItem>
                                <SelectItem value="30d">Last 30 days</SelectItem>
                                <SelectItem value="90d">Last 90 days</SelectItem>
                                <SelectItem value="12m">Last 12 months</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button variant="outline" onClick={fetchData} disabled={loading}>
                            <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                        </Button>
                        <CompanySwitcher />
                        <ThemeToggle />
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto p-6 space-y-6">
                {loading ? (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                        {[1, 2, 3, 4].map(i => <Skeleton key={i} className="h-32" />)}
                    </div>
                ) : data ? (
                    <>
                        {/* KPI Cards Row 1 */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <KPICard
                                title="Total Shipments"
                                value={data.deliveryMetrics.summary.total.toLocaleString()}
                                subtitle={`${data.deliveryMetrics.summary.inTransit} in transit`}
                                icon={Package}
                                color="blue"
                            />
                            <KPICard
                                title="Delivery Rate"
                                value={`${data.deliveryMetrics.summary.deliveryRate}%`}
                                subtitle={`${data.deliveryMetrics.summary.delivered} delivered`}
                                icon={CheckCircle2}
                                color="green"
                                percentage={data.deliveryMetrics.summary.deliveryRate}
                            />
                            <KPICard
                                title="Failure Rate"
                                value={`${data.deliveryMetrics.summary.failureRate}%`}
                                subtitle={`${data.deliveryMetrics.summary.failed} failed`}
                                icon={XCircle}
                                color="red"
                                percentage={data.deliveryMetrics.summary.failureRate}
                            />
                            <KPICard
                                title="Avg Delivery Time"
                                value={data.deliveryMetrics.avgDeliveryHours ? `${data.deliveryMetrics.avgDeliveryHours}h` : "N/A"}
                                subtitle="From creation to delivery"
                                icon={Clock}
                                color="purple"
                            />
                        </div>

                        {/* KPI Cards Row 2 */}
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
                            <KPICard
                                title="Total Cost"
                                value={formatCurrency(data.costSummary.totalCost)}
                                subtitle={`Avg ${formatCurrency(data.costSummary.avgCostPerShipment)}/shipment`}
                                icon={DollarSign}
                                color="yellow"
                            />
                            <KPICard
                                title="On-Time Rate"
                                value={`${data.deliveryMetrics.summary.onTimeRate}%`}
                                icon={Target}
                                color="teal"
                                percentage={data.deliveryMetrics.summary.onTimeRate}
                            />
                            <KPICard
                                title="Active Drivers"
                                value={data.driverSummary.totalDrivers}
                                subtitle={`Avg rating: ${data.driverSummary.avgRating}/5`}
                                icon={Users}
                                color="indigo"
                            />
                            <KPICard
                                title="Driver Delivery Rate"
                                value={`${data.driverSummary.avgDeliveryRate}%`}
                                icon={Truck}
                                color="orange"
                                percentage={data.driverSummary.avgDeliveryRate}
                            />
                        </div>

                        {/* Main Content Grid */}
                        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                            {/* Top Drivers */}
                            <Card className={cn(
                                "border-0 shadow-sm",
                                isDark ? "bg-[#1e2124]" : "bg-white"
                            )}>
                                <CardHeader className="pb-3">
                                    <div className="flex items-center gap-2">
                                        <div className={cn(
                                            "p-2 rounded-lg",
                                            isDark ? "bg-amber-500/10" : "bg-amber-50"
                                        )}>
                                            <Star className={cn(
                                                "w-4 h-4",
                                                isDark ? "text-amber-400" : "text-amber-600"
                                            )} />
                                        </div>
                                        <CardTitle className={cn(
                                            "text-base",
                                            isDark ? "text-white" : "text-gray-900"
                                        )}>
                                            Top Performing Drivers
                                        </CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {data.topDrivers.length > 0 ? (
                                        data.topDrivers.map((driver, idx) => (
                                            <div
                                                key={driver.id}
                                                className={cn(
                                                    "flex items-center gap-3 p-2 rounded-lg transition-colors",
                                                    isDark ? "hover:bg-gray-800" : "hover:bg-gray-50"
                                                )}
                                            >
                                                <div className={cn(
                                                    "w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold",
                                                    idx === 0 && "bg-gradient-to-br from-amber-400 to-amber-500 text-white",
                                                    idx === 1 && "bg-gradient-to-br from-gray-300 to-gray-400 text-white",
                                                    idx === 2 && "bg-gradient-to-br from-orange-400 to-orange-500 text-white",
                                                    idx > 2 && (isDark ? "bg-gray-700 text-gray-300" : "bg-gray-100 text-gray-600")
                                                )}>
                                                    {idx + 1}
                                                </div>
                                                <div className="flex-1 min-w-0">
                                                    <p className={cn(
                                                        "font-medium truncate",
                                                        isDark ? "text-white" : "text-gray-900"
                                                    )}>{driver.name}</p>
                                                    <p className={cn(
                                                        "text-xs",
                                                        isDark ? "text-gray-500" : "text-gray-400"
                                                    )}>
                                                        {driver.periodStats.delivered}/{driver.periodStats.assigned} deliveries
                                                    </p>
                                                </div>
                                                <Badge className="bg-emerald-500/10 text-emerald-500 border-0">
                                                    {driver.periodStats.deliveryRate}%
                                                </Badge>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-center py-8">
                                            <Users className={cn(
                                                "w-10 h-10 mx-auto mb-2",
                                                isDark ? "text-gray-600" : "text-gray-300"
                                            )} />
                                            <p className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-400")}>
                                                No driver data available
                                            </p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Failed Delivery Reasons */}
                            <Card className={cn(
                                "border-0 shadow-sm",
                                isDark ? "bg-[#1e2124]" : "bg-white"
                            )}>
                                <CardHeader className="pb-3">
                                    <div className="flex items-center gap-2">
                                        <div className={cn(
                                            "p-2 rounded-lg",
                                            isDark ? "bg-red-500/10" : "bg-red-50"
                                        )}>
                                            <XCircle className={cn(
                                                "w-4 h-4",
                                                isDark ? "text-red-400" : "text-red-600"
                                            )} />
                                        </div>
                                        <CardTitle className={cn(
                                            "text-base",
                                            isDark ? "text-white" : "text-gray-900"
                                        )}>
                                            Failure Reasons
                                        </CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-4">
                                    {data.deliveryMetrics.failedReasons.length > 0 ? (
                                        data.deliveryMetrics.failedReasons.map((reason, idx) => {
                                            const percentage = data.deliveryMetrics.summary.failed > 0
                                                ? (reason.count / data.deliveryMetrics.summary.failed) * 100
                                                : 0;
                                            return (
                                                <div key={idx} className="space-y-2">
                                                    <div className="flex justify-between items-center text-sm">
                                                        <span className={isDark ? "text-gray-300" : "text-gray-600"}>
                                                            {reason.reason}
                                                        </span>
                                                        <span className={cn(
                                                            "font-semibold",
                                                            isDark ? "text-white" : "text-gray-900"
                                                        )}>
                                                            {reason.count}
                                                        </span>
                                                    </div>
                                                    <div className={cn(
                                                        "h-2 rounded-full overflow-hidden",
                                                        isDark ? "bg-gray-700" : "bg-gray-100"
                                                    )}>
                                                        <div
                                                            className="h-full bg-gradient-to-r from-red-400 to-red-500 rounded-full transition-all duration-500"
                                                            style={{ width: `${percentage}%` }}
                                                        />
                                                    </div>
                                                </div>
                                            );
                                        })
                                    ) : (
                                        <div className="text-center py-8">
                                            <CheckCircle2 className="w-10 h-10 text-emerald-500 mx-auto mb-2" />
                                            <p className={cn(
                                                "text-sm font-medium",
                                                isDark ? "text-emerald-400" : "text-emerald-600"
                                            )}>
                                                No failed deliveries!
                                            </p>
                                            <p className={cn("text-xs mt-1", isDark ? "text-gray-500" : "text-gray-400")}>
                                                Great performance this period
                                            </p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>

                            {/* Cost by Carrier */}
                            <Card className={cn(
                                "border-0 shadow-sm",
                                isDark ? "bg-[#1e2124]" : "bg-white"
                            )}>
                                <CardHeader className="pb-3">
                                    <div className="flex items-center gap-2">
                                        <div className={cn(
                                            "p-2 rounded-lg",
                                            isDark ? "bg-emerald-500/10" : "bg-emerald-50"
                                        )}>
                                            <DollarSign className={cn(
                                                "w-4 h-4",
                                                isDark ? "text-emerald-400" : "text-emerald-600"
                                            )} />
                                        </div>
                                        <CardTitle className={cn(
                                            "text-base",
                                            isDark ? "text-white" : "text-gray-900"
                                        )}>
                                            Cost by Carrier
                                        </CardTitle>
                                    </div>
                                </CardHeader>
                                <CardContent className="space-y-3">
                                    {data.costByCarrier.length > 0 ? (
                                        data.costByCarrier.map((carrier, idx) => (
                                            <div
                                                key={idx}
                                                className={cn(
                                                    "flex items-center justify-between p-2 rounded-lg transition-colors",
                                                    isDark ? "hover:bg-gray-800" : "hover:bg-gray-50"
                                                )}
                                            >
                                                <div className="flex items-center gap-3">
                                                    <div className={cn(
                                                        "w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs",
                                                        isDark ? "bg-gray-700 text-gray-300" : "bg-gray-100 text-gray-600"
                                                    )}>
                                                        {carrier.carrierName.substring(0, 2).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <p className={cn(
                                                            "font-medium text-sm",
                                                            isDark ? "text-white" : "text-gray-900"
                                                        )}>
                                                            {carrier.carrierName}
                                                        </p>
                                                        <p className={cn(
                                                            "text-xs",
                                                            isDark ? "text-gray-500" : "text-gray-400"
                                                        )}>
                                                            {carrier.shipmentCount} shipments
                                                        </p>
                                                    </div>
                                                </div>
                                                <p className={cn(
                                                    "font-bold text-sm",
                                                    isDark ? "text-white" : "text-gray-900"
                                                )}>
                                                    {formatCurrency(carrier.totalCost)}
                                                </p>
                                            </div>
                                        ))
                                    ) : (
                                        <div className="text-center py-8">
                                            <Truck className={cn(
                                                "w-10 h-10 mx-auto mb-2",
                                                isDark ? "text-gray-600" : "text-gray-300"
                                            )} />
                                            <p className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-400")}>
                                                No carrier data available
                                            </p>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        </div>

                        {/* Enhanced Cost Breakdown */}
                        <Card className={cn(
                            "border-0 shadow-sm",
                            isDark ? "bg-[#1e2124]" : "bg-white"
                        )}>
                            <CardHeader className="pb-3">
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-2">
                                        <div className={cn(
                                            "p-2 rounded-lg",
                                            isDark ? "bg-purple-500/10" : "bg-purple-50"
                                        )}>
                                            <BarChart3 className={cn(
                                                "w-4 h-4",
                                                isDark ? "text-purple-400" : "text-purple-600"
                                            )} />
                                        </div>
                                        <div>
                                            <CardTitle className={cn(
                                                "text-base",
                                                isDark ? "text-white" : "text-gray-900"
                                            )}>
                                                Cost Breakdown
                                            </CardTitle>
                                            <CardDescription className={cn(
                                                "text-xs",
                                                isDark ? "text-gray-500" : "text-gray-400"
                                            )}>
                                                Distribution of shipping costs
                                            </CardDescription>
                                        </div>
                                    </div>
                                    <p className={cn(
                                        "text-xl font-bold",
                                        isDark ? "text-white" : "text-gray-900"
                                    )}>
                                        {formatCurrency(data.costSummary.totalCost)}
                                    </p>
                                </div>
                            </CardHeader>
                            <CardContent>
                                {/* Visual Bar */}
                                <div className="flex h-3 rounded-full overflow-hidden mb-6">
                                    {[
                                        { value: data.costSummary.breakdown.shipping, color: "bg-blue-500" },
                                        { value: data.costSummary.breakdown.cod, color: "bg-emerald-500" },
                                        { value: data.costSummary.breakdown.fuel, color: "bg-amber-500" },
                                        { value: data.costSummary.breakdown.handling, color: "bg-purple-500" },
                                        { value: data.costSummary.breakdown.insurance, color: "bg-red-500" },
                                    ].map((item, idx) => {
                                        const percentage = data.costSummary.totalCost > 0
                                            ? (item.value / data.costSummary.totalCost) * 100
                                            : 0;
                                        return (
                                            <div
                                                key={idx}
                                                className={cn(item.color, "transition-all duration-500")}
                                                style={{ width: `${percentage}%` }}
                                            />
                                        );
                                    })}
                                </div>

                                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                                    {[
                                        { label: "Shipping", value: data.costSummary.breakdown.shipping, color: "blue", icon: "📦" },
                                        { label: "COD", value: data.costSummary.breakdown.cod, color: "emerald", icon: "💵" },
                                        { label: "Fuel", value: data.costSummary.breakdown.fuel, color: "amber", icon: "⛽" },
                                        { label: "Handling", value: data.costSummary.breakdown.handling, color: "purple", icon: "🤲" },
                                        { label: "Insurance", value: data.costSummary.breakdown.insurance, color: "red", icon: "🛡️" },
                                    ].map(item => {
                                        const percentage = data.costSummary.totalCost > 0
                                            ? ((item.value / data.costSummary.totalCost) * 100).toFixed(1)
                                            : "0";
                                        return (
                                            <div
                                                key={item.label}
                                                className={cn(
                                                    "p-4 rounded-xl transition-all hover:shadow-md",
                                                    isDark ? `bg-${item.color}-500/10` : `bg-${item.color}-50`
                                                )}
                                            >
                                                <div className="flex items-center gap-2 mb-2">
                                                    <span className="text-lg">{item.icon}</span>
                                                    <span className={cn(
                                                        "text-sm font-medium",
                                                        isDark ? "text-gray-300" : "text-gray-600"
                                                    )}>
                                                        {item.label}
                                                    </span>
                                                </div>
                                                <p className={cn(
                                                    "text-xl font-bold",
                                                    isDark ? `text-${item.color}-400` : `text-${item.color}-600`
                                                )}>
                                                    {formatCurrency(item.value)}
                                                </p>
                                                <p className={cn(
                                                    "text-xs mt-1",
                                                    isDark ? "text-gray-500" : "text-gray-400"
                                                )}>
                                                    {percentage}% of total
                                                </p>
                                            </div>
                                        );
                                    })}
                                </div>
                            </CardContent>
                        </Card>
                    </>
                ) : (
                    <div className="text-center py-12 text-muted-foreground">
                        <BarChart3 className="w-12 h-12 mx-auto mb-4 opacity-30" />
                        <p>No analytics data available</p>
                    </div>
                )}
            </div>
        </div>
    );
}
