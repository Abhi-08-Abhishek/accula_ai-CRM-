"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
    Users,
    Truck,
    Plus,
    Search,
    Filter,
    RefreshCw,
    MapPin,
    Phone,
    CheckCircle2,
    XCircle,
    Clock,
    Edit,
    Trash2,
    MoreHorizontal,
    Star,
    Navigation,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
    DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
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
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "sonner";
import { logisticsApi } from "@/lib/api-client";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { CompanySwitcher } from "@/components/company-switcher";
import { useTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";

// Types
interface Driver {
    id: string;
    name: string;
    phone: string;
    email?: string;
    status: string;
    isActive: boolean;
    vehicleType: string;
    vehicleNumber?: string;
    currentLat?: number;
    currentLng?: number;
    lastLocationAt?: string;
    totalDeliveries: number;
    rating?: number;
    onTimeRate?: number;
    profileImageUrl?: string;
    shiftStart?: string;
    shiftEnd?: string;
    createdAt: string;
    _count?: { shipments: number };
}

interface DriverStats {
    total: number;
    active: number;
    available: number;
    onDelivery: number;
    offline: number;
    byVehicleType: Record<string, number>;
}

// Status color mapping
const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
        Available: "bg-green-100 text-green-800 border-green-300",
        OnDelivery: "bg-blue-100 text-blue-800 border-blue-300",
        Returning: "bg-purple-100 text-purple-800 border-purple-300",
        OnBreak: "bg-yellow-100 text-yellow-800 border-yellow-300",
        Offline: "bg-gray-100 text-gray-800 border-gray-300",
    };
    return colors[status] || "bg-gray-100 text-gray-800 border-gray-300";
};

const getStatusIcon = (status: string) => {
    switch (status) {
        case "Available": return <CheckCircle2 className="w-3 h-3" />;
        case "OnDelivery": return <Truck className="w-3 h-3" />;
        case "Returning": return <Navigation className="w-3 h-3" />;
        case "OnBreak": return <Clock className="w-3 h-3" />;
        default: return <XCircle className="w-3 h-3" />;
    }
};

const vehicleTypes = ["Bike", "Scooter", "ThreeWheeler", "Van", "Truck", "Tempo"];

