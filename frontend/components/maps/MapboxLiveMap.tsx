"use client";

import React, { useRef, useEffect, useState, useCallback } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";
import { MapPin, Navigation, Clock, RefreshCw, Satellite, Truck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatDistanceToNow } from "date-fns";
import { cn } from "@/lib/utils";

// Set Mapbox access token
mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || "";

interface LocationData {
    latitude: number;
    longitude: number;
    heading?: number;
    speed?: number;
    lastLocationAt?: string;
    distanceRemaining?: number;
    estimatedDelivery?: string;
}

interface MapboxLiveMapProps {
    shipmentId: string;
    currentLocation?: LocationData;
    destinationLat?: number;
    destinationLng?: number;
    destinationLabel?: string;
    originLat?: number;
    originLng?: number;
    originLabel?: string;
    status?: string;
    isDark?: boolean;
    className?: string;
}

export function MapboxLiveMap({
    shipmentId,
    currentLocation,
    destinationLat,
    destinationLng,
    destinationLabel = "Delivery",
    originLat,
    originLng,
    originLabel = "Origin",
    status,
    isDark = false,
    className = "",
}: MapboxLiveMapProps) {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const vehicleMarker = useRef<mapboxgl.Marker | null>(null);
    const originMarker = useRef<mapboxgl.Marker | null>(null);
    const destMarker = useRef<mapboxgl.Marker | null>(null);
    const [isLive, setIsLive] = useState(false);
    const [mapLoaded, setMapLoaded] = useState(false);
    const [routeCoordinates, setRouteCoordinates] = useState<number[][] | null>(null);

    // Map style based on theme
    const mapStyle = isDark
        ? "mapbox://styles/mapbox/dark-v11"
        : "mapbox://styles/mapbox/light-v11";

    // Initialize map
    useEffect(() => {
        if (!mapContainer.current || map.current) return;

        const defaultCenter: [number, number] = currentLocation
            ? [currentLocation.longitude, currentLocation.latitude]
            : destinationLat && destinationLng
                ? [destinationLng, destinationLat]
                : [78.9629, 20.5937]; // India center

        map.current = new mapboxgl.Map({
            container: mapContainer.current,
            style: mapStyle,
            center: defaultCenter,
            zoom: currentLocation ? 14 : 5,
            attributionControl: false,
        });

        map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

        map.current.on("load", () => {
            setMapLoaded(true);
        });

        return () => {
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

    // Create custom marker elements
    const createMarkerElement = useCallback((type: "origin" | "destination" | "vehicle", heading = 0) => {
        const el = document.createElement("div");
        el.className = "custom-marker";

        if (type === "origin") {
            el.innerHTML = `
                <div class="flex items-center justify-center w-8 h-8 bg-emerald-500 rounded-full shadow-lg border-2 border-white">
                    <svg class="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                    </svg>
                </div>
            `;
        } else if (type === "destination") {
            el.innerHTML = `
                <div class="flex items-center justify-center w-8 h-8 bg-red-500 rounded-full shadow-lg border-2 border-white">
                    <svg class="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                        <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                    </svg>
                </div>
            `;
        } else {
            el.innerHTML = `
                <div class="relative">
                    <div class="flex items-center justify-center w-10 h-10 bg-blue-600 rounded-full shadow-lg border-2 border-white" style="transform: rotate(${heading}deg)">
                        <svg class="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 24 24">
                            <path d="M18.92 6.01C18.72 5.42 18.16 5 17.5 5h-11c-.66 0-1.21.42-1.42 1.01L3 12v8c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h12v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-8l-2.08-5.99zM6.5 16c-.83 0-1.5-.67-1.5-1.5S5.67 13 6.5 13s1.5.67 1.5 1.5S7.33 16 6.5 16zm11 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zM5 11l1.5-4.5h11L19 11H5z"/>
                        </svg>
                    </div>
                    <div class="absolute -bottom-1 left-1/2 transform -translate-x-1/2 w-3 h-3 bg-blue-400 rounded-full animate-ping"></div>
                </div>
            `;
        }

        return el;
    }, []);

    // Add origin/destination markers when map loads
    useEffect(() => {
        if (!map.current || !mapLoaded) return;

        // Origin marker
        if (originLat && originLng) {
            if (originMarker.current) originMarker.current.remove();
            originMarker.current = new mapboxgl.Marker({ element: createMarkerElement("origin") })
                .setLngLat([originLng, originLat])
                .setPopup(new mapboxgl.Popup().setHTML(`<b>${originLabel}</b>`))
                .addTo(map.current);
        }

        // Destination marker
        if (destinationLat && destinationLng) {
            if (destMarker.current) destMarker.current.remove();
            destMarker.current = new mapboxgl.Marker({ element: createMarkerElement("destination") })
                .setLngLat([destinationLng, destinationLat])
                .setPopup(new mapboxgl.Popup().setHTML(`<b>${destinationLabel}</b>`))
                .addTo(map.current);
        }
    }, [mapLoaded, originLat, originLng, destinationLat, destinationLng, originLabel, destinationLabel, createMarkerElement]);

    // Fetch and draw route line when we have origin and destination
    useEffect(() => {
        const fetchRoute = async () => {
            if (!map.current || !mapLoaded) return;
            if (!originLat || !originLng || !destinationLat || !destinationLng) return;

            try {
                const accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN;
                if (!accessToken) return;

                // Build waypoints: origin -> current location (if exists) -> destination
                let coordinates = `${originLng},${originLat}`;
                if (currentLocation) {
                    coordinates += `;${currentLocation.longitude},${currentLocation.latitude}`;
                }
                coordinates += `;${destinationLng},${destinationLat}`;

                const response = await fetch(
                    `https://api.mapbox.com/directions/v5/mapbox/driving/${coordinates}?geometries=geojson&overview=full&access_token=${accessToken}`
                );

                if (!response.ok) return;

                const data = await response.json();
                if (data.routes && data.routes.length > 0) {
                    setRouteCoordinates(data.routes[0].geometry.coordinates);
                }
            } catch (error) {
                console.error('Failed to fetch route:', error);
            }
        };

        fetchRoute();
    }, [mapLoaded, originLat, originLng, destinationLat, destinationLng, currentLocation]);

    // Draw route line on map
    useEffect(() => {
        if (!map.current || !mapLoaded || !routeCoordinates) return;

        const sourceId = 'route-source';
        const layerId = 'route-layer';

        // Wait for style to be fully loaded
        const addRoute = () => {
            if (!map.current) return;

            // Remove existing source/layer if present
            if (map.current.getLayer(layerId)) {
                map.current.removeLayer(layerId);
            }
            if (map.current.getSource(sourceId)) {
                map.current.removeSource(sourceId);
            }

            // Add route source
            map.current.addSource(sourceId, {
                type: 'geojson',
                data: {
                    type: 'Feature',
                    properties: {},
                    geometry: {
                        type: 'LineString',
                        coordinates: routeCoordinates
                    }
                }
            });

            // Add route layer
            map.current.addLayer({
                id: layerId,
                type: 'line',
                source: sourceId,
                layout: {
                    'line-join': 'round',
                    'line-cap': 'round'
                },
                paint: {
                    'line-color': isDark ? '#60a5fa' : '#3b82f6',
                    'line-width': 4,
                    'line-opacity': 0.8
                }
            });
        };

        if (map.current.isStyleLoaded()) {
            addRoute();
        } else {
            map.current.once('style.load', addRoute);
        }
    }, [routeCoordinates, mapLoaded, isDark]);

    // Update vehicle marker when location changes
    useEffect(() => {
        if (!map.current || !mapLoaded || !currentLocation) return;

        const { latitude, longitude, heading } = currentLocation;

        if (vehicleMarker.current) {
            vehicleMarker.current.setLngLat([longitude, latitude]);
            // Update rotation if heading changed
            const el = vehicleMarker.current.getElement();
            const inner = el.querySelector(".bg-blue-600") as HTMLElement;
            if (inner) inner.style.transform = `rotate(${heading || 0}deg)`;
        } else {
            vehicleMarker.current = new mapboxgl.Marker({ element: createMarkerElement("vehicle", heading || 0) })
                .setLngLat([longitude, latitude])
                .setPopup(new mapboxgl.Popup().setHTML("<b>Current Location</b>"))
                .addTo(map.current);
        }

        // Pan to vehicle
        map.current.easeTo({
            center: [longitude, latitude],
            duration: 1000,
        });

        setIsLive(true);
    }, [currentLocation, mapLoaded, createMarkerElement]);

    // Fit bounds to show all markers
    const fitBounds = useCallback(() => {
        if (!map.current) return;

        const bounds = new mapboxgl.LngLatBounds();
        let hasPoints = false;

        if (currentLocation) {
            bounds.extend([currentLocation.longitude, currentLocation.latitude]);
            hasPoints = true;
        }
        if (originLat && originLng) {
            bounds.extend([originLng, originLat]);
            hasPoints = true;
        }
        if (destinationLat && destinationLng) {
            bounds.extend([destinationLng, destinationLat]);
            hasPoints = true;
        }

        if (hasPoints) {
            map.current.fitBounds(bounds, { padding: 60, maxZoom: 15 });
        }
    }, [currentLocation, originLat, originLng, destinationLat, destinationLng]);

    const hasLocation = currentLocation?.latitude && currentLocation?.longitude;
    const isDelivered = status === "Delivered";

    return (
        <div className={cn("rounded-xl border overflow-hidden", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200", className)}>
            {/* Header */}
            <div className={cn("px-4 py-3 border-b flex items-center justify-between", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                <div className="flex items-center gap-2">
                    <Satellite className={cn("w-4 h-4", isLive ? "text-green-500" : "text-gray-400")} />
                    <span className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>
                        Live Tracking
                    </span>
                    {isLive && (
                        <span className="flex items-center gap-1 text-xs text-green-500">
                            <span className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></span>
                            Live
                        </span>
                    )}
                </div>
                <Button variant="ghost" size="sm" onClick={fitBounds}>
                    <RefreshCw className="w-4 h-4" />
                </Button>
            </div>

            {/* Map Container */}
            <div className="relative h-64">
                {!mapLoaded && (
                    <div className="absolute inset-0 flex items-center justify-center bg-gray-100 dark:bg-gray-800 z-10">
                        <div className="animate-spin rounded-full h-8 w-8 border-2 border-blue-600 border-t-transparent"></div>
                    </div>
                )}
                {isDelivered && (
                    <div className={cn("absolute inset-0 flex flex-col items-center justify-center z-10", isDark ? "bg-emerald-900/20" : "bg-emerald-50")}>
                        <Truck className="w-12 h-12 mb-2 text-emerald-500" />
                        <p className={cn("text-sm font-medium", isDark ? "text-emerald-400" : "text-emerald-600")}>
                            Shipment Delivered!
                        </p>
                    </div>
                )}
                {/* Always show map - with awaiting badge if no live location */}
                <div ref={mapContainer} className="h-full w-full" />
                {!hasLocation && !isDelivered && mapLoaded && (
                    <div className={cn("absolute bottom-3 left-3 px-3 py-1.5 rounded-lg flex items-center gap-2 text-xs", isDark ? "bg-[#232629]/90 text-gray-400" : "bg-white/90 text-gray-500 border")}>
                        <Clock className="w-3 h-3" />
                        Awaiting live location update
                    </div>
                )}
            </div>

            {/* Info Footer */}
            {hasLocation && (
                <div className={cn("px-4 py-3 border-t flex items-center justify-between text-sm", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                    <div className="flex items-center gap-4">
                        {currentLocation.speed && (
                            <span className={cn("flex items-center gap-1", isDark ? "text-gray-400" : "text-gray-600")}>
                                <Navigation className="w-3 h-3" />
                                {Math.round(currentLocation.speed)} km/h
                            </span>
                        )}
                        {currentLocation.distanceRemaining && (
                            <span className={cn(isDark ? "text-gray-400" : "text-gray-600")}>
                                {currentLocation.distanceRemaining.toFixed(1)} km away
                            </span>
                        )}
                    </div>
                    {currentLocation.lastLocationAt && (
                        <span className={cn("flex items-center gap-1 text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                            <Clock className="w-3 h-3" />
                            {formatDistanceToNow(new Date(currentLocation.lastLocationAt), { addSuffix: true })}
                        </span>
                    )}
                </div>
            )}
        </div>
    );
}

export default MapboxLiveMap;
