"use client";

import React, { useState, useEffect, useCallback } from "react";
import { ArrowLeft, RefreshCw, Package, Truck, MapPin } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useTheme } from "@/contexts/theme-context";
import { logisticsApi } from "@/lib/api-client";
import { useLogisticsSocket } from "@/hooks/useLogisticsSocket";
import { FleetTrackingMap } from "@/components/maps/FleetTrackingMap";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "@/components/theme-toggle";
import { CompanySwitcher } from "@/components/company-switcher";

interface ShipmentLocation {
    id: string;
    shipmentNumber: string;
    status: string;
    type: string;
    currentLat: number;
    currentLng: number;
    currentHeading?: number;
    currentSpeed?: number;
    lastLocationAt?: string;
    destCity?: string;
    destState?: string;
    originCity?: string;
    carrier?: { name: string };
    customer?: { name: string };
    estimatedDelivery?: string;
    distanceRemaining?: number;
}

export default function LiveTrackingPage() {
    const { theme } = useTheme();
    const isDark = theme === "dark";
    const router = useRouter();

    const [loading, setLoading] = useState(true);
    const [shipments, setShipments] = useState<ShipmentLocation[]>([]);

    // Socket hook for real-time updates
    const {
        isConnected,
        connect,
        subscribeToLogistics,
        unsubscribeFromLogistics,
        on,
        locations
    } = useLogisticsSocket();

    // Fetch shipments with location data
    const fetchShipments = useCallback(async () => {
        try {
            setLoading(true);
            // Use the getCurrentLocations endpoint
            const response = await logisticsApi.getCurrentLocations();
            if (response.data.success) {
                setShipments(response.data.data);
            }
        } catch (error) {
            console.error("Failed to fetch shipment locations:", error);
        } finally {
            setLoading(false);
        }
    }, []);

    // Initialize socket connection
    useEffect(() => {
        connect();
        subscribeToLogistics();

        return () => {
            unsubscribeFromLogistics();
        };
    }, [connect, subscribeToLogistics, unsubscribeFromLogistics]);

    // Listen for real-time location updates
    useEffect(() => {
        const cleanup = on('locationUpdate', (data: any) => {
            setShipments(prev => {
                const updated = [...prev];
                const index = updated.findIndex(s => s.id === data.shipmentId);
                if (index >= 0) {
                    updated[index] = {
                        ...updated[index],
                        currentLat: data.latitude,
                        currentLng: data.longitude,
                        currentHeading: data.heading,
                        currentSpeed: data.speed,
                        lastLocationAt: data.timestamp,
                        status: data.status || updated[index].status,
                    };
                }
                return updated;
            });
        });

        return cleanup;
    }, [on]);

    useEffect(() => {
        fetchShipments();
    }, [fetchShipments]);

    const handleShipmentClick = (shipmentId: string) => {
        router.push(`/logistics/${shipmentId}`);
    };

    // Count by status
    const statusCounts = shipments.reduce((acc, s) => {
        acc[s.status] = (acc[s.status] || 0) + 1;
        return acc;
    }, {} as Record<string, number>);

    return (
        <>
            {/* Header */}
            <header className={cn(
                "h-14 px-6 flex items-center justify-between border-b",
                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
            )}>
                <div className="flex items-center gap-4">
                    <Link href="/logistics">
                        <Button variant="ghost" size="sm" className={isDark ? "hover:bg-[#2d3136]" : ""}>
                            <ArrowLeft className="w-4 h-4" />
                        </Button>
                    </Link>
                    <div>
                        <h1 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>
                            Live Fleet Tracking
                        </h1>
                        <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                            Real-time view of active shipments
                        </span>
                    </div>
                </div>
                <div className="flex items-center gap-3">
                    <Badge
                        variant="outline"
                        className={cn(
                            isConnected ? "border-green-500 text-green-500" : "border-gray-500 text-gray-500"
                        )}
                    >
                        {isConnected ? "● Live" : "○ Offline"}
                    </Badge>
                    <Button
                        variant="ghost"
                        size="sm"
                        onClick={fetchShipments}
                        disabled={loading}
                        className={isDark ? "hover:bg-[#2d3136]" : ""}
                    >
                        <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                    </Button>
                    <div className={cn("h-6 w-px", isDark ? "bg-[#2d3136]" : "bg-gray-200")} />
                    <ThemeToggle />
                    <CompanySwitcher />
                </div>
            </header>

            <main className="flex-1 overflow-y-auto p-6">
                {/* Stats Row */}
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                    <Card className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-purple-500/10">
                                    <Truck className="w-5 h-5 text-purple-500" />
                                </div>
                                <div>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                        {statusCounts['InTransit'] || 0}
                                    </p>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                        In Transit
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-orange-500/10">
                                    <MapPin className="w-5 h-5 text-orange-500" />
                                </div>
                                <div>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                        {statusCounts['OutForDelivery'] || 0}
                                    </p>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                        Out for Delivery
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-green-500/10">
                                    <Package className="w-5 h-5 text-green-500" />
                                </div>
                                <div>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                        {shipments.length}
                                    </p>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                        Total Tracking
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
                        <CardContent className="pt-6">
                            <div className="flex items-center gap-3">
                                <div className="p-2 rounded-lg bg-blue-500/10">
                                    <Truck className="w-5 h-5 text-blue-500" />
                                </div>
                                <div>
                                    <p className={cn("text-2xl font-bold", isDark ? "text-white" : "text-gray-900")}>
                                        {shipments.filter(s => s.currentSpeed && s.currentSpeed > 0).length}
                                    </p>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                        Moving Now
                                    </p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                {/* Map */}
                {loading ? (
                    <Skeleton className="h-[500px] rounded-xl" />
                ) : (
                    <FleetTrackingMap
                        shipments={shipments}
                        isDark={isDark}
                        onShipmentClick={handleShipmentClick}
                        onRefresh={fetchShipments}
                        loading={loading}
                        className="h-[500px]"
                    />
                )}

                {/* Shipment List */}
                {shipments.length > 0 && (
                    <Card className={isDark ? "bg-[#232629] border-[#2d3136]" : ""}>
                        <CardHeader>
                            <CardTitle className={isDark ? "text-white" : ""}>
                                Active Shipments ({shipments.length})
                            </CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="divide-y dark:divide-[#2d3136]">
                                {shipments.map(shipment => (
                                    <Link
                                        key={shipment.id}
                                        href={`/logistics/${shipment.id}`}
                                        className={cn(
                                            "flex items-center justify-between py-3 hover:bg-gray-50 dark:hover:bg-[#2d3136] px-2 -mx-2 rounded transition-colors",
                                        )}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 rounded-lg bg-purple-500/10">
                                                <Truck className="w-4 h-4 text-purple-500" />
                                            </div>
                                            <div>
                                                <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>
                                                    {shipment.shipmentNumber}
                                                </p>
                                                <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                                    {shipment.originCity} → {shipment.destCity}
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex items-center gap-3">
                                            {shipment.currentSpeed && (
                                                <span className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                                    {Math.round(shipment.currentSpeed)} km/h
                                                </span>
                                            )}
                                            <Badge variant="outline">
                                                {shipment.status.replace(/([A-Z])/g, ' $1').trim()}
                                            </Badge>
                                        </div>
                                    </Link>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                )}

                {/* Empty State */}
                {!loading && shipments.length === 0 && (
                    <Card className={cn("py-12", isDark ? "bg-[#232629] border-[#2d3136]" : "")}>
                        <CardContent className="text-center">
                            <MapPin className={cn("w-12 h-12 mx-auto mb-4", isDark ? "text-gray-600" : "text-gray-300")} />
                            <h3 className={cn("text-lg font-medium mb-2", isDark ? "text-white" : "text-gray-900")}>
                                No Active Shipments
                            </h3>
                            <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                No shipments are currently being tracked. Shipments will appear here once they have GPS data.
                            </p>
                        </CardContent>
                    </Card>
                )}
            </main>
        </>
    );
}
