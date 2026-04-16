"use client";

import React, { useState, useEffect, useCallback } from "react";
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
import {
    Truck,
    Package,
    MapPin,
    RefreshCw,
    Navigation,
    Clock,
    ChevronRight,
    Radio,
} from "lucide-react";
import { logisticsApi } from "@/lib/api-client";
import { formatDistanceToNow } from "date-fns";
import { useLogisticsSocket } from "@/hooks/useLogisticsSocket";
import { FleetTrackingMap as FleetTrackingMapComponent } from "@/components/maps/FleetTrackingMap";

interface ShipmentLocation {
    id: string;
    shipmentNumber: string;
    status: string;
    type: string;
    currentLat: number | null;
    currentLng: number | null;
    currentHeading: number | null;
    currentSpeed: number | null;
    lastLocationAt: string | null;
    isLiveTracking: boolean;
    estimatedDelivery: string | null;
    distanceRemaining: number | null;
    destLat: number | null;
    destLng: number | null;
    destCity: string | null;
    destState: string | null;
    originCity: string | null;
    originState: string | null;
    carrier: { name: string; code: string } | null;
    customer: { name: string } | null;
}

const statusColors: Record<string, string> = {
    Draft: "bg-gray-100 text-gray-800",
    Pending: "bg-yellow-100 text-yellow-800",
    InTransit: "bg-blue-100 text-blue-800",
    OutForDelivery: "bg-purple-100 text-purple-800",
    Delivered: "bg-green-100 text-green-800",
    Failed: "bg-red-100 text-red-800",
    Exception: "bg-orange-100 text-orange-800",
};

interface LiveTrackingMapProps {
    onShipmentSelect?: (shipmentId: string) => void;
    className?: string;
}

