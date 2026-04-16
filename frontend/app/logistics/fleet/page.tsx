"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
    Users,
    Truck,
    RefreshCw,
    MapPin,
    Phone,
    CheckCircle2,
    XCircle,
    Clock,
    Navigation,
    Filter,
    List,
    Map as MapIcon,
    ChevronRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { logisticsApi } from "@/lib/api-client";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { CompanySwitcher } from "@/components/company-switcher";
import { useTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";
import dynamic from "next/dynamic";

// Dynamically import the map component to avoid SSR issues
const FleetMap = dynamic(() => import("@/components/logistics/FleetMap"), {
    ssr: false,
    loading: () => (
        <div className="h-[600px] bg-muted/30 rounded-lg flex items-center justify-center">
            <RefreshCw className="w-6 h-6 animate-spin text-muted-foreground" />
        </div>
    ),
});

interface Driver {
    id: string;
    name: string;
    phone: string;
    status: string;
    vehicleType: string;
    vehicleNumber?: string;
    currentLat?: number;
    currentLng?: number;
    lastLocationAt?: string;
    totalDeliveries: number;
    rating?: number;
    _count?: { shipments: number };
}

interface DriverStats {
    total: number;
    active: number;
    available: number;
    onDelivery: number;
    offline: number;
}

// Status styling
const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
        Available: "bg-green-500",
        OnDelivery: "bg-blue-500",
        Returning: "bg-purple-500",
        OnBreak: "bg-yellow-500",
        Offline: "bg-gray-400",
    };
    return colors[status] || "bg-gray-400";
};

const getStatusBadgeColor = (status: string) => {
    const colors: Record<string, string> = {
        Available: "bg-green-100 text-green-800 border-green-300",
        OnDelivery: "bg-blue-100 text-blue-800 border-blue-300",
        Returning: "bg-purple-100 text-purple-800 border-purple-300",
        OnBreak: "bg-yellow-100 text-yellow-800 border-yellow-300",
        Offline: "bg-gray-100 text-gray-800 border-gray-300",
    };
    return colors[status] || "bg-gray-100 text-gray-800 border-gray-300";
};

