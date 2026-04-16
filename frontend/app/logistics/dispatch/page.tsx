"use client";

import React, { useState, useEffect, useCallback } from "react";
import {
    Zap,
    Truck,
    RefreshCw,
    MapPin,
    Clock,
    CheckCircle2,
    AlertCircle,
    Play,
    Users,
    Target,
    Package,
    ChevronRight,
    ArrowRight,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from "@/components/ui/dialog";
import { toast } from "sonner";
import { logisticsApi } from "@/lib/api-client";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import { CompanySwitcher } from "@/components/company-switcher";
import { useTheme } from "@/contexts/theme-context";
import { cn } from "@/lib/utils";

interface QueueShipment {
    id: string;
    shipmentNumber: string;
    destCity: string;
    destAddressLine1: string;
    priority: string;
    status: string;
    scheduledPickup: string;
    createdAt: string;
    availableDrivers: number;
    bestDriver: { id: string; name: string; score: number } | null;
    declaredWeight?: number;
    deliverySlot?: { name: string };
}

interface DispatchStats {
    shipments: {
        pending: number;
        assignedToday: number;
        deliveredToday: number;
        failedToday: number;
    };
    drivers: {
        available: number;
        onDelivery: number;
        returning: number;
        offline: number;
    };
    efficiency: {
        assignmentRate: number;
        deliveryRate: number;
    };
}

export default function DispatchPage() {
    const { theme } = useTheme();
    const isDark = theme === "dark";

    const [loading, setLoading] = useState(true);
    const [queue, setQueue] = useState<QueueShipment[]>([]);
    const [stats, setStats] = useState<DispatchStats | null>(null);
    const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
    const [dispatching, setDispatching] = useState(false);
    const [priorityFilter, setPriorityFilter] = useState<string>("all");
    const [confirmDialogOpen, setConfirmDialogOpen] = useState(false);
    const [lastDispatchResult, setLastDispatchResult] = useState<any>(null);

    const fetchData = useCallback(async () => {
        try {
            setLoading(true);
            const params: any = {};
            if (priorityFilter !== "all") params.priority = priorityFilter;

            const [queueRes, statsRes] = await Promise.all([
                logisticsApi.getDispatchQueue(params),
                logisticsApi.getDispatchStats(),
            ]);

            if (queueRes.data.success) {
                setQueue(queueRes.data.data.queue || []);
            }
            if (statsRes.data.success) {
                setStats(statsRes.data.data);
            }
        } catch (error) {
            console.error("Failed to fetch dispatch data:", error);
            toast.error("Failed to load dispatch queue");
        } finally {
            setLoading(false);
        }
    }, [priorityFilter]);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const handleSelectAll = () => {
        if (selectedIds.size === queue.length) {
            setSelectedIds(new Set());
        } else {
            setSelectedIds(new Set(queue.map((s) => s.id)));
        }
    };

    const handleSelect = (id: string) => {
        const newSet = new Set(selectedIds);
        if (newSet.has(id)) {
            newSet.delete(id);
        } else {
            newSet.add(id);
        }
        setSelectedIds(newSet);
    };

    const handleAutoAssignSingle = async (shipmentId: string) => {
        try {
            setDispatching(true);
            const result = await logisticsApi.autoAssignShipment(shipmentId);
            if (result.data.success) {
                toast.success(`Assigned to ${result.data.data.driver.name}`);
                fetchData();
            } else {
                toast.error(result.data.message || "Failed to assign");
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Failed to auto-assign");
        } finally {
            setDispatching(false);
        }
    };

    const handleBatchDispatch = async () => {
        if (selectedIds.size === 0) return;

        try {
            setDispatching(true);
            const result = await logisticsApi.batchDispatchShipments({
                shipmentIds: Array.from(selectedIds),
            });

            if (result.data.success) {
                const { summary } = result.data.data;
                toast.success(`Batch complete: ${summary.assigned}/${summary.total} assigned`);
                setLastDispatchResult(result.data.data);
                setSelectedIds(new Set());
                fetchData();
            }
        } catch (error: any) {
            toast.error(error.response?.data?.message || "Batch dispatch failed");
        } finally {
            setDispatching(false);
            setConfirmDialogOpen(false);
        }
    };

    const readyToDispatch = queue.filter((s) => s.availableDrivers > 0);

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
                                <Zap className="w-6 h-6 text-yellow-500" />
                                Auto-Dispatch
                            </h1>
                            <p className="text-muted-foreground">
                                AI-powered driver assignment • {queue.length} pending
                            </p>
                        </div>
                    </div>
                    <div className="flex items-center gap-3">
                        {selectedIds.size > 0 && (
                            <Button
                                onClick={() => setConfirmDialogOpen(true)}
                                disabled={dispatching}
                                className="bg-green-600 hover:bg-green-700"
                            >
                                <Play className="w-4 h-4 mr-2" />
                                Dispatch {selectedIds.size} Selected
                            </Button>
                        )}
                        <CompanySwitcher />
                        <ThemeToggle />
                    </div>
                </div>
            </div>

            <div className="max-w-7xl mx-auto p-6 space-y-6">
                {/* Stats Cards */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-orange-100 flex items-center justify-center">
                                    <Package className="w-5 h-5 text-orange-600" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats?.shipments.pending || 0}</p>
                                    <p className="text-xs text-muted-foreground">Pending</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                                    <Users className="w-5 h-5 text-green-600" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats?.drivers.available || 0}</p>
                                    <p className="text-xs text-muted-foreground">Drivers Available</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-blue-100 flex items-center justify-center">
                                    <Target className="w-5 h-5 text-blue-600" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats?.efficiency.assignmentRate || 0}%</p>
                                    <p className="text-xs text-muted-foreground">Assignment Rate</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                    <Card className={cn(isDark && "bg-[#232629] border-[#2d3136]")}>
                        <CardContent className="p-4">
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-full bg-purple-100 flex items-center justify-center">
                                    <CheckCircle2 className="w-5 h-5 text-purple-600" />
                                </div>
                                <div>
                                    <p className="text-2xl font-bold">{stats?.shipments.deliveredToday || 0}</p>
                                    <p className="text-xs text-muted-foreground">Delivered Today</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Queue Controls */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-4">
                        <Select value={priorityFilter} onValueChange={setPriorityFilter}>
                            <SelectTrigger className="w-[150px]">
                                <SelectValue placeholder="Priority" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Priorities</SelectItem>
                                <SelectItem value="Express">Express</SelectItem>
                                <SelectItem value="Standard">Standard</SelectItem>
                                <SelectItem value="Economy">Economy</SelectItem>
                            </SelectContent>
                        </Select>
                        <Badge variant="outline" className="px-3 py-1">
                            {readyToDispatch.length} ready to dispatch
                        </Badge>
                    </div>
                    <Button variant="outline" onClick={fetchData} disabled={loading}>
                        <RefreshCw className={cn("w-4 h-4 mr-2", loading && "animate-spin")} />
                        Refresh
                    </Button>
                </div>

                {/* Queue Table */}
                <Card className={cn("overflow-hidden", isDark && "bg-[#232629] border-[#2d3136]")}>
                    <CardContent className="p-0">
                        <table className="w-full">
                            <thead>
                                <tr className={cn("border-b", isDark && "border-[#2d3136]")}>
                                    <th className="p-3 text-left w-10">
                                        <Checkbox
                                            checked={selectedIds.size === queue.length && queue.length > 0}
                                            onCheckedChange={handleSelectAll}
                                        />
                                    </th>
                                    <th className="p-3 text-left font-medium">Shipment</th>
                                    <th className="p-3 text-left font-medium">Destination</th>
                                    <th className="p-3 text-left font-medium">Priority</th>
                                    <th className="p-3 text-left font-medium">Best Driver</th>
                                    <th className="p-3 text-left font-medium">Score</th>
                                    <th className="p-3"></th>
                                </tr>
                            </thead>
                            <tbody>
                                {loading ? (
                                    [...Array(5)].map((_, i) => (
                                        <tr key={i} className={cn("border-b", isDark && "border-[#2d3136]")}>
                                            <td colSpan={7} className="p-3">
                                                <Skeleton className="h-10 w-full" />
                                            </td>
                                        </tr>
                                    ))
                                ) : queue.length === 0 ? (
                                    <tr>
                                        <td colSpan={7} className="p-12 text-center text-muted-foreground">
                                            <Package className="w-12 h-12 mx-auto mb-3 opacity-30" />
                                            <p className="text-lg font-medium">Queue Empty</p>
                                            <p>All shipments have been assigned</p>
                                        </td>
                                    </tr>
                                ) : (
                                    queue.map((shipment) => (
                                        <tr key={shipment.id} className={cn("border-b hover:bg-muted/30", isDark && "border-[#2d3136]")}>
                                            <td className="p-3">
                                                <Checkbox
                                                    checked={selectedIds.has(shipment.id)}
                                                    onCheckedChange={() => handleSelect(shipment.id)}
                                                />
                                            </td>
                                            <td className="p-3">
                                                <Link href={`/logistics/${shipment.id}`} className="font-medium text-blue-600 hover:underline">
                                                    {shipment.shipmentNumber}
                                                </Link>
                                                <p className="text-xs text-muted-foreground">
                                                    {formatDistanceToNow(new Date(shipment.createdAt), { addSuffix: true })}
                                                </p>
                                            </td>
                                            <td className="p-3">
                                                <p className="font-medium">{shipment.destCity}</p>
                                                <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                                                    {shipment.destAddressLine1}
                                                </p>
                                            </td>
                                            <td className="p-3">
                                                <Badge className={cn(
                                                    shipment.priority === "Express" && "bg-red-100 text-red-800",
                                                    shipment.priority === "Standard" && "bg-blue-100 text-blue-800",
                                                    shipment.priority === "Economy" && "bg-gray-100 text-gray-800"
                                                )}>
                                                    {shipment.priority}
                                                </Badge>
                                            </td>
                                            <td className="p-3">
                                                {shipment.bestDriver ? (
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-7 h-7 rounded-full bg-purple-100 flex items-center justify-center text-xs font-medium text-purple-700">
                                                            {shipment.bestDriver.name.charAt(0)}
                                                        </div>
                                                        <span className="text-sm">{shipment.bestDriver.name}</span>
                                                    </div>
                                                ) : (
                                                    <span className="text-muted-foreground text-sm">No driver available</span>
                                                )}
                                            </td>
                                            <td className="p-3">
                                                {shipment.bestDriver ? (
                                                    <Badge className={cn(
                                                        shipment.bestDriver.score >= 70 && "bg-green-100 text-green-800",
                                                        shipment.bestDriver.score >= 40 && shipment.bestDriver.score < 70 && "bg-yellow-100 text-yellow-800",
                                                        shipment.bestDriver.score < 40 && "bg-red-100 text-red-800"
                                                    )}>
                                                        {shipment.bestDriver.score}%
                                                    </Badge>
                                                ) : (
                                                    <span className="text-muted-foreground">-</span>
                                                )}
                                            </td>
                                            <td className="p-3">
                                                <Button
                                                    size="sm"
                                                    onClick={() => handleAutoAssignSingle(shipment.id)}
                                                    disabled={dispatching || !shipment.bestDriver}
                                                    className="bg-green-600 hover:bg-green-700"
                                                >
                                                    <ArrowRight className="w-4 h-4" />
                                                </Button>
                                            </td>
                                        </tr>
                                    ))
                                )}
                            </tbody>
                        </table>
                    </CardContent>
                </Card>
            </div>

            {/* Batch Confirm Dialog */}
            <Dialog open={confirmDialogOpen} onOpenChange={setConfirmDialogOpen}>
                <DialogContent>
                    <DialogHeader>
                        <DialogTitle>Confirm Batch Dispatch</DialogTitle>
                        <DialogDescription>
                            This will auto-assign {selectedIds.size} shipments to the best available drivers using AI scoring.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="py-4">
                        <div className="flex items-center gap-4 p-4 bg-yellow-50 rounded-lg">
                            <AlertCircle className="w-5 h-5 text-yellow-600" />
                            <p className="text-sm text-yellow-800">
                                Drivers will be notified immediately upon assignment.
                            </p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setConfirmDialogOpen(false)}>
                            Cancel
                        </Button>
                        <Button
                            onClick={handleBatchDispatch}
                            disabled={dispatching}
                            className="bg-green-600 hover:bg-green-700"
                        >
                            {dispatching ? "Dispatching..." : `Dispatch ${selectedIds.size} Shipments`}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