export function LiveTrackingMap({
    onShipmentSelect,
    className = "",
}: LiveTrackingMapProps) {
    const [shipments, setShipments] = useState<ShipmentLocation[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [selectedShipment, setSelectedShipment] =
        useState<ShipmentLocation | null>(null);
    const [statusFilter, setStatusFilter] = useState<string>("all");

    // Socket.IO integration for real-time updates
    const {
        isConnected,
        connect,
        subscribeToLogistics,
        unsubscribeFromLogistics,
        on
    } = useLogisticsSocket();

    const fetchLocations = useCallback(async () => {
        try {
            const params: any = {};
            if (statusFilter !== "all") {
                params.status = statusFilter;
            }
            const response = await logisticsApi.getCurrentLocations(params);
            if (response.data.success) {
                setShipments(response.data.data);
            }
        } catch (error) {
            console.error("Failed to fetch locations:", error);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, [statusFilter]);

    // Connect to socket and subscribe to logistics room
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
                const idx = prev.findIndex(s => s.id === data.shipmentId);
                if (idx >= 0) {
                    const updated = [...prev];
                    updated[idx] = {
                        ...updated[idx],
                        currentLat: data.latitude,
                        currentLng: data.longitude,
                        currentHeading: data.heading,
                        currentSpeed: data.speed,
                        lastLocationAt: data.timestamp,
                        status: data.status || updated[idx].status,
                    };
                    return updated;
                }
                return prev;
            });
        });

        return cleanup;
    }, [on]);

    useEffect(() => {
        fetchLocations();
        // Refresh every 30 seconds as fallback
        const interval = setInterval(fetchLocations, 30000);
        return () => clearInterval(interval);
    }, [fetchLocations]);

    const handleRefresh = async () => {
        setRefreshing(true);
        await fetchLocations();
    };

    const handleShipmentClick = (shipment: ShipmentLocation) => {
        setSelectedShipment(shipment);
        onShipmentSelect?.(shipment.id);
    };

    const liveShipments = shipments.filter((s) => s.isLiveTracking);
    const activeShipments = shipments.filter(
        (s) => s.status === "InTransit" || s.status === "OutForDelivery"
    );

    if (loading) {
        return (
            <Card className={className}>
                <CardContent className="p-6">
                    <div className="flex items-center justify-center h-64">
                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div>
                    </div>
                </CardContent>
            </Card>
        );
    }

    return (
        <Card className={className}>
            <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <MapPin className="w-5 h-5 text-blue-600" />
                        <CardTitle className="text-lg">
                            Live Shipment Tracking
                        </CardTitle>
                    </div>
                    <div className="flex items-center gap-2">
                        <Select
                            value={statusFilter}
                            onValueChange={setStatusFilter}
                        >
                            <SelectTrigger className="w-[140px] h-8">
                                <SelectValue placeholder="Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value="all">All Active</SelectItem>
                                <SelectItem value="InTransit">
                                    In Transit
                                </SelectItem>
                                <SelectItem value="OutForDelivery">
                                    Out for Delivery
                                </SelectItem>
                                <SelectItem value="Pending">Pending</SelectItem>
                            </SelectContent>
                        </Select>
                        <Button
                            variant="outline"
                            size="sm"
                            onClick={handleRefresh}
                            disabled={refreshing}
                        >
                            <RefreshCw
                                className={`w-4 h-4 ${refreshing ? "animate-spin" : ""
                                    }`}
                            />
                        </Button>
                    </div>
                </div>
            </CardHeader>

            <CardContent className="space-y-4">
                {/* Stats Row */}
                <div className="grid grid-cols-3 gap-4">
                    <div className="bg-blue-50 rounded-lg p-3 text-center">
                        <div className="text-2xl font-bold text-blue-600">
                            {shipments.length}
                        </div>
                        <div className="text-xs text-blue-700">
                            With Location
                        </div>
                    </div>
                    <div className="bg-green-50 rounded-lg p-3 text-center">
                        <div className="text-2xl font-bold text-green-600">
                            {liveShipments.length}
                        </div>
                        <div className="text-xs text-green-700">
                            Live Tracking
                        </div>
                    </div>
                    <div className="bg-purple-50 rounded-lg p-3 text-center">
                        <div className="text-2xl font-bold text-purple-600">
                            {activeShipments.length}
                        </div>
                        <div className="text-xs text-purple-700">In Transit</div>
                    </div>
                </div>

                {/* Mapbox Map */}
                <div className="h-64 rounded-lg overflow-hidden">
                    {typeof window !== 'undefined' && (
                        <FleetTrackingMapComponent
                            shipments={shipments.filter(s => s.currentLat && s.currentLng).map(s => ({
                                id: s.id,
                                shipmentNumber: s.shipmentNumber,
                                status: s.status,
                                type: s.type,
                                currentLat: s.currentLat!,
                                currentLng: s.currentLng!,
                                currentHeading: s.currentHeading ?? undefined,
                                currentSpeed: s.currentSpeed ?? undefined,
                                lastLocationAt: s.lastLocationAt ?? undefined,
                                destCity: s.destCity ?? undefined,
                                destState: s.destState ?? undefined,
                                originCity: s.originCity ?? undefined,
                                carrier: s.carrier ?? undefined,
                                customer: s.customer ?? undefined,
                            }))}
                            isDark={false}
                            onShipmentClick={(id: string) => handleShipmentClick(shipments.find(s => s.id === id)!)}
                            loading={loading}
                            onRefresh={handleRefresh}
                        />
                    )}
                </div>

                {/* Shipment List */}
                <div className="space-y-2 max-h-64 overflow-y-auto">
                    {shipments.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground">
                            <Package className="w-8 h-8 mx-auto mb-2 opacity-50" />
                            <p>No shipments with location data</p>
                        </div>
                    ) : (
                        shipments.map((shipment) => (
                            <div
                                key={shipment.id}
                                className={`p-3 rounded-lg border cursor-pointer transition-all ${selectedShipment?.id === shipment.id
                                    ? "border-blue-500 bg-blue-50"
                                    : "hover:border-gray-300 hover:bg-gray-50"
                                    }`}
                                onClick={() => handleShipmentClick(shipment)}
                            >
                                <div className="flex items-center justify-between">
                                    <div className="flex items-center gap-3">
                                        <div
                                            className={`w-8 h-8 rounded-full flex items-center justify-center ${shipment.isLiveTracking
                                                ? "bg-green-100"
                                                : "bg-gray-100"
                                                }`}
                                        >
                                            <Truck
                                                className={`w-4 h-4 ${shipment.isLiveTracking
                                                    ? "text-green-600"
                                                    : "text-gray-500"
                                                    }`}
                                            />
                                        </div>
                                        <div>
                                            <div className="font-medium text-sm">
                                                {shipment.shipmentNumber}
                                            </div>
                                            <div className="text-xs text-muted-foreground flex items-center gap-1">
                                                <MapPin className="w-3 h-3" />
                                                {shipment.destCity}
                                                {shipment.destState &&
                                                    `, ${shipment.destState}`}
                                            </div>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-2">
                                        <div className="text-right">
                                            <Badge
                                                variant="outline"
                                                className={
                                                    statusColors[
                                                    shipment.status
                                                    ] || "bg-gray-100"
                                                }
                                            >
                                                {shipment.status}
                                            </Badge>
                                            {shipment.lastLocationAt && (
                                                <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                                                    <Clock className="w-3 h-3" />
                                                    {formatDistanceToNow(
                                                        new Date(
                                                            shipment.lastLocationAt
                                                        ),
                                                        { addSuffix: true }
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                        <ChevronRight className="w-4 h-4 text-muted-foreground" />
                                    </div>
                                </div>

                                {/* Speed & Distance */}
                                {(shipment.currentSpeed ||
                                    shipment.distanceRemaining) && (
                                        <div className="flex items-center gap-4 mt-2 text-xs text-muted-foreground">
                                            {shipment.currentSpeed && (
                                                <span className="flex items-center gap-1">
                                                    <Navigation className="w-3 h-3" />
                                                    {Math.round(
                                                        shipment.currentSpeed
                                                    )}{" "}
                                                    km/h
                                                </span>
                                            )}
                                            {shipment.distanceRemaining && (
                                                <span>
                                                    {shipment.distanceRemaining.toFixed(
                                                        1
                                                    )}{" "}
                                                    km remaining
                                                </span>
                                            )}
                                        </div>
                                    )}
                            </div>
                        ))
                    )}
                </div>
            </CardContent>
        </Card>
    );
}

export default LiveTrackingMap;
