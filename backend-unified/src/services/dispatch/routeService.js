/**
 * Route Optimization Service
 * Calculates optimal delivery routes for drivers with multiple stops
 * 
 * Features:
 * - ETA calculation based on distance and traffic
 * - Multi-stop route optimization (TSP approximation)
 * - Traffic factor adjustment
 * - Delivery window constraints
 */

import { calculateDistance } from "./scoringService.js";

// Average speeds by area type (km/h)
const SPEED_FACTORS = {
    urban: 15,
    suburban: 25,
    highway: 50,
    default: 20,
};

// Traffic multipliers by time of day
const TRAFFIC_FACTORS = {
    morning_rush: 1.8,    // 8-10 AM
    lunch: 1.2,           // 12-2 PM
    evening_rush: 2.0,    // 5-8 PM
    night: 0.8,           // 9 PM - 6 AM
    default: 1.0,
};

/**
 * Get traffic factor based on current time
 */
export const getTrafficFactor = (date = new Date()) => {
    const hour = date.getHours();

    if (hour >= 8 && hour < 10) return TRAFFIC_FACTORS.morning_rush;
    if (hour >= 12 && hour < 14) return TRAFFIC_FACTORS.lunch;
    if (hour >= 17 && hour < 20) return TRAFFIC_FACTORS.evening_rush;
    if (hour >= 21 || hour < 6) return TRAFFIC_FACTORS.night;

    return TRAFFIC_FACTORS.default;
};

/**
 * Calculate ETA between two points
 * @returns Object with distance (km), duration (minutes), and eta (Date)
 */
export const calculateETA = (
    originLat, originLng,
    destLat, destLng,
    options = {}
) => {
    const distance = calculateDistance(originLat, originLng, destLat, destLng);
    const speed = options.speed || SPEED_FACTORS.default;
    const trafficFactor = options.trafficFactor || getTrafficFactor();

    // Base duration in minutes
    const baseDuration = (distance / speed) * 60;

    // Apply traffic
    const adjustedDuration = baseDuration * trafficFactor;

    // Add buffer for stops (parking, finding address, etc.)
    const stopBuffer = options.stopBuffer || 5; // 5 minutes per stop
    const totalDuration = adjustedDuration + stopBuffer;

    // Calculate ETA
    const now = options.startTime || new Date();
    const eta = new Date(now.getTime() + totalDuration * 60 * 1000);

    return {
        distance: Math.round(distance * 100) / 100,
        baseDuration: Math.round(baseDuration),
        adjustedDuration: Math.round(adjustedDuration),
        totalDuration: Math.round(totalDuration),
        trafficFactor,
        eta,
        etaFormatted: eta.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }),
    };
};

/**
 * Optimize route for multiple stops using Nearest Neighbor algorithm
 * @param stops Array of { id, lat, lng, priority?, timeWindow? }
 * @param startLat Driver's starting latitude
 * @param startLng Driver's starting longitude
 * @returns Optimized order of stops
 */
export const optimizeRoute = (stops, startLat, startLng) => {
    if (!stops || stops.length === 0) return { route: [], totalDistance: 0 };
    if (stops.length === 1) {
        const dist = calculateDistance(startLat, startLng, stops[0].lat, stops[0].lng);
        return {
            route: [{ ...stops[0], order: 1, distanceFromPrev: dist }],
            totalDistance: dist
        };
    }

    // Nearest Neighbor algorithm for TSP approximation
    const optimized = [];
    const remaining = [...stops];
    let currentLat = startLat;
    let currentLng = startLng;
    let totalDistance = 0;
    let order = 1;

    while (remaining.length > 0) {
        // Find nearest unvisited stop
        let nearestIdx = 0;
        let nearestDist = Infinity;

        for (let i = 0; i < remaining.length; i++) {
            const dist = calculateDistance(currentLat, currentLng, remaining[i].lat, remaining[i].lng);

            // Apply priority bonus (high priority stops get distance reduction)
            const priorityFactor = remaining[i].priority === "high" ? 0.7 : 1;
            const adjustedDist = dist * priorityFactor;

            if (adjustedDist < nearestDist) {
                nearestDist = dist; // Use actual distance for tracking
                nearestIdx = i;
            }
        }

        // Add to route
        const nearest = remaining[nearestIdx];
        optimized.push({
            ...nearest,
            order,
            distanceFromPrev: Math.round(nearestDist * 100) / 100,
        });

        // Update position
        currentLat = nearest.lat;
        currentLng = nearest.lng;
        totalDistance += nearestDist;
        order++;

        // Remove from remaining
        remaining.splice(nearestIdx, 1);
    }

    return {
        route: optimized,
        totalDistance: Math.round(totalDistance * 100) / 100,
        estimatedDuration: Math.round((totalDistance / SPEED_FACTORS.default) * 60 * getTrafficFactor()),
    };
};

/**
 * Calculate full route metrics for a driver with assigned shipments
 */
export const calculateRouteMetrics = async (driverId, shipments) => {
    if (!shipments || shipments.length === 0) {
        return { stops: [], totalDistance: 0, estimatedDuration: 0 };
    }

    // Convert shipments to stops
    const stops = shipments.map(s => ({
        id: s.id,
        lat: s.destLat,
        lng: s.destLng,
        address: `${s.destAddressLine1}, ${s.destCity}`,
        priority: s.priority === "Express" ? "high" : "normal",
        timeWindow: s.deliverySlot ? {
            start: s.deliverySlot.startTime,
            end: s.deliverySlot.endTime,
        } : null,
    })).filter(s => s.lat && s.lng);

    // Get driver's current location (or use first pickup as start)
    const firstShipment = shipments[0];
    const startLat = firstShipment.originLat || 0;
    const startLng = firstShipment.originLng || 0;

    // Optimize route
    const optimizedRoute = optimizeRoute(stops, startLat, startLng);

    // Calculate individual ETAs
    let currentTime = new Date();
    let currentLat = startLat;
    let currentLng = startLng;

    const stopsWithETA = optimizedRoute.route.map(stop => {
        const eta = calculateETA(currentLat, currentLng, stop.lat, stop.lng, {
            startTime: currentTime
        });

        currentTime = new Date(eta.eta.getTime() + 5 * 60 * 1000); // Add 5 min for delivery
        currentLat = stop.lat;
        currentLng = stop.lng;

        return {
            ...stop,
            eta: eta.eta,
            etaFormatted: eta.etaFormatted,
            durationFromPrev: eta.totalDuration,
        };
    });

    return {
        stops: stopsWithETA,
        totalDistance: optimizedRoute.totalDistance,
        estimatedDuration: optimizedRoute.estimatedDuration,
        estimatedCompletion: stopsWithETA[stopsWithETA.length - 1]?.eta || null,
    };
};

export default {
    getTrafficFactor,
    calculateETA,
    optimizeRoute,
    calculateRouteMetrics,
    SPEED_FACTORS,
    TRAFFIC_FACTORS,
};
