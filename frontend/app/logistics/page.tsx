"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
    Package,
    Truck,
    MapPin,
    Clock,
    CheckCircle2,
    AlertCircle,
    ArrowUpRight,
    Plus,
    Search,
    Filter,
    RefreshCw,
    Eye,
    MoreHorizontal,
    TrendingUp,
    TrendingDown,
    Box,
    Send,
    RotateCcw,
    Calendar,
    Building2,
    ChevronRight,
    ArrowUp,
    ArrowDown,
    BarChart3,
    Loader2,
    Zap,
    Radio,
    Map,
    LayoutDashboard,
    Navigation,
    ClipboardList,
    ShieldCheck,
    Beaker,
} from "lucide-react";
import { LiveTrackingMap } from "@/components/logistics/LiveTrackingMap";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from "@/components/ui/table";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
    DialogFooter,
} from "@/components/ui/dialog";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { logisticsApi } from "@/lib/api-client";
import { formatDistanceToNow, format } from "date-fns";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { ThemeToggle } from "@/components/theme-toggle";
import { CompanySwitcher } from "@/components/company-switcher";
import { useTheme } from "@/contexts/theme-context";
import { useAuth } from "@/contexts/auth-context";
import { cn } from "@/lib/utils";

// Types
interface ShipmentSummary {
    totals: {
        count: number;
        shippingCost: number;
        codAmount: number;
        codCollected: number;
    };
    byStatus: Record<string, number>;
    byType: Record<string, number>;
    inTransit: number;
    pending: number;
    delivered: number;
    failed: number;
    rto: number;
    onTimeDeliveryRate: number;
    recentShipments: any[];
}

interface Shipment {
    id: string;
    shipmentNumber: string;
    trackingNumber?: string;
    type: string;
    priority: string;
    status: string;
    destCity?: string;
    destState?: string;
    estimatedDelivery?: string;
    actualDelivery?: string;
    totalShippingCost: number;
    createdAt: string;
    carrier?: { id: string; name: string; code: string };
    customer?: { id: string; name: string };
    vendor?: { id: string; name: string };
    salesOrder?: { id: string; orderNumber: string };
    purchaseOrder?: { id: string; poNumber: string };
    invoice?: { id: string; invoiceNumber: string };
    _count?: { items: number; packages: number; events: number };
}

interface ShipmentRowProps {
    shipment: Shipment;
    onView: (id: string) => void;
}

// Status color mapping
const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
        Draft: "bg-gray-100 text-gray-800",
        Pending: "bg-yellow-100 text-yellow-800",
        AwaitingPickup: "bg-blue-100 text-blue-800",
        PickedUp: "bg-indigo-100 text-indigo-800",
        InTransit: "bg-purple-100 text-purple-800",
        AtHub: "bg-cyan-100 text-cyan-800",
        OutForDelivery: "bg-orange-100 text-orange-800",
        Delivered: "bg-green-100 text-green-800",
        PartialDelivered: "bg-lime-100 text-lime-800",
        Failed: "bg-red-100 text-red-800",
        RtoInitiated: "bg-pink-100 text-pink-800",
        RtoInTransit: "bg-rose-100 text-rose-800",
        RtoDelivered: "bg-amber-100 text-amber-800",
        Cancelled: "bg-stone-100 text-stone-800",
        OnHold: "bg-slate-100 text-slate-800",
        Exception: "bg-red-200 text-red-900",
    };
    return colors[status] || "bg-gray-100 text-gray-800";
};

const getTypeColor = (type: string) => {
    const colors: Record<string, string> = {
        Outbound: "bg-blue-500",
        Inbound: "bg-green-500",
        Transfer: "bg-purple-500",
        Return: "bg-orange-500",
        DropShip: "bg-cyan-500",
    };
    return colors[type] || "bg-gray-500";
};