export default function FleetTrackingPage() {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const [loading, setLoading] = useState(true);
    const [drivers, setDrivers] = useState<Driver[]>([]);
    const [stats, setStats] = useState<DriverStats | null>(null);
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [vehicleFilter, setVehicleFilter] = useState<string>("all");
    const [viewMode, setViewMode] = useState<"map" | "list">("map");
    const [selectedDriver, setSelectedDriver] = useState<Driver | null>(null);
    const [autoRefresh, setAutoRefresh] = useState(true);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const params: any = { isActive: true };
            if (statusFilter !== "all") params.status = statusFilter;
            if (vehicleFilter !== "all") params.vehicleType = vehicleFilter;

            const [driversRes, statsRes] = await Promise.all([
                logisticsApi.getDrivers(params),
                logisticsApi.getDriverStats(),
            ]);

            if (driversRes.data.success) {
                setDrivers(driversRes.data.data);
            }
            if (statsRes.data.success) {
                setStats(statsRes.data.data);
            }
        } catch (error) {
            console.error("Failed to fetch fleet data:", error);
            toast.error("Failed to load fleet data");
        } finally {
            setLoading(false);
        }
    }, [statusFilter, vehicleFilter]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    // Auto-refresh every 30 seconds
    useEffect(() => {
        if (!autoRefresh) return;
        const interval = setInterval(fetchData, 30000);
        return () => clearInterval(interval);
    }, [autoRefresh, fetchData]);

    // Drivers with location
    const driversWithLocation = drivers.filter((d) => d.currentLat && d.currentLng);

    // Stats Card with Ring Indicator
    const StatCard = ({ title, value, icon: Icon, color, onClick, active, percentage }: any) => {
        const colorConfig: Record<string, { bg: string; text: string; ring: string }> = {
            blue: { bg: isDark ? "bg-blue-500/10" : "bg-blue-50", text: isDark ? "text-blue-400" : "text-blue-600", ring: "stroke-blue-500" },
            green: { bg: isDark ? "bg-emerald-500/10" : "bg-emerald-50", text: isDark ? "text-emerald-400" : "text-emerald-600", ring: "stroke-emerald-500" },
            purple: { bg: isDark ? "bg-purple-500/10" : "bg-purple-50", text: isDark ? "text-purple-400" : "text-purple-600", ring: "stroke-purple-500" },
            yellow: { bg: isDark ? "bg-yellow-500/10" : "bg-yellow-50", text: isDark ? "text-yellow-400" : "text-yellow-600", ring: "stroke-yellow-500" },
            gray: { bg: isDark ? "bg-gray-500/10" : "bg-gray-50", text: isDark ? "text-gray-400" : "text-gray-600", ring: "stroke-gray-500" },
        };
        const config = colorConfig[color] || colorConfig.blue;
        const circumference = 2 * Math.PI * 18;
        const strokeDashoffset = percentage !== undefined ? circumference - (percentage / 100) * circumference : circumference;

        return (
            <Card
                className={cn(
                    "cursor-pointer transition-all duration-300 border-0 shadow-sm group",
                    "hover:shadow-lg hover:-translate-y-0.5",
                    isDark ? "bg-[#1e2124] hover:bg-[#232629]" : "bg-white hover:bg-gray-50",
                    active && "ring-2 ring-blue-500"
                )}
                onClick={onClick}
            >
                <CardContent className="p-4">
                    <div className="flex items-center justify-between">
                        <div className="space-y-0.5">
                            <p className={cn(
                                "text-xs font-medium uppercase tracking-wide",
                                isDark ? "text-gray-500" : "text-gray-400"
                            )}>
                                {title}
                            </p>
                            <p className={cn(
                                "text-2xl font-bold tracking-tight",
                                isDark ? "text-white" : "text-gray-900"
                            )}>
                                {value}
                            </p>
                        </div>
                        <div className="relative">
                            {percentage !== undefined && (
                                <svg className="w-12 h-12 -rotate-90 absolute -top-0 -right-0">
                                    <circle cx="24" cy="24" r="18" fill="none" strokeWidth="3" className={isDark ? "stroke-gray-700" : "stroke-gray-100"} />
                                    <circle cx="24" cy="24" r="18" fill="none" strokeWidth="3" strokeLinecap="round" className={config.ring}
                                        style={{
                                            strokeDasharray: circumference,
                                            strokeDashoffset,
                                            transition: "stroke-dashoffset 0.5s ease"
                                        }} />
                                </svg>
                            )}
                            <div className={cn(
                                "w-11 h-11 rounded-xl flex items-center justify-center transition-transform group-hover:scale-110",
                                config.bg
                            )}>
                                <Icon className={cn("w-5 h-5", config.text)} />
                            </div>
                        </div>
                    </div>
                </CardContent>
            </Card>
        );
    };

    return (
        <div className={cn("min-h-screen", isDark ? "bg-[#1a1d21]" : "bg-gray-50")}>
            {/* Header */}
            <div className={cn(
                "border-b px-6 py-4",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white"
            )}>
                <div className="flex items-center justify-between max-w-7xl mx-auto">
                    <div className="flex items-center gap-4">
                        <Link href="/logistics">
                            <Button variant="ghost" size="sm">← Back</Button>
                        </Link>
                        <div>
                            <h1 className={cn("text-2xl font-bold", isDark && "text-white")}>
                                Fleet Tracking
                            </h1>
                            <p className="text-muted-foreground">
                                Real-time driver locations • {driversWithLocation.length} drivers on map
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button
                            variant={autoRefresh ? "default" : "outline"}
                            size="sm"
                            onClick={() => setAutoRefresh(!autoRefresh)}
                            className={autoRefresh ? "bg-green-600 hover:bg-green-700" : ""}
                        >
                            <RefreshCw className={cn("w-4 h-4 mr-2", autoRefresh && "animate-spin")} />
                            {autoRefresh ? "Live" : "Paused"}
                        </Button>
                        <CompanySwitcher />
                        <ThemeToggle />
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto p-6 space-y-6">
                {/* Stats Row */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <StatCard
                        title="Total Fleet"
                        value={stats?.total || 0}
                        icon={Users}
                        color="blue"
                        onClick={() => setStatusFilter("all")}
                        active={statusFilter === "all"}
                    />
                    <StatCard
                        title="Available"
                        value={stats?.available || 0}
                        icon={CheckCircle2}
                        color="green"
                        onClick={() => setStatusFilter("Available")}
                        active={statusFilter === "Available"}
                        percentage={stats?.total ? Math.round((stats.available / stats.total) * 100) : 0}
                    />
                    <StatCard
                        title="On Delivery"
                        value={stats?.onDelivery || 0}
                        icon={Truck}
                        color="purple"
                        onClick={() => setStatusFilter("OnDelivery")}
                        active={statusFilter === "OnDelivery"}
                        percentage={stats?.total ? Math.round((stats.onDelivery / stats.total) * 100) : 0}
                    />
                    <StatCard
                        title="On Break"
                        value={0}
                        icon={Clock}
                        color="yellow"
                        onClick={() => setStatusFilter("OnBreak")}
                        active={statusFilter === "OnBreak"}
                    />
                    <StatCard
                        title="Offline"
                        value={stats?.offline || 0}
                        icon={XCircle}
                        color="gray"
                        onClick={() => setStatusFilter("Offline")}
                        active={statusFilter === "Offline"}
                        percentage={stats?.total ? Math.round((stats.offline / stats.total) * 100) : 0}
                    />
                </div>

                {/* Controls */}
                <div className="flex items-center gap-4">
                    <Select value={vehicleFilter} onValueChange={setVehicleFilter}>
                        <SelectTrigger className="w-[150px]">
                            <SelectValue placeholder="Vehicle" />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectItem value="all">All Vehicles</SelectItem>
                            <SelectItem value="Bike">Bike</SelectItem>
                            <SelectItem value="Scooter">Scooter</SelectItem>
                            <SelectItem value="Van">Van</SelectItem>
                            <SelectItem value="Truck">Truck</SelectItem>
                        </SelectContent>
                    </Select>

                    <div className="flex-1" />

                    <div className="flex items-center border rounded-lg overflow-hidden">
                        <Button
                            variant={viewMode === "map" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setViewMode("map")}
                            className="rounded-none"
                        >
                            <MapIcon className="w-4 h-4 mr-1" /> Map
                        </Button>
                        <Button
                            variant={viewMode === "list" ? "default" : "ghost"}
                            size="sm"
                            onClick={() => setViewMode("list")}
                            className="rounded-none"
                        >
                            <List className="w-4 h-4 mr-1" /> List
                        </Button>
                    </div>

                    <Button variant="outline" onClick={fetchData} disabled={loading}>
                        <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                    </Button>
                </div>

                {/* Main Content */}
                <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
                    {/* Driver List Sidebar */}
                    <div className={cn(
                        "lg:col-span-1 rounded-lg border overflow-hidden",
                        isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white"
                    )}>
                        <div className="p-3 border-b font-medium">
                            Drivers ({drivers.length})
                        </div>
                        <div className="max-h-[550px] overflow-y-auto">
                            {loading ? (
                                <div className="p-4 space-y-3">
                                    {[1, 2, 3, 4].map((i) => (
                                        <Skeleton key={i} className="h-16" />
                                    ))}
                                </div>
                            ) : drivers.length === 0 ? (
                                <div className="p-8 text-center text-muted-foreground">
                                    <Users className="w-8 h-8 mx-auto mb-2 opacity-50" />
                                    <p>No drivers found</p>
                                </div>
                            ) : (
                                drivers.map((driver) => (
                                    <div
                                        key={driver.id}
                                        onClick={() => setSelectedDriver(driver)}
                                        className={cn(
                                            "p-3 border-b cursor-pointer transition-colors",
                                            isDark ? "hover:bg-[#2d3136] border-[#2d3136]" : "hover:bg-gray-50",
                                            selectedDriver?.id === driver.id && (isDark ? "bg-[#2d3136]" : "bg-blue-50")
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="relative">
                                                <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center text-sm font-medium text-purple-700">
                                                    {driver.name.charAt(0)}
                                                </div>
                                                <div className={cn(
                                                    "absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white",
                                                    getStatusColor(driver.status)
                                                )} />
                                            </div>
                                            <div className="flex-1 min-w-0">
                                                <p className="font-medium truncate">{driver.name}</p>
                                                <p className="text-xs text-muted-foreground truncate">
                                                    {driver.vehicleType} {driver.vehicleNumber && `• ${driver.vehicleNumber}`}
                                                </p>
                                            </div>
                                            {driver.currentLat && (
                                                <MapPin className="w-4 h-4 text-green-500 flex-shrink-0" />
                                            )}
                                        </div>
                                    </div>
                                ))
                            )}
                        </div>
                    </div>

                    {/* Map / List View */}
                    <div className="lg:col-span-3">
                        {viewMode === "map" ? (
                            <Card className={cn("overflow-hidden", isDark && "bg-[#232629] border-[#2d3136]")}>
                                <CardContent className="p-0">
                                    <FleetMap
                                        drivers={driversWithLocation}
                                        selectedDriver={selectedDriver}
                                        onSelectDriver={(driver: any) => setSelectedDriver(driver)}
                                        isDark={isDark}
                                    />
                                </CardContent>
                            </Card>
                        ) : (
                            <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                                <CardContent className="p-0">
                                    <table className="w-full">
                                        <thead>
                                            <tr className={cn("border-b", isDark && "border-[#2d3136]")}>
                                                <th className="text-left p-3 font-medium">Driver</th>
                                                <th className="text-left p-3 font-medium">Status</th>
                                                <th className="text-left p-3 font-medium">Vehicle</th>
                                                <th className="text-left p-3 font-medium">Location</th>
                                                <th className="text-left p-3 font-medium">Deliveries</th>
                                                <th className="p-3"></th>
                                            </tr>
                                        </thead>
                                        <tbody>
                                            {drivers.map((driver) => (
                                                <tr key={driver.id} className={cn("border-b", isDark && "border-[#2d3136]")}>
                                                    <td className="p-3">
                                                        <div className="flex items-center gap-2">
                                                            <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-sm font-medium text-purple-700">
                                                                {driver.name.charAt(0)}
                                                            </div>
                                                            <div>
                                                                <p className="font-medium">{driver.name}</p>
                                                                <p className="text-xs text-muted-foreground">{driver.phone}</p>
                                                            </div>
                                                        </div>
                                                    </td>
                                                    <td className="p-3">
                                                        <Badge className={getStatusBadgeColor(driver.status)}>
                                                            {driver.status}
                                                        </Badge>
                                                    </td>
                                                    <td className="p-3 text-sm">{driver.vehicleType}</td>
                                                    <td className="p-3">
                                                        {driver.currentLat ? (
                                                            <span className="text-green-600 text-sm flex items-center gap-1">
                                                                <MapPin className="w-3 h-3" />
                                                                {driver.lastLocationAt && formatDistanceToNow(new Date(driver.lastLocationAt), { addSuffix: true })}
                                                            </span>
                                                        ) : (
                                                            <span className="text-muted-foreground text-sm">—</span>
                                                        )}
                                                    </td>
                                                    <td className="p-3 text-sm">{driver.totalDeliveries}</td>
                                                    <td className="p-3">
                                                        <Link href={`/logistics/drivers`}>
                                                            <Button variant="ghost" size="sm">
                                                                <ChevronRight className="w-4 h-4" />
                                                            </Button>
                                                        </Link>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </CardContent>
                            </Card>
                        )}

                        {/* Selected Driver Info */}
                        {selectedDriver && viewMode === "map" && (
                            <Card className={cn("mt-4", isDark && "bg-[#232629] border-[#2d3136]")}>
                                <CardContent className="p-4">
                                    <div className="flex items-center justify-between">
                                        <div className="flex items-center gap-4">
                                            <div className="w-14 h-14 rounded-full bg-purple-100 flex items-center justify-center text-lg font-semibold text-purple-700">
                                                {selectedDriver.name.charAt(0)}
                                            </div>
                                            <div>
                                                <p className={cn("font-semibold text-lg", isDark && "text-white")}>{selectedDriver.name}</p>
                                                <div className="flex items-center gap-3 text-sm text-muted-foreground">
                                                    <span className="flex items-center gap-1">
                                                        <Phone className="w-3 h-3" />{selectedDriver.phone}
                                                    </span>
                                                    <span className="flex items-center gap-1">
                                                        <Truck className="w-3 h-3" />{selectedDriver.vehicleType}
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            <Badge className={getStatusBadgeColor(selectedDriver.status)}>
                                                {selectedDriver.status}
                                            </Badge>
                                            {selectedDriver.lastLocationAt && (
                                                <span className="text-xs text-muted-foreground">
                                                    Updated {formatDistanceToNow(new Date(selectedDriver.lastLocationAt), { addSuffix: true })}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </div>
        </div >
    );
}
