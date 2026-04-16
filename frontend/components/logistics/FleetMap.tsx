"use client";

import React, { useEffect, useRef, useState } from "react";
import mapboxgl from "mapbox-gl";
import "mapbox-gl/dist/mapbox-gl.css";

// Mapbox access token
mapboxgl.accessToken = process.env.NEXT_PUBLIC_MAPBOX_ACCESS_TOKEN || "";

interface Driver {
    id: string;
    name: string;
    phone: string;
    status: string;
    vehicleType: string;
    vehicleNumber?: string;
    currentLat?: number;
    currentLng?: number;
}

interface FleetMapProps {
    drivers: Driver[];
    selectedDriver: Driver | null;
    onSelectDriver: (driver: Driver) => void;
    isDark?: boolean;
}

// Status colors for markers
const getStatusColor = (status: string): string => {
    const colors: Record<string, string> = {
        Available: "#22c55e",    // green
        OnDelivery: "#3b82f6",   // blue
        Returning: "#a855f7",    // purple
        OnBreak: "#eab308",      // yellow
        Offline: "#9ca3af",      // gray
    };
    return colors[status] || "#9ca3af";
};

// Vehicle icon based on type
const getVehicleEmoji = (vehicleType: string): string => {
    const icons: Record<string, string> = {
        Bike: "🏍️",
        Scooter: "🛵",
        ThreeWheeler: "🛺",
        Van: "🚐",
        Truck: "🚛",
        Tempo: "🚚",
    };
    return icons[vehicleType] || "🚗";
};

export default function FleetMap({ drivers, selectedDriver, onSelectDriver, isDark = false }: FleetMapProps) {
    const mapContainer = useRef<HTMLDivElement>(null);
    const map = useRef<mapboxgl.Map | null>(null);
    const markersRef = useRef<Map<string, mapboxgl.Marker>>(new Map());

    // Initialize map
    useEffect(() => {
        if (!mapContainer.current || map.current) return;

        // Default center: India
        const defaultCenter: [number, number] = [78.9629, 20.5937];

        map.current = new mapboxgl.Map({
            container: mapContainer.current,
            style: isDark
                ? "mapbox://styles/mapbox/dark-v11"
                : "mapbox://styles/mapbox/light-v11",
            center: defaultCenter,
            zoom: 5,
        });

        map.current.addControl(new mapboxgl.NavigationControl(), "top-right");

        return () => {
            if (map.current) {
                map.current.remove();
                map.current = null;
            }
        };
    }, [isDark]);

    // Update markers when drivers change
    useEffect(() => {
        if (!map.current) return;

        // Track which drivers are still present
        const currentDriverIds = new Set(drivers.map((d) => d.id));

        // Remove markers for drivers no longer in list
        markersRef.current.forEach((marker, driverId) => {
            if (!currentDriverIds.has(driverId)) {
                marker.remove();
                markersRef.current.delete(driverId);
            }
        });

        // Add/update markers for each driver
        drivers.forEach((driver) => {
            if (!driver.currentLat || !driver.currentLng) return;

            const existingMarker = markersRef.current.get(driver.id);

            if (existingMarker) {
                // Update position
                existingMarker.setLngLat([driver.currentLng, driver.currentLat]);
            } else {
                // Create custom marker element
                const el = document.createElement("div");
                el.className = "fleet-marker";
                el.style.cssText = `
                    width: 40px;
                    height: 40px;
                    background: ${getStatusColor(driver.status)};
                    border-radius: 50%;
                    border: 3px solid white;
                    box-shadow: 0 2px 8px rgba(0,0,0,0.3);
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 18px;
                    cursor: pointer;
                    transition: transform 0.2s;
                `;
                el.innerHTML = getVehicleEmoji(driver.vehicleType);

                el.addEventListener("mouseenter", () => {
                    el.style.transform = "scale(1.2)";
                });
                el.addEventListener("mouseleave", () => {
                    el.style.transform = "scale(1)";
                });

                // Create popup
                const popup = new mapboxgl.Popup({ offset: 25, closeButton: false })
                    .setHTML(`
                        <div style="padding: 8px; min-width: 150px;">
                            <p style="font-weight: 600; margin: 0 0 4px 0;">${driver.name}</p>
                            <p style="font-size: 12px; color: #666; margin: 0;">
                                ${driver.vehicleType} ${driver.vehicleNumber ? `• ${driver.vehicleNumber}` : ""}
                            </p>
                            <p style="font-size: 12px; margin: 4px 0 0 0;">
                                <span style="display: inline-block; width: 8px; height: 8px; border-radius: 50%; background: ${getStatusColor(driver.status)}; margin-right: 4px;"></span>
                                ${driver.status}
                            </p>
                        </div>
                    `);

                const marker = new mapboxgl.Marker({ element: el })
                    .setLngLat([driver.currentLng, driver.currentLat])
                    .setPopup(popup)
                    .addTo(map.current!);

                el.addEventListener("click", () => {
                    onSelectDriver(driver);
                });

                markersRef.current.set(driver.id, marker);
            }
        });

        // Fit bounds to show all drivers
        if (drivers.length > 0) {
            const bounds = new mapboxgl.LngLatBounds();
            drivers.forEach((driver) => {
                if (driver.currentLat && driver.currentLng) {
                    bounds.extend([driver.currentLng, driver.currentLat]);
                }
            });

            if (!bounds.isEmpty()) {
                map.current.fitBounds(bounds, {
                    padding: 50,
                    maxZoom: 14,
                });
            }
        }
    }, [drivers, onSelectDriver]);

    // Pan to selected driver
    useEffect(() => {
        if (!map.current || !selectedDriver?.currentLat || !selectedDriver?.currentLng) return;

        map.current.flyTo({
            center: [selectedDriver.currentLng, selectedDriver.currentLat],
            zoom: 15,
            duration: 1000,
        });

        // Open popup
        const marker = markersRef.current.get(selectedDriver.id);
        if (marker) {
            marker.togglePopup();
        }
    }, [selectedDriver]);

    return (
        <div ref={mapContainer} className="h-[600px] w-full rounded-lg" />
    );
}