export default function DriversPage() {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const [loading, setLoading] = useState(true);
    const [drivers, setDrivers] = useState<Driver[]>([]);
    const [stats, setStats] = useState<DriverStats | null>(null);
    const [search, setSearch] = useState("");
    const [statusFilter, setStatusFilter] = useState<string>("all");
    const [vehicleFilter, setVehicleFilter] = useState<string>("all");

    // Dialog state
    const [createDialogOpen, setCreateDialogOpen] = useState(false);
    const [editDriver, setEditDriver] = useState<Driver | null>(null);
    const [saving, setSaving] = useState(false);

    // Form state
    const [formData, setFormData] = useState({
        name: "",
        phone: "",
        email: "",
        vehicleType: "Bike",
        vehicleNumber: "",
        shiftStart: "09:00",
        shiftEnd: "18:00",
    });

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const params: any = {};
            if (statusFilter !== "all") params.status = statusFilter;
            if (vehicleFilter !== "all") params.vehicleType = vehicleFilter;
            if (search) params.search = search;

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
            console.error("Failed to fetch drivers:", error);
            toast.error("Failed to load drivers");
        } finally {
            setLoading(false);
        }
    }, [statusFilter, vehicleFilter, search]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleCreate = async () => {
        if (!formData.name || !formData.phone) {
            toast.error("Name and phone are required");
            return;
        }
        try {
            setSaving(true);
            const res = await logisticsApi.createDriver(formData);
            if (res.data.success) {
                toast.success("Driver created successfully");
                setCreateDialogOpen(false);
                setFormData({
                    name: "",
                    phone: "",
                    email: "",
                    vehicleType: "Bike",
                    vehicleNumber: "",
                    shiftStart: "09:00",
                    shiftEnd: "18:00",
                });
                fetchData();
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to create driver");
        } finally {
            setSaving(false);
        }
    };

    const handleUpdateStatus = async (driverId: string, status: string) => {
        try {
            const res = await logisticsApi.updateDriverStatus(driverId, status);
            if (res.data.success) {
                toast.success(`Status updated to ${status}`);
                fetchData();
            }
        } catch (error) {
            toast.error("Failed to update status");
        }
    };

    const handleDelete = async (driverId: string) => {
        if (!confirm("Are you sure you want to delete this driver?")) return;
        try {
            const res = await logisticsApi.deleteDriver(driverId);
            if (res.data.success) {
                toast.success("Driver deleted");
                fetchData();
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to delete driver");
        }
    };

    // Enhanced Stats Card Component
    const StatCard = ({ title, value, subtitle, icon: Icon, color, percentage }: {
        title: string;
        value: number | string;
        subtitle?: string;
        icon: any;
        color: string;
        percentage?: number;
    }) => {
        const colorConfig: Record<string, { bg: string; text: string; ring: string }> = {
            blue: {
                bg: isDark ? "bg-blue-500/10" : "bg-blue-50",
                text: isDark ? "text-blue-400" : "text-blue-600",
                ring: "stroke-blue-500",
            },
            green: {
                bg: isDark ? "bg-emerald-500/10" : "bg-emerald-50",
                text: isDark ? "text-emerald-400" : "text-emerald-600",
                ring: "stroke-emerald-500",
            },
            purple: {
                bg: isDark ? "bg-purple-500/10" : "bg-purple-50",
                text: isDark ? "text-purple-400" : "text-purple-600",
                ring: "stroke-purple-500",
            },
            yellow: {
                bg: isDark ? "bg-amber-500/10" : "bg-amber-50",
                text: isDark ? "text-amber-400" : "text-amber-600",
                ring: "stroke-amber-500",
            },
            gray: {
                bg: isDark ? "bg-gray-500/10" : "bg-gray-100",
                text: isDark ? "text-gray-400" : "text-gray-600",
                ring: "stroke-gray-500",
            },
        };

        const config = colorConfig[color] || colorConfig.blue;
        const circumference = 2 * Math.PI * 18;
        const strokeDashoffset = circumference - ((percentage || 0) / 100) * circumference;

        return (
            <Card className={cn(
                "border-0 shadow-sm transition-all duration-300 hover:shadow-lg hover:-translate-y-0.5 group",
                isDark ? "bg-[#1e2124]" : "bg-white"
            )}>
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
                            {subtitle && (
                                <p className={cn(
                                    "text-xs",
                                    isDark ? "text-gray-500" : "text-gray-400"
                                )}>
                                    {subtitle}
                                </p>
                            )}
                        </div>
                        <div className="relative">
                            {percentage !== undefined && (
                                <svg className="w-12 h-12 -rotate-90 absolute -top-0 -right-0">
                                    <circle
                                        cx="24"
                                        cy="24"
                                        r="18"
                                        fill="none"
                                        strokeWidth="3"
                                        className={isDark ? "stroke-gray-700" : "stroke-gray-100"}
                                    />
                                    <circle
                                        cx="24"
                                        cy="24"
                                        r="18"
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
                                Driver Management
                            </h1>
                            <p className="text-muted-foreground">Manage your delivery fleet</p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        <CompanySwitcher />
                        <ThemeToggle />
                        <Button onClick={() => setCreateDialogOpen(true)}>
                            <Plus className="w-4 h-4 mr-2" /> Add Driver
                        </Button>
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto p-6 space-y-6">
                {/* Stats Grid */}
                <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
                    <StatCard
                        title="Total Drivers"
                        value={stats?.total || 0}
                        subtitle="Registered"
                        icon={Users}
                        color="blue"
                    />
                    <StatCard
                        title="Available"
                        value={stats?.available || 0}
                        subtitle="Ready to dispatch"
                        icon={CheckCircle2}
                        color="green"
                        percentage={stats?.total ? Math.round((stats.available / stats.total) * 100) : 0}
                    />
                    <StatCard
                        title="On Delivery"
                        value={stats?.onDelivery || 0}
                        subtitle="Currently assigned"
                        icon={Truck}
                        color="purple"
                        percentage={stats?.total ? Math.round((stats.onDelivery / stats.total) * 100) : 0}
                    />
                    <StatCard
                        title="On Break"
                        value={0}
                        subtitle="Temporarily away"
                        icon={Clock}
                        color="yellow"
                    />
                    <StatCard
                        title="Offline"
                        value={stats?.offline || 0}
                        subtitle="Not available"
                        icon={XCircle}
                        color="gray"
                    />
                </div>

                {/* Filters */}
                <Card className={cn(
                    "border-0 shadow-sm",
                    isDark ? "bg-[#1e2124]" : "bg-white"
                )}>
                    <CardContent className="p-4">
                        <div className="flex flex-wrap gap-4 items-center">
                            <div className="flex-1 min-w-[200px]">
                                <div className="relative">
                                    <Search className={cn(
                                        "absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4",
                                        isDark ? "text-gray-500" : "text-gray-400"
                                    )} />
                                    <Input
                                        placeholder="Search by name, phone, vehicle..."
                                        value={search}
                                        onChange={(e) => setSearch(e.target.value)}
                                        className={cn(
                                            "pl-10",
                                            isDark && "bg-[#232629] border-[#2d3136]"
                                        )}
                                    />
                                </div>
                            </div>
                            <Select value={statusFilter} onValueChange={setStatusFilter}>
                                <SelectTrigger className={cn(
                                    "w-[150px]",
                                    isDark && "bg-[#232629] border-[#2d3136]"
                                )}>
                                    <SelectValue placeholder="Status" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Status</SelectItem>
                                    <SelectItem value="Available">Available</SelectItem>
                                    <SelectItem value="OnDelivery">On Delivery</SelectItem>
                                    <SelectItem value="OnBreak">On Break</SelectItem>
                                    <SelectItem value="Offline">Offline</SelectItem>
                                </SelectContent>
                            </Select>
                            <Select value={vehicleFilter} onValueChange={setVehicleFilter}>
                                <SelectTrigger className={cn(
                                    "w-[150px]",
                                    isDark && "bg-[#232629] border-[#2d3136]"
                                )}>
                                    <SelectValue placeholder="Vehicle" />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="all">All Vehicles</SelectItem>
                                    {vehicleTypes.map((type) => (
                                        <SelectItem key={type} value={type}>{type}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                            <Button
                                variant="outline"
                                onClick={fetchData}
                                className={cn(
                                    isDark && "bg-[#232629] border-[#2d3136] hover:bg-[#2d3136]"
                                )}
                            >
                                <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                            </Button>
                        </div>
                    </CardContent>
                </Card>

                {/* Drivers Table */}
                <Card className={cn(
                    "border-0 shadow-sm",
                    isDark ? "bg-[#1e2124]" : "bg-white"
                )}>
                    <CardHeader className="pb-3 border-b">
                        <div className="flex items-center justify-between">
                            <CardTitle className={cn(
                                "text-base font-semibold",
                                isDark ? "text-white" : "text-gray-900"
                            )}>
                                Fleet Overview
                            </CardTitle>
                            <Badge className={cn(
                                "font-normal",
                                isDark ? "bg-blue-500/10 text-blue-400" : "bg-blue-50 text-blue-600"
                            )}>
                                {drivers.length} drivers
                            </Badge>
                        </div>
                    </CardHeader>
                    <CardContent className="p-0">
                        {loading ? (
                            <div className="p-4 space-y-4">
                                {[1, 2, 3].map((i) => <Skeleton key={i} className="h-16" />)}
                            </div>
                        ) : drivers.length === 0 ? (
                            <div className="text-center py-12">
                                <Users className={cn(
                                    "w-12 h-12 mx-auto mb-4",
                                    isDark ? "text-gray-600" : "text-gray-300"
                                )} />
                                <h3 className={cn(
                                    "text-lg font-medium mb-2",
                                    isDark ? "text-white" : "text-gray-900"
                                )}>No drivers found</h3>
                                <p className={cn(
                                    "mb-4",
                                    isDark ? "text-gray-500" : "text-gray-400"
                                )}>Add your first driver to get started</p>
                                <Button onClick={() => setCreateDialogOpen(true)}>
                                    <Plus className="w-4 h-4 mr-2" /> Add Driver
                                </Button>
                            </div>
                        ) : (
                            <Table>
                                <TableHeader>
                                    <TableRow className={isDark ? "border-[#2d3136]" : ""}>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Driver</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Status</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Vehicle</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Location</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Deliveries</TableHead>
                                        <TableHead className={isDark ? "text-gray-400" : ""}>Rating</TableHead>
                                        <TableHead className={cn("text-right", isDark ? "text-gray-400" : "")}>Actions</TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {drivers.map((driver) => (
                                        <TableRow
                                            key={driver.id}
                                            className={cn(
                                                "group cursor-pointer transition-colors",
                                                isDark ? "hover:bg-[#232629] border-[#2d3136]" : "hover:bg-gray-50"
                                            )}
                                        >
                                            <TableCell>
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                                                        {driver.profileImageUrl ? (
                                                            <img src={driver.profileImageUrl} alt="" className="w-10 h-10 rounded-full" />
                                                        ) : (
                                                            <span className="text-sm font-medium">{driver.name.charAt(0)}</span>
                                                        )}
                                                    </div>
                                                    <div>
                                                        <p className="font-medium">{driver.name}</p>
                                                        <p className="text-sm text-muted-foreground flex items-center gap-1">
                                                            <Phone className="w-3 h-3" /> {driver.phone}
                                                        </p>
                                                    </div>
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                <Badge className={cn("gap-1", getStatusColor(driver.status))}>
                                                    {getStatusIcon(driver.status)}
                                                    {driver.status.replace(/([A-Z])/g, " $1").trim()}
                                                </Badge>
                                            </TableCell>
                                            <TableCell>
                                                <div>
                                                    <p className="font-medium">{driver.vehicleType}</p>
                                                    {driver.vehicleNumber && (
                                                        <p className="text-sm text-muted-foreground">{driver.vehicleNumber}</p>
                                                    )}
                                                </div>
                                            </TableCell>
                                            <TableCell>
                                                {driver.currentLat && driver.currentLng ? (
                                                    <div className="flex items-center gap-1 text-green-600">
                                                        <MapPin className="w-3 h-3" />
                                                        <span className="text-xs">
                                                            {driver.lastLocationAt && formatDistanceToNow(new Date(driver.lastLocationAt), { addSuffix: true })}
                                                        </span>
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground text-sm">No location</span>
                                                )}
                                            </TableCell>
                                            <TableCell>
                                                <span className="font-medium">{driver.totalDeliveries}</span>
                                            </TableCell>
                                            <TableCell>
                                                {driver.rating ? (
                                                    <div className="flex items-center gap-1">
                                                        <Star className="w-4 h-4 text-yellow-500 fill-yellow-500" />
                                                        <span>{driver.rating.toFixed(1)}</span>
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground">-</span>
                                                )}
                                            </TableCell>
                                            <TableCell className="text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger asChild>
                                                        <Button variant="ghost" size="sm">
                                                            <MoreHorizontal className="w-4 h-4" />
                                                        </Button>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuItem onClick={() => handleUpdateStatus(driver.id, "Available")}>
                                                            Set Available
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem onClick={() => handleUpdateStatus(driver.id, "OnBreak")}>
                                                            Set On Break
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem onClick={() => handleUpdateStatus(driver.id, "Offline")}>
                                                            Set Offline
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem className="text-red-600" onClick={() => handleDelete(driver.id)}>
                                                            <Trash2 className="w-4 h-4 mr-2" /> Delete
                                                        </DropdownMenuItem>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        )}
                    </CardContent>
                </Card>
            </div>

            {/* Create Driver Dialog */}
            <Dialog open={createDialogOpen} onOpenChange={setCreateDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Add New Driver</DialogTitle>
                        <DialogDescription>Add a driver to your delivery fleet</DialogDescription>
                    </DialogHeader>
                    <div className="grid gap-4 py-4">
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Name *</Label>
                                <Input
                                    value={formData.name}
                                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                    placeholder="Driver name"
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Phone *</Label>
                                <Input
                                    value={formData.phone}
                                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                                    placeholder="Phone number"
                                />
                            </div>
                        </div>
                        <div className="space-y-2">
                            <Label>Email</Label>
                            <Input
                                type="email"
                                value={formData.email}
                                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                                placeholder="Email address"
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Vehicle Type</Label>
                                <Select value={formData.vehicleType} onValueChange={(v) => setFormData({ ...formData, vehicleType: v })}>
                                    <SelectTrigger>
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {vehicleTypes.map((type) => (
                                            <SelectItem key={type} value={type}>{type}</SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            </div>
                            <div className="space-y-2">
                                <Label>Vehicle Number</Label>
                                <Input
                                    value={formData.vehicleNumber}
                                    onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })}
                                    placeholder="MH 12 AB 1234"
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label>Shift Start</Label>
                                <Input
                                    type="time"
                                    value={formData.shiftStart}
                                    onChange={(e) => setFormData({ ...formData, shiftStart: e.target.value })}
                                />
                            </div>
                            <div className="space-y-2">
                                <Label>Shift End</Label>
                                <Input
                                    type="time"
                                    value={formData.shiftEnd}
                                    onChange={(e) => setFormData({ ...formData, shiftEnd: e.target.value })}
                                />
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setCreateDialogOpen(false)}>Cancel</Button>
                        <Button onClick={handleCreate} disabled={saving}>
                            {saving ? "Creating..." : "Create Driver"}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
