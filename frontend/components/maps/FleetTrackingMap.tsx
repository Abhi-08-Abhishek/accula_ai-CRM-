"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { RefreshCw, Satellite, Truck, Package, Navigation } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { formatDistanceToNow } from "date-fns";
import Link from "next/link";

// Set Mapbox access token
mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || "";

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

interface FleetTrackingMapProps {
    shipments: ShipmentLocation[];
    isDark?: boolean;
    className?: string;
    onShipmentClick?: (shipmentId: string) => void;
    loading?: boolean;
    onRefresh?: () => void;
}

const getStatusColor = (status: string) => {
    const colors: Record<string, string> = {
        InTransit: "#8b5cf6", // purple
        OutForDelivery: "#f97316", // orange
        Delivered: "#22c55e", // green
        Failed: "#ef4444", // red
        Pending: "#eab308", // yellow
    };
    return colors[status] || "#6b7280";
};

export function FleetTrackingMap({
    shipments,
    isDark = false,
    className = "",
    onShipmentClick,
    loading = false,
    onRefresh,
}: FleetTrackingMapProps) {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());
    const [mapLoaded, setMapLoaded] = useState(false);
    const [selectedShipment, setSelectedShipment] = useState<ShipmentLocation | null>(null);

    // Map style based on theme
    const mapStyle = isDark
        ? "mapbox://styles/mapbox/dark-v11"
        : "mapbox://styles/mapbox/light-v11";

    // Initialize map
    useEffect(() => {
        if (!mapContainer.current || map.current) return;

        // Center on India by default
        const defaultCenter: [number, number] = [78.9629, 20.5937];

        map.current = new mapboxgl.Map({
            container: mapContainer.current,
            style: mapStyle,
            center: defaultCenter,
            zoom: 4,
            attributionControl: false,
        });

        map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

        map.current.on("load", () => {
            setMapLoaded(true);
        });

        return () => {
            // Clean up markers
            markersRef.current.forEach(marker => marker.remove());
            markersRef.current.clear();

            if (map.current) {
                map.current.remove();
                map.current = null;
            }
        };
    }, []);

    // Update map style when theme changes
    useEffect(() => {
        if (map.current && mapLoaded) {
            map.current.setStyle(mapStyle);
        }
    }, [isDark, mapLoaded, mapStyle]);

    // Create vehicle marker element
    const createVehicleMarker = useCallback((shipment: ShipmentLocation) => {
        const el = document.createElement("div");
        el.className = "fleet-marker cursor-pointer";
        const color = getStatusColor(shipment.status);
        const heading = shipment.currentHeading || 0;

        el.innerHTML = `
            <div class="relative group">
                <div class="flex items-center justify-center w-8 h-8 rounded-full shadow-lg border-2 border-white transition-transform hover:scale-110" 
                     style="background-color: ${color}; transform: rotate(${heading}deg)">
                    <svg class="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z"/>
                    </svg>
                </div>
                <div class="absolute -bottom-0.5 left-1/2 transform -translate-x-1/2 w-2 h-2 rounded-full animate-ping" 
                     style="background-color: ${color}; opacity: 0.6"></div>
            </div>
        `;

        el.addEventListener("click", () => {
            setSelectedShipment(shipment);
            if (onShipmentClick) {
                onShipmentClick(shipment.id);
            }
        });

        return el;
    }, [onShipmentClick]);

    // Update markers when shipments change
    useEffect(() => {
        if (!map.current || !mapLoaded) return;

        const currentShipmentIds = new Set(shipments.map(s => s.id));

        // Remove markers for shipments no longer in the list
        markersRef.current.forEach((marker, id) => {
            if (!currentShipmentIds.has(id)) {
                marker.remove();
                markersRef.current.delete(id);
            }
        });

        // Add or update markers
        shipments.forEach(shipment => {
            if (!shipment.currentLat || !shipment.currentLng) return;

            const existingMarker = markersRef.current.get(shipment.id);

            if (existingMarker) {
                // Update position
                existingMarker.setLngLat([shipment.currentLng, shipment.currentLat]);
            } else {
                // Create new marker
                const marker = new mapboxgl.Marker({
                    element: createVehicleMarker(shipment),
                    anchor: "center"
                })
                    .setLngLat([shipment.currentLng, shipment.currentLat])
                    .addTo(map.current!);

                markersRef.current.set(shipment.id, marker);
            }
        });

        // Fit bounds if we have shipments
        if (shipments.length > 0) {
            const bounds = new mapboxgl.LngLatBounds();
            let hasValidCoords = false;

            shipments.forEach(s => {
                if (s.currentLat && s.currentLng) {
                    bounds.extend([s.currentLng, s.currentLat]);
                    hasValidCoords = true;
                }
            });

            if (hasValidCoords && shipments.length > 1) {
                map.current.fitBounds(bounds, { padding: 60, maxZoom: 12 });
            } else if (hasValidCoords && shipments.length === 1) {
                map.current.flyTo({
                    center: [shipments[0].currentLng, shipments[0].currentLat],
                    zoom: 12
                });
            }
        }
    }, [shipments, mapLoaded, createVehicleMarker]);

    const activeShipments = shipments.filter(s => s.currentLat && s.currentLng);

    return (
        <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200", className)}>
            {/* Header */}
            <div className={cn("px-4 py-3 border-b flex items-center justify-between", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                <div className="flex items-center gap-3">
                    <Satellite className={cn("w-5 h-5", activeShipments.length > 0 ? "text-green-500" : "text-gray-400")} />
                    <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>
                        Fleet Tracking
                    </span>
                    <Badge variant="outline" className={cn("text-xs", isDark ? "border-[#3d4148]" : "")}>
                        {activeShipments.length} Active
                    </Badge>
                </div>
                <Button variant="ghost" size="sm" onClick={onRefresh} disabled={loading}>
                    <RefreshCw className={cn("w-4 h-4", loading && "animate-spin")} />
                </Button>
            </div>

            {/* Map Container */}
            <div className="relative h-96">
                {!mapLoaded && (
                    <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800 z-10">
                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div>
                    </div>
                )}
                <div ref={mapContainer} className="h-full w-full" />

                {/* Selected Shipment Info Panel */}
                {selectedShipment && (
                    <div className={cn(
                        "absolute bottom-4 left-4 right-4 p-4 rounded-lg shadow-lg z-20",
                        isDark ? "bg-[#232629] border border-[#3d4148]" : "bg-white border border-gray-200"
                    )}>
                        <div className="flex items-start justify-between">
                            <div className="flex-1">
                                <div className="flex items-center gap-2 mb-1">
                                    <Link href={`/logistics/${selectedShipment.id}`}>
                                        <span className={cn("font-semibold hover:underline cursor-pointer", isDark ? "text-white" : "text-gray-900")}>
                                            {selectedShipment.shipmentNumber}
                                        </span>
                                    </Link>
                                    <Badge
                                        variant="outline"
                                        style={{ borderColor: getStatusColor(selectedShipment.status), color: getStatusColor(selectedShipment.status) }}
                                    >
                                        {selectedShipment.status.replace(/([A-Z])/g, ' $1').trim()}
                                    </Badge>
                                </div>
                                <div className="flex items-center gap-4 text-sm">
                                    {selectedShipment.destCity && (
                                        <span className={isDark ? "text-gray-400" : "text-gray-600"}>
                                            → {selectedShipment.destCity}
                                        </span>
                                    )}
                                    {selectedShipment.currentSpeed && (
                                        <span className={cn("flex items-center gap-1", isDark ? "text-gray-400" : "text-gray-600")}>
                                            <Navigation className="w-3 h-3" />
                                            {Math.round(selectedShipment.currentSpeed)} km/h
                                        </span>
                                    )}
                                    {selectedShipment.lastLocationAt && (
                                        <span className={isDark ? "text-gray-500" : "text-gray-400"}>
                                            {formatDistanceToNow(new Date(selectedShipment.lastLocationAt), { addSuffix: true })}
                                        </span>
                                    )}
                                </div>
                            </div>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setSelectedShipment(null)}
                                className="ml-2"
                            >
                                ×
                            </Button>
                        </div>
                    </div>
                )}
            </div>

            {/* Legend */}
            <div className={cn("px-4 py-2 border-t flex items-center gap-4 text-xs", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                <span className={isDark ? "text-gray-500" : "text-gray-400"}>Status:</span>
                <div className="flex items-center gap-3">
                    <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-purple-500"></span>
                        In Transit
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-orange-500"></span>
                        Out for Delivery
                    </span>
                    <span className="flex items-center gap-1">
                        <span className="w-2 h-2 rounded-full bg-green-500"></span>
                        Delivered
                    </span>
                </div>
            </div>
        </div>
    );
}

export default FleetTrackingMap;