// Enhanced Stats Card Component with Industrial Design
const StatCard = ({
    title,
    value,
    icon: Icon,
    trend,
    trendValue,
    color = "blue",
    loading = false,
    isDark = false,
    subtitle,
    onClick,
    percentage,
    showRing = false,
}: {
    title: string;
    value: string | number;
    icon: React.ElementType;
    trend?: "up" | "down" | "neutral";
    trendValue?: string;
    color?: string;
    loading?: boolean;
    isDark?: boolean;
    subtitle?: string;
    onClick?: () => void;
    percentage?: number;
    showRing?: boolean;
}) => {
    const colorConfig: Record<string, { gradient: string; bg: string; ring: string; text: string; stroke: string }> = {
        blue: { gradient: "from-blue-500 to-blue-600", bg: "bg-blue-500/10", ring: "ring-blue-500/20", text: "text-blue-500", stroke: "stroke-blue-500" },
        green: { gradient: "from-emerald-500 to-emerald-600", bg: "bg-emerald-500/10", ring: "ring-emerald-500/20", text: "text-emerald-500", stroke: "stroke-emerald-500" },
        purple: { gradient: "from-purple-500 to-purple-600", bg: "bg-purple-500/10", ring: "ring-purple-500/20", text: "text-purple-500", stroke: "stroke-purple-500" },
        orange: { gradient: "from-orange-500 to-amber-500", bg: "bg-orange-500/10", ring: "ring-orange-500/20", text: "text-orange-500", stroke: "stroke-orange-500" },
        red: { gradient: "from-red-500 to-rose-500", bg: "bg-red-500/10", ring: "ring-red-500/20", text: "text-red-500", stroke: "stroke-red-500" },
        indigo: { gradient: "from-indigo-500 to-violet-500", bg: "bg-indigo-500/10", ring: "ring-indigo-500/20", text: "text-indigo-500", stroke: "stroke-indigo-500" },
    };

    const config = colorConfig[color] || colorConfig.blue;
    const circumference = 2 * Math.PI * 20;
    const strokeDashoffset = percentage !== undefined ? circumference - (percentage / 100) * circumference : circumference;

    if (loading) {
        return (
            <Card className={cn(
                "relative overflow-hidden border-0 shadow-sm",
                isDark ? "bg-[#1e2124]" : "bg-white"
            )}>
                <CardContent className="p-5">
                    <div className="flex items-start justify-between">
                        <div className="space-y-2">
                            <Skeleton className={cn("h-3 w-20", isDark && "bg-gray-700")} />
                            <Skeleton className={cn("h-8 w-14", isDark && "bg-gray-700")} />
                            <Skeleton className={cn("h-3 w-16", isDark && "bg-gray-700")} />
                        </div>
                        <Skeleton className={cn("h-12 w-12 rounded-xl", isDark && "bg-gray-700")} />
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card
            className={cn(
                "relative overflow-hidden border-0 shadow-sm transition-all duration-300 group",
                "hover:shadow-lg hover:-translate-y-0.5",
                isDark ? "bg-[#1e2124] hover:bg-[#232629]" : "bg-white hover:bg-gray-50",
                onClick && "cursor-pointer"
            )}
            onClick={onClick}
        >
            <CardContent className="p-5">
                <div className="flex items-start justify-between">
                    <div className="space-y-1">
                        <p className={cn(
                            "text-xs font-medium uppercase tracking-wider",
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
                        {(trend || subtitle) && (
                            <div className="flex items-center gap-1.5 pt-1">
                                {trend && trendValue && (
                                    <span className={cn(
                                        "inline-flex items-center gap-0.5 text-xs font-semibold px-1.5 py-0.5 rounded",
                                        trend === "up" && "bg-emerald-500/10 text-emerald-500",
                                        trend === "down" && "bg-red-500/10 text-red-500",
                                        trend === "neutral" && "bg-gray-500/10 text-gray-500"
                                    )}>
                                        {trend === "up" && <ArrowUp className="w-3 h-3" />}
                                        {trend === "down" && <ArrowDown className="w-3 h-3" />}
                                        {trendValue}
                                    </span>
                                )}
                                {subtitle && (
                                    <span className={cn(
                                        "text-xs",
                                        isDark ? "text-gray-500" : "text-gray-400"
                                    )}>
                                        {subtitle}
                                    </span>
                                )}
                            </div>
                        )}
                    </div>
                    <div className="relative">
                        {showRing && percentage !== undefined && (
                            <svg className="w-14 h-14 -rotate-90 absolute -top-1 -right-1">
                                <circle
                                    cx="28" cy="28" r="20"
                                    fill="none" strokeWidth="4"
                                    className={isDark ? "stroke-gray-700" : "stroke-gray-100"}
                                />
                                <circle
                                    cx="28" cy="28" r="20"
                                    fill="none" strokeWidth="4"
                                    strokeLinecap="round"
                                    className={config.stroke}
                                    style={{
                                        strokeDasharray: circumference,
                                        strokeDashoffset,
                                        transition: "stroke-dashoffset 0.8s ease"
                                    }}
                                />
                            </svg>
                        )}
                        <div className={cn(
                            "p-3 rounded-xl ring-1 transition-all duration-300",
                            config.bg,
                            config.ring,
                            "group-hover:scale-110 group-hover:ring-2"
                        )}>
                            <Icon className={cn("w-6 h-6", config.text)} />
                        </div>
                    </div>
                </div>
            </CardContent>
        </Card>
    );
};

// Enhanced Quick Action Button
const QuickAction = ({
    icon: Icon,
    label,
    description,
    onClick,
    variant = "default",
    loading = false,
    isDark = false,
}: {
    icon: React.ElementType;
    label: string;
    description?: string;
    onClick?: () => void;
    variant?: "default" | "success" | "warning" | "danger";
    loading?: boolean;
    isDark?: boolean;
}) => {
    const variantConfig = {
        default: {
            light: "bg-blue-50 text-blue-700 hover:bg-blue-100 border-blue-200 hover:border-blue-300",
            dark: "bg-blue-500/10 text-blue-400 hover:bg-blue-500/20 border-blue-500/30 hover:border-blue-500/50",
            icon: "text-blue-500"
        },
        success: {
            light: "bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border-emerald-200 hover:border-emerald-300",
            dark: "bg-emerald-500/10 text-emerald-400 hover:bg-emerald-500/20 border-emerald-500/30 hover:border-emerald-500/50",
            icon: "text-emerald-500"
        },
        warning: {
            light: "bg-orange-50 text-orange-700 hover:bg-orange-100 border-orange-200 hover:border-orange-300",
            dark: "bg-orange-500/10 text-orange-400 hover:bg-orange-500/20 border-orange-500/30 hover:border-orange-500/50",
            icon: "text-orange-500"
        },
        danger: {
            light: "bg-red-50 text-red-700 hover:bg-red-100 border-red-200 hover:border-red-300",
            dark: "bg-red-500/10 text-red-400 hover:bg-red-500/20 border-red-500/30 hover:border-red-500/50",
            icon: "text-red-500"
        },
    };

    const config = variantConfig[variant];

    return (
        <button
            onClick={onClick}
            disabled={loading}
            className={cn(
                "flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all duration-200 border",
                "hover:shadow-md hover:-translate-y-0.5 active:translate-y-0",
                "disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:translate-y-0",
                isDark ? config.dark : config.light
            )}
        >
            {loading ? (
                <Loader2 className={cn("w-5 h-5 animate-spin", config.icon)} />
            ) : (
                <Icon className={cn("w-5 h-5", config.icon)} />
            )}
            <div className="text-left">
                <span className="block font-semibold">{label}</span>
                {description && (
                    <span className={cn(
                        "block text-xs mt-0.5",
                        isDark ? "text-gray-500" : "text-gray-500"
                    )}>
                        {description}
                    </span>
                )}
            </div>
        </button>
    );
};

// Progress Step Component for shipment tracking
const ProgressStep = ({ active, completed, label, isDark }: { active?: boolean; completed?: boolean; label: string; isDark?: boolean }) => (
    <div className="flex flex-col items-center">
        <div className={cn(
            "w-2.5 h-2.5 rounded-full border-2 transition-all",
            completed ? "bg-green-500 border-green-500" :
                active ? "bg-purple-500 border-purple-500 animate-pulse" :
                    isDark ? "border-gray-600" : "border-gray-300"
        )} />
        <span className={cn(
            "text-[9px] mt-0.5 whitespace-nowrap",
            completed ? "text-green-500" :
                active ? (isDark ? "text-purple-400" : "text-purple-600") :
                    isDark ? "text-gray-500" : "text-gray-400"
        )}>{label}</span>
    </div>
);

// Progress Line
const ProgressLine = ({ completed, isDark }: { completed?: boolean; isDark?: boolean }) => (
    <div className={cn(
        "flex-1 h-0.5 mx-0.5",
        completed ? "bg-green-500" : isDark ? "bg-gray-700" : "bg-gray-200"
    )} />
);

// Enhanced Shipment Row Component
function ShipmentRow({
    shipment,
    onView,
}: ShipmentRowProps) {
    const priorityConfig: Record<string, { color: string; label: string }> = {
        Critical: { color: "bg-red-500", label: "●" },
        Express: { color: "bg-orange-500", label: "●" },
        Standard: { color: "bg-blue-500", label: "●" },
        Economy: { color: "bg-gray-400", label: "●" },
    };

    const priority = priorityConfig[shipment.priority] || priorityConfig.Standard;

    return (
        <TableRow
            className="group hover:bg-gray-50 dark:hover:bg-gray-800/50 cursor-pointer transition-colors"
            onClick={() => onView(shipment.id)}
        >
            <TableCell>
                <div className="flex items-center gap-3">
                    <div className="relative">
                        <div className={cn(
                            "w-10 h-10 rounded-lg flex items-center justify-center",
                            getTypeColor(shipment.type).replace("bg-", "bg-") + "/10"
                        )}>
                            <Package className={cn(
                                "w-5 h-5",
                                getTypeColor(shipment.type).replace("bg-", "text-")
                            )} />
                        </div>
                        <div className={cn(
                            "absolute -top-0.5 -right-0.5 w-2.5 h-2.5 rounded-full border-2 border-white dark:border-gray-900",
                            priority.color
                        )} title={shipment.priority} />
                    </div>
                    <div>
                        <div className="font-semibold text-sm">{shipment.shipmentNumber}</div>
                        {shipment.trackingNumber && (
                            <div className="text-xs text-gray-500">
                                AWB: {shipment.trackingNumber}
                            </div>
                        )}
                    </div>
                </div>
            </TableCell>
            <TableCell>
                <Badge variant="outline" className={cn(
                    "font-medium px-2.5 py-0.5",
                    getStatusColor(shipment.status)
                )}>
                    {shipment.status.replace(/([A-Z])/g, " $1").trim()}
                </Badge>
            </TableCell>
            <TableCell>
                <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-gray-400" />
                    <span className="text-sm text-gray-700 dark:text-gray-300">
                        {shipment.destCity || "—"}
                        {shipment.destState && `, ${shipment.destState}`}
                    </span>
                </div>
            </TableCell>
            <TableCell>
                {shipment.carrier ? (
                    <Badge variant="secondary" className="font-normal">
                        {shipment.carrier.name}
                    </Badge>
                ) : (
                    <span className="text-gray-400 text-sm italic">Not assigned</span>
                )}
            </TableCell>
            <TableCell>
                {shipment.customer ? (
                    <span className="text-sm font-medium">{shipment.customer.name}</span>
                ) : shipment.vendor ? (
                    <span className="text-sm font-medium">{shipment.vendor.name}</span>
                ) : (
                    <span className="text-gray-400">—</span>
                )}
            </TableCell>
            <TableCell>
                {shipment.estimatedDelivery ? (
                    <div className="flex items-center gap-1.5">
                        <Calendar className="w-3.5 h-3.5 text-gray-400" />
                        <span className="text-sm">
                            {format(new Date(shipment.estimatedDelivery), "MMM dd")}
                        </span>
                    </div>
                ) : (
                    <span className="text-gray-400 text-sm">—</span>
                )}
            </TableCell>
            <TableCell className="text-right">
                <div className="flex items-center justify-end gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 w-8 p-0"
                        onClick={(e) => { e.stopPropagation(); onView(shipment.id); }}
                    >
                        <Eye className="w-4 h-4" />
                    </Button>
                    <ChevronRight className="w-4 h-4 text-gray-400" />
                </div>
            </TableCell>
        </TableRow>
    );
};

export default function LogisticsDashboard() {
    const { theme } = useTheme();
    const { user, loading: authLoading } = useAuth();
    const router = useRouter();
    const isDark = theme === "dark";

    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [shipments, setShipments] = useState<Shipment[]>([]);
    const [summary, setSummary] = useState<ShipmentSummary | null>(null);
    const [searchQuery, setSearchQuery] = useState("");
    const [statusFilter, setStatusFilter] = useState("all");
    const [typeFilter, setTypeFilter] = useState("all");
    const [pagination, setPagination] = useState({
        page: 1,
        limit: 10,
        total: 0,
        totalPages: 1
    });

    // Date range filter for dashboard metrics
    const [dateFrom, setDateFrom] = useState('');
    const [dateTo, setDateTo] = useState('');
    const [prevPeriodSummary, setPrevPeriodSummary] = useState<ShipmentSummary | null>(null);

    const fetchSummary = useCallback(async (startDate?: string, endDate?: string) => {
        try {
            const params: any = {};
            if (startDate) params.startDate = startDate;
            if (endDate) params.endDate = endDate;
            const response = await logisticsApi.getSummary(params);
            if (response.data.success) {
                setSummary(response.data.data);
            }
        } catch (error) {
            console.error("Failed to fetch summary:", error);
        }
    }, []);

    const fetchShipments = useCallback(async () => {
        try {
            const params: any = {
                page: pagination.page,
                limit: pagination.limit,
            };
            if (statusFilter !== "all") params.status = statusFilter;
            if (typeFilter !== "all") params.type = typeFilter;
            if (searchQuery) params.search = searchQuery;

            const response = await logisticsApi.getShipments(params);
            if (response.data.success) {
                setShipments(response.data.data);
                setPagination((prev) => ({
                    ...prev,
                    ...response.data.pagination,
                }));
            }
        } catch (error) {
            console.error("Failed to fetch shipments:", error);
            toast.error("Failed to load shipments");
        }
    }, [pagination.page, pagination.limit, statusFilter, typeFilter, searchQuery]);

    const refreshData = async () => {
        setRefreshing(true);
        await Promise.all([fetchSummary(), fetchShipments()]);
        setRefreshing(false);
        toast.success("Data refreshed");
    };

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            await Promise.all([fetchSummary(), fetchShipments()]);
            setLoading(false);
        };
        loadData();
    }, [fetchSummary, fetchShipments]);

    const handleViewShipment = (id: string) => {
        router.push(`/logistics/${id}`);
    };

    if (authLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent"></div>
            </div>
        );
    }

    return (
        <>
            {/* Main Header */}
            <header className={cn(
                "h-16 px-6 flex items-center justify-between border-b transition-colors z-20 sticky top-0",
                isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-white border-gray-200'
            )}>
                <div className="flex items-center gap-4">
                    <div className={cn("p-2 rounded-lg", isDark ? "bg-blue-500/10" : "bg-blue-50")}>
                        <Package className={cn("w-6 h-6", isDark ? "text-blue-400" : "text-blue-600")} />
                    </div>
                    <div>
                        <h1 className={cn("text-lg font-bold", isDark ? 'text-white' : 'text-gray-900')}>Logistics & Shipments</h1>
                        <p className={cn("text-xs", isDark ? 'text-gray-400' : 'text-gray-500')}>Manage shipments, fleet, and dispatch operations</p>
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <Button
                        variant="ghost"
                        size="icon"
                        onClick={refreshData}
                        disabled={refreshing}
                        className={cn("rounded-full", isDark ? 'hover:bg-[#2d3136] text-gray-400' : 'hover:bg-gray-100 text-gray-500')}
                    >
                        <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
                    </Button>

                    <div className={cn("h-6 w-px mx-1", isDark ? 'bg-[#2d3136]' : 'bg-gray-200')} />

                    <ThemeToggle />
                    <CompanySwitcher />

                    <div className={cn("h-6 w-px mx-1", isDark ? 'bg-[#2d3136]' : 'bg-gray-200')} />

                    <Link href="/logistics/new">
                        <Button size="sm" className="bg-blue-600 hover:bg-blue-700 shadow-sm shadow-blue-500/20">
                            <Plus className="w-4 h-4 mr-2" />New Shipment
                        </Button>
                    </Link>
                </div>
            </header>

            {/* Navigation Bar */}
            <div className={cn(
                "px-6 py-2 border-b flex items-center gap-1 overflow-x-auto no-scrollbar",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-gray-50/50 border-gray-200'
            )}>
                <Button variant="ghost" size="sm" className={cn("bg-accent text-accent-foreground font-medium")}>
                    <LayoutDashboard className="w-4 h-4 mr-2" />
                    Overview
                </Button>

                <div className={cn("h-4 w-px mx-2", isDark ? 'bg-[#2d3136]' : 'bg-gray-300')} />

                <Link href="/logistics/gate-pass">
                    <Button variant="ghost" size="sm" className={cn(isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-white hover:shadow-sm')}>
                        <Navigation className="w-4 h-4 mr-2" />Gate Pass
                    </Button>
                </Link>

                <Link href="/logistics/loading-advice">
                    <Button variant="ghost" size="sm" className={cn(isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-white hover:shadow-sm')}>
                        <ClipboardList className="w-4 h-4 mr-2" />Loading Advice
                    </Button>
                </Link>

                <Link href="/logistics/dispatch-order">
                    <Button variant="ghost" size="sm" className={cn(isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-white hover:shadow-sm')}>
                        <ShieldCheck className="w-4 h-4 mr-2" />Dispatch Order
                    </Button>
                </Link>

                <Link href="/logistics/quality-verification">
                    <Button variant="ghost" size="sm" className={cn(isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-white hover:shadow-sm')}>
                        <Beaker className="w-4 h-4 mr-2" />Quality Verification
                    </Button>
                </Link>

                <Link href="/logistics/drivers">
                    <Button variant="ghost" size="sm" className={cn(isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-white hover:shadow-sm')}>
                        <Truck className="w-4 h-4 mr-2" />Drivers
                    </Button>
                </Link>

                <Link href="/logistics/fleet">
                    <Button variant="ghost" size="sm" className={cn(isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-white hover:shadow-sm')}>
                        <Map className="w-4 h-4 mr-2" />Fleet Map
                    </Button>
                </Link>

                <div className={cn("h-4 w-px mx-2", isDark ? 'bg-[#2d3136]' : 'bg-gray-300')} />

                <Link href="/logistics/dispatch">
                    <Button variant="ghost" size="sm" className={cn(
                        "hover:bg-yellow-50 dark:hover:bg-yellow-900/10",
                        isDark ? 'text-yellow-500' : 'text-yellow-700'
                    )}>
                        <Zap className="w-4 h-4 mr-2" />Auto-Dispatch
                    </Button>
                </Link>

                <Link href="/logistics/analytics">
                    <Button variant="ghost" size="sm" className={cn(
                        "hover:bg-purple-50 dark:hover:bg-purple-900/10",
                        isDark ? 'text-purple-400' : 'text-purple-700'
                    )}>
                        <BarChart3 className="w-4 h-4 mr-2" />Analytics
                    </Button>
                </Link>

                <div className={cn("h-4 w-px mx-2", isDark ? 'bg-[#2d3136]' : 'bg-gray-300')} />

                <Link href="/logistics/carriers">
                    <Button variant="ghost" size="sm" className={cn(isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-white hover:shadow-sm')}>
                        <Building2 className="w-4 h-4 mr-2" />Carriers
                    </Button>
                </Link>

                <Link href="/logistics/tracking">
                    <Button variant="ghost" size="sm" className={cn(isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : 'text-gray-600 hover:bg-white hover:shadow-sm')}>
                        <Radio className="w-4 h-4 mr-2" />Live Tracking
                    </Button>
                </Link>
            </div>

            <main className="flex-1 overflow-y-auto p-6">
                <div className="max-w-7xl mx-auto space-y-6">
                    {/* Enhanced Date Range Filter */}
                    <Card className={cn(
                        "border-0 shadow-sm",
                        isDark ? "bg-[#1e2124]" : "bg-white"
                    )}>
                        <CardContent className="p-4">
                            <div className="flex flex-wrap items-center gap-3">
                                {/* Preset Buttons */}
                                <div className="flex items-center gap-1 p-1 rounded-lg bg-gray-100 dark:bg-gray-800">
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                            const today = new Date().toISOString().split('T')[0];
                                            setDateFrom(today);
                                            setDateTo(today);
                                            fetchSummary(today, today);
                                        }}
                                        className={cn(
                                            "h-8 px-3 text-xs font-medium rounded-md",
                                            isDark ? "hover:bg-gray-700 text-gray-300" : "hover:bg-white hover:shadow-sm text-gray-600"
                                        )}
                                    >
                                        Today
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                            const today = new Date();
                                            const weekAgo = new Date(today.getTime() - 7 * 24 * 60 * 60 * 1000);
                                            setDateFrom(weekAgo.toISOString().split('T')[0]);
                                            setDateTo(today.toISOString().split('T')[0]);
                                            fetchSummary(weekAgo.toISOString().split('T')[0], today.toISOString().split('T')[0]);
                                        }}
                                        className={cn(
                                            "h-8 px-3 text-xs font-medium rounded-md",
                                            isDark ? "hover:bg-gray-700 text-gray-300" : "hover:bg-white hover:shadow-sm text-gray-600"
                                        )}
                                    >
                                        7 Days
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                            const today = new Date();
                                            const monthAgo = new Date(today.getFullYear(), today.getMonth(), 1);
                                            setDateFrom(monthAgo.toISOString().split('T')[0]);
                                            setDateTo(today.toISOString().split('T')[0]);
                                            fetchSummary(monthAgo.toISOString().split('T')[0], today.toISOString().split('T')[0]);
                                        }}
                                        className={cn(
                                            "h-8 px-3 text-xs font-medium rounded-md",
                                            isDark ? "hover:bg-gray-700 text-gray-300" : "hover:bg-white hover:shadow-sm text-gray-600"
                                        )}
                                    >
                                        This Month
                                    </Button>
                                    <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => { setDateFrom(''); setDateTo(''); fetchSummary(); }}
                                        className={cn(
                                            "h-8 px-3 text-xs font-medium rounded-md",
                                            isDark ? "hover:bg-gray-700 text-gray-300" : "hover:bg-white hover:shadow-sm text-gray-600"
                                        )}
                                    >
                                        All Time
                                    </Button>
                                </div>

                                <div className={cn("h-6 w-px", isDark ? "bg-gray-700" : "bg-gray-200")} />

                                {/* Custom Date Range */}
                                <div className="flex items-center gap-2">
                                    <Calendar className={cn("w-4 h-4", isDark ? "text-gray-500" : "text-gray-400")} />
                                    <Input
                                        type="date"
                                        value={dateFrom}
                                        onChange={(e) => setDateFrom(e.target.value)}
                                        className={cn(
                                            "h-8 w-36 text-sm",
                                            isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"
                                        )}
                                    />
                                    <span className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-400")}>to</span>
                                    <Input
                                        type="date"
                                        value={dateTo}
                                        onChange={(e) => setDateTo(e.target.value)}
                                        className={cn(
                                            "h-8 w-36 text-sm",
                                            isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"
                                        )}
                                    />
                                    <Button
                                        size="sm"
                                        onClick={() => fetchSummary(dateFrom, dateTo)}
                                        disabled={refreshing || (!dateFrom && !dateTo)}
                                        className="h-8 bg-blue-600 hover:bg-blue-700"
                                    >
                                        {refreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <Filter className="w-4 h-4" />}
                                    </Button>
                                </div>

                                <div className="flex-1" />

                                {/* Analytics Link */}
                                <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => router.push('/logistics/analytics')}
                                    className={cn(
                                        "h-8",
                                        isDark ? "border-gray-700 hover:bg-gray-800" : ""
                                    )}
                                >
                                    <BarChart3 className="w-4 h-4 mr-2" />
                                    Analytics
                                </Button>
                            </div>
                        </CardContent>
                    </Card>

                    <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
                        <StatCard
                            title="Total Shipments"
                            value={summary?.totals.count || 0}
                            icon={Package}
                            color="blue"
                            loading={loading}
                            isDark={isDark}
                            subtitle="All time"
                        />
                        <StatCard
                            title="In Transit"
                            value={summary?.inTransit || 0}
                            icon={Truck}
                            color="purple"
                            loading={loading}
                            isDark={isDark}
                            onClick={() => setStatusFilter("InTransit")}
                            showRing
                            percentage={summary?.totals.count ? Math.round((summary.inTransit / summary.totals.count) * 100) : 0}
                        />
                        <StatCard
                            title="Pending Pickup"
                            value={summary?.pending || 0}
                            icon={Clock}
                            color="orange"
                            loading={loading}
                            isDark={isDark}
                            onClick={() => setStatusFilter("Pending")}
                            showRing
                            percentage={summary?.totals.count ? Math.round((summary.pending / summary.totals.count) * 100) : 0}
                        />
                        <StatCard
                            title="Delivered"
                            value={summary?.delivered || 0}
                            icon={CheckCircle2}
                            color="green"
                            loading={loading}
                            isDark={isDark}
                            onClick={() => setStatusFilter("Delivered")}
                            showRing
                            percentage={summary?.totals.count ? Math.round((summary.delivered / summary.totals.count) * 100) : 0}
                        />
                        <StatCard
                            title="Failed / RTO"
                            value={(summary?.failed || 0) + (summary?.rto || 0)}
                            icon={AlertCircle}
                            color="red"
                            loading={loading}
                            isDark={isDark}
                            onClick={() => setStatusFilter("Failed")}
                            showRing
                            percentage={summary?.totals.count ? Math.round(((summary.failed || 0) + (summary.rto || 0)) / summary.totals.count * 100) : 0}
                        />
                        <StatCard
                            title="On-Time Rate"
                            value={`${summary?.onTimeDeliveryRate || 0}%`}
                            icon={TrendingUp}
                            color="indigo"
                            loading={loading}
                            isDark={isDark}
                            showRing
                            percentage={summary?.onTimeDeliveryRate || 0}
                        />
                    </div>

                    {/* Enhanced Delivery Performance Card with Donut Chart */}
                    {summary && (
                        <Card className={cn(
                            "border-0 shadow-sm overflow-hidden",
                            isDark ? "bg-[#1e2124]" : "bg-white"
                        )}>
                            <CardContent className="p-6">
                                <div className="flex flex-col lg:flex-row lg:items-center gap-8">
                                    {/* Donut Chart Section */}
                                    <div className="flex items-center justify-center lg:justify-start">
                                        <div className="relative w-40 h-40">
                                            {/* Background circle */}
                                            <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                                                <circle
                                                    cx="50" cy="50" r="40"
                                                    fill="none" strokeWidth="12"
                                                    className={isDark ? "stroke-gray-700" : "stroke-gray-100"}
                                                />
                                                {/* Delivered segment */}
                                                {summary.delivered > 0 && (
                                                    <circle
                                                        cx="50" cy="50" r="40"
                                                        fill="none" strokeWidth="12"
                                                        strokeLinecap="round"
                                                        className="stroke-emerald-500"
                                                        style={{
                                                            strokeDasharray: 2 * Math.PI * 40,
                                                            strokeDashoffset: 2 * Math.PI * 40 - (summary.delivered / summary.totals.count) * 2 * Math.PI * 40,
                                                            transition: "stroke-dashoffset 1s ease"
                                                        }}
                                                    />
                                                )}
                                                {/* In Transit segment */}
                                                {summary.inTransit > 0 && (
                                                    <circle
                                                        cx="50" cy="50" r="40"
                                                        fill="none" strokeWidth="12"
                                                        strokeLinecap="round"
                                                        className="stroke-purple-500"
                                                        style={{
                                                            strokeDasharray: 2 * Math.PI * 40,
                                                            strokeDashoffset: 2 * Math.PI * 40 - (summary.inTransit / summary.totals.count) * 2 * Math.PI * 40,
                                                            transform: `rotate(${(summary.delivered / summary.totals.count) * 360}deg)`,
                                                            transformOrigin: "center",
                                                            transition: "stroke-dashoffset 1s ease"
                                                        }}
                                                    />
                                                )}
                                            </svg>
                                            {/* Center text */}
                                            <div className="absolute inset-0 flex flex-col items-center justify-center">
                                                <span className={cn(
                                                    "text-3xl font-bold",
                                                    isDark ? "text-white" : "text-gray-900"
                                                )}>
                                                    {summary.totals.count > 0 ? Math.round((summary.delivered / summary.totals.count) * 100) : 0}%
                                                </span>
                                                <span className={cn(
                                                    "text-xs font-medium",
                                                    isDark ? "text-gray-500" : "text-gray-400"
                                                )}>
                                                    Success
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Stats & Legend Section */}
                                    <div className="flex-1 space-y-4">
                                        <div className="flex items-center justify-between">
                                            <div>
                                                <h3 className={cn(
                                                    "text-sm font-medium uppercase tracking-wider",
                                                    isDark ? "text-gray-500" : "text-gray-400"
                                                )}>
                                                    Delivery Performance
                                                </h3>
                                                <p className={cn(
                                                    "text-2xl font-bold mt-1",
                                                    isDark ? "text-white" : "text-gray-900"
                                                )}>
                                                    {summary.delivered} / {summary.totals.count} delivered
                                                </p>
                                            </div>
                                            <Button
                                                size="sm"
                                                variant="outline"
                                                onClick={() => router.push('/logistics/analytics')}
                                                className={cn(
                                                    "h-8",
                                                    isDark ? "border-gray-700 hover:bg-gray-800" : ""
                                                )}
                                            >
                                                View Details
                                            </Button>
                                        </div>

                                        {/* Progress Bar */}
                                        <div className="flex h-2 rounded-full overflow-hidden bg-gray-100 dark:bg-gray-800 gap-0.5">
                                            {summary.delivered > 0 && (
                                                <div
                                                    className="bg-emerald-500 transition-all duration-700 rounded-l-full"
                                                    style={{ width: `${(summary.delivered / summary.totals.count) * 100}%` }}
                                                />
                                            )}
                                            {summary.inTransit > 0 && (
                                                <div
                                                    className="bg-purple-500 transition-all duration-700"
                                                    style={{ width: `${(summary.inTransit / summary.totals.count) * 100}%` }}
                                                />
                                            )}
                                            {summary.pending > 0 && (
                                                <div
                                                    className="bg-orange-500 transition-all duration-700"
                                                    style={{ width: `${(summary.pending / summary.totals.count) * 100}%` }}
                                                />
                                            )}
                                            {((summary.failed || 0) + (summary.rto || 0)) > 0 && (
                                                <div
                                                    className="bg-red-500 transition-all duration-700 rounded-r-full"
                                                    style={{ width: `${(((summary.failed || 0) + (summary.rto || 0)) / summary.totals.count) * 100}%` }}
                                                />
                                            )}
                                        </div>

                                        {/* Legend with Stats */}
                                        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-2">
                                            <div
                                                className={cn(
                                                    "p-3 rounded-lg cursor-pointer transition-colors",
                                                    isDark ? "bg-emerald-500/10 hover:bg-emerald-500/20" : "bg-emerald-50 hover:bg-emerald-100"
                                                )}
                                                onClick={() => setStatusFilter("Delivered")}
                                            >
                                                <div className="flex items-center gap-2 mb-1">
                                                    <div className="w-2 h-2 rounded-full bg-emerald-500" />
                                                    <span className={cn("text-xs font-medium", isDark ? "text-gray-400" : "text-gray-500")}>
                                                        Delivered
                                                    </span>
                                                </div>
                                                <p className={cn("text-lg font-bold", isDark ? "text-emerald-400" : "text-emerald-600")}>
                                                    {summary.delivered}
                                                </p>
                                            </div>
                                            <div
                                                className={cn(
                                                    "p-3 rounded-lg cursor-pointer transition-colors",
                                                    isDark ? "bg-purple-500/10 hover:bg-purple-500/20" : "bg-purple-50 hover:bg-purple-100"
                                                )}
                                                onClick={() => setStatusFilter("InTransit")}
                                            >
                                                <div className="flex items-center gap-2 mb-1">
                                                    <div className="w-2 h-2 rounded-full bg-purple-500" />
                                                    <span className={cn("text-xs font-medium", isDark ? "text-gray-400" : "text-gray-500")}>
                                                        In Transit
                                                    </span>
                                                </div>
                                                <p className={cn("text-lg font-bold", isDark ? "text-purple-400" : "text-purple-600")}>
                                                    {summary.inTransit}
                                                </p>
                                            </div>
                                            <div
                                                className={cn(
                                                    "p-3 rounded-lg cursor-pointer transition-colors",
                                                    isDark ? "bg-orange-500/10 hover:bg-orange-500/20" : "bg-orange-50 hover:bg-orange-100"
                                                )}
                                                onClick={() => setStatusFilter("Pending")}
                                            >
                                                <div className="flex items-center gap-2 mb-1">
                                                    <div className="w-2 h-2 rounded-full bg-orange-500" />
                                                    <span className={cn("text-xs font-medium", isDark ? "text-gray-400" : "text-gray-500")}>
                                                        Pending
                                                    </span>
                                                </div>
                                                <p className={cn("text-lg font-bold", isDark ? "text-orange-400" : "text-orange-600")}>
                                                    {summary.pending}
                                                </p>
                                            </div>
                                            <div
                                                className={cn(
                                                    "p-3 rounded-lg cursor-pointer transition-colors",
                                                    isDark ? "bg-red-500/10 hover:bg-red-500/20" : "bg-red-50 hover:bg-red-100"
                                                )}
                                                onClick={() => setStatusFilter("Failed")}
                                            >
                                                <div className="flex items-center gap-2 mb-1">
                                                    <div className="w-2 h-2 rounded-full bg-red-500" />
                                                    <span className={cn("text-xs font-medium", isDark ? "text-gray-400" : "text-gray-500")}>
                                                        Failed/RTO
                                                    </span>
                                                </div>
                                                <p className={cn("text-lg font-bold", isDark ? "text-red-400" : "text-red-600")}>
                                                    {(summary.failed || 0) + (summary.rto || 0)}
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    )}

                    {/* Live Tracking Map */}
                    <LiveTrackingMap />

                    {/* Quick Actions */}
                    <Card className={cn(
                        "border-0 shadow-sm",
                        isDark ? "bg-[#1e2124]" : "bg-white"
                    )}>
                        <CardHeader className="pb-2">
                            <div className="flex items-center justify-between">
                                <CardTitle className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
                                    Quick Actions
                                </CardTitle>
                                <Badge variant="outline" className={cn(
                                    "font-normal",
                                    isDark ? "border-gray-700 text-gray-400" : ""
                                )}>
                                    4 actions available
                                </Badge>
                            </div>
                        </CardHeader>
                        <CardContent className="pt-2">
                            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
                                <QuickAction
                                    icon={Plus}
                                    label="Create Shipment"
                                    description="New outbound/inbound"
                                    onClick={() => router.push("/logistics/new")}
                                    isDark={isDark}
                                />
                                <QuickAction
                                    icon={Send}
                                    label="Schedule Pickup"
                                    description="Request carrier pickup"
                                    onClick={() => router.push("/logistics/manifests")}
                                    variant="success"
                                    isDark={isDark}
                                />
                                <QuickAction
                                    icon={RotateCcw}
                                    label="Process Returns"
                                    description="Handle RTO/returns"
                                    onClick={() => router.push("/logistics/returns")}
                                    variant="warning"
                                    isDark={isDark}
                                />
                                <QuickAction
                                    icon={Box}
                                    label="Generate Manifest"
                                    description="Create pickup list"
                                    onClick={() => router.push("/logistics/manifests")}
                                    isDark={isDark}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    {/* Enhanced Shipments Table */}
                    <Card className={cn(
                        "border-0 shadow-sm",
                        isDark ? "bg-[#1e2124]" : "bg-white"
                    )}>
                        <CardHeader className="pb-4">
                            <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                                <div className="flex items-center gap-3">
                                    <CardTitle className={cn(
                                        "text-lg font-semibold",
                                        isDark ? "text-white" : "text-gray-900"
                                    )}>
                                        All Shipments
                                    </CardTitle>
                                    <Badge className={cn(
                                        "px-2.5 py-0.5 font-normal",
                                        isDark ? "bg-gray-800 text-gray-300" : "bg-gray-100 text-gray-600"
                                    )}>
                                        {pagination.total} total
                                    </Badge>
                                </div>
                                <div className="flex items-center gap-2">
                                    <div className="relative">
                                        <Search className={cn(
                                            "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4",
                                            isDark ? "text-gray-500" : "text-gray-400"
                                        )} />
                                        <Input
                                            placeholder="Search shipments..."
                                            className={cn(
                                                "pl-9 w-64 h-9",
                                                isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"
                                            )}
                                            value={searchQuery}
                                            onChange={(e) => setSearchQuery(e.target.value)}
                                        />
                                    </div>
                                    <Select value={statusFilter} onValueChange={setStatusFilter}>
                                        <SelectTrigger className={cn(
                                            "w-36 h-9",
                                            isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"
                                        )}>
                                            <SelectValue placeholder="Status" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Status</SelectItem>
                                            <SelectItem value="Draft">Draft</SelectItem>
                                            <SelectItem value="Pending">Pending</SelectItem>
                                            <SelectItem value="PickedUp">Picked Up</SelectItem>
                                            <SelectItem value="InTransit">In Transit</SelectItem>
                                            <SelectItem value="OutForDelivery">Out for Delivery</SelectItem>
                                            <SelectItem value="Delivered">Delivered</SelectItem>
                                            <SelectItem value="Failed">Failed</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Select value={typeFilter} onValueChange={setTypeFilter}>
                                        <SelectTrigger className={cn(
                                            "w-32 h-9",
                                            isDark ? "bg-gray-800 border-gray-700" : "bg-gray-50 border-gray-200"
                                        )}>
                                            <SelectValue placeholder="Type" />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value="all">All Types</SelectItem>
                                            <SelectItem value="Outbound">Outbound</SelectItem>
                                            <SelectItem value="Inbound">Inbound</SelectItem>
                                            <SelectItem value="Return">Return</SelectItem>
                                        </SelectContent>
                                    </Select>
                                    <Button
                                        size="sm"
                                        variant="outline"
                                        onClick={refreshData}
                                        disabled={refreshing}
                                        className={cn("h-9", isDark && "border-gray-700")}
                                    >
                                        <RefreshCw className={cn("w-4 h-4", refreshing && "animate-spin")} />
                                    </Button>
                                </div>
                            </div>
                        </CardHeader>
                        <CardContent>
                            {loading ? (
                                <div className="space-y-3">
                                    {[...Array(5)].map((_, i) => (
                                        <Skeleton key={i} className="h-16 w-full" />
                                    ))}
                                </div>
                            ) : shipments.length === 0 ? (
                                <div className="text-center py-12">
                                    <Package className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
                                    <h3 className="text-lg font-medium mb-2">No shipments found</h3>
                                    <p className="text-muted-foreground mb-4">
                                        Create your first shipment to get started
                                    </p>
                                    <Link href="/logistics/new">
                                        <Button>
                                            <Plus className="w-4 h-4 mr-2" />
                                            Create Shipment
                                        </Button>
                                    </Link>
                                </div>
                            ) : (
                                <Table>
                                    <TableHeader>
                                        <TableRow>
                                            <TableHead>Shipment</TableHead>
                                            <TableHead>Status</TableHead>
                                            <TableHead>Destination</TableHead>
                                            <TableHead>Carrier</TableHead>
                                            <TableHead>Customer/Vendor</TableHead>
                                            <TableHead>ETA</TableHead>
                                            <TableHead className="text-right">Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {shipments.map((shipment) => (
                                            <ShipmentRow
                                                key={shipment.id}
                                                shipment={shipment}
                                                onView={handleViewShipment}
                                            />
                                        ))}
                                    </TableBody>
                                </Table>
                            )}

                            {/* Pagination */}
                            {pagination.totalPages > 1 && (
                                <div className="flex items-center justify-between mt-4 pt-4 border-t">
                                    <p className="text-sm text-muted-foreground">
                                        Showing {(pagination.page - 1) * pagination.limit + 1} to{" "}
                                        {Math.min(pagination.page * pagination.limit, pagination.total)}{" "}
                                        of {pagination.total} shipments
                                    </p>
                                    <div className="flex gap-2">
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={pagination.page === 1}
                                            onClick={() =>
                                                setPagination((p) => ({ ...p, page: p.page - 1 }))
                                            }
                                        >
                                            Previous
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            disabled={pagination.page === pagination.totalPages}
                                            onClick={() =>
                                                setPagination((p) => ({ ...p, page: p.page + 1 }))
                                            }
                                        >
                                            Next
                                        </Button>
                                    </div>
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Recent Activity */}
                    {summary?.recentShipments && summary.recentShipments.length > 0 && (
                        <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                            <CardHeader>
                                <CardTitle className={cn("text-base", isDark && "text-white")}>Recent Activity</CardTitle>
                            </CardHeader>
                            <CardContent>
                                <div className="space-y-3">
                                    {summary.recentShipments.map((shipment) => (
                                        <div
                                            key={shipment.id}
                                            className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors cursor-pointer"
                                            onClick={() => handleViewShipment(shipment.id)}
                                        >
                                            <div className="flex items-center gap-3">
                                                <div
                                                    className={`w-2 h-2 rounded-full ${getTypeColor(
                                                        shipment.type
                                                    )}`}
                                                />
                                                <div>
                                                    <p className="font-medium text-sm">
                                                        {shipment.shipmentNumber}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {shipment.customer?.name || shipment.vendor?.name || "—"}{" "}
                                                        → {shipment.destCity}
                                                    </p>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                <Badge
                                                    variant="outline"
                                                    className={getStatusColor(shipment.status)}
                                                >
                                                    {shipment.status}
                                                </Badge>
                                                <ChevronRight className="w-4 h-4 text-muted-foreground" />
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </CardContent>
                        </Card>
                    )}
                </div>
            </main>
        </>
    );
}

