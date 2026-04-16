/**
 * Driver Scoring Service
 * Calculates driver suitability scores for shipment assignment
 * 
 * Factors considered:
 * - Distance from pickup location
 * - Current load capacity
 * - Driver rating & performance
 * - Shift availability
 * - Vehicle type match
 * - Recent delivery count
 */

import prisma from "../../utils/prisma.js";

// Weight configuration for scoring factors
const WEIGHTS = {
    distance: 0.30,        // Closer = better
    capacity: 0.20,        // More capacity = better
    rating: 0.15,          // Higher rating = better
    onTimeRate: 0.15,      // Better on-time rate = better
    workload: 0.10,        // Less current workload = better
    vehicleMatch: 0.10,    // Vehicle type match = bonus
};

/**
 * Calculate distance between two coordinates using Haversine formula
 */
export const calculateDistance = (lat1, lng1, lat2, lng2) => {
    const R = 6371; // Earth's radius in km
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLng = (lng2 - lng1) * Math.PI / 180;
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) *
        Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

/**
 * Score a single driver for a shipment
 * @returns Score between 0-100
 */
export const scoreDriver = (driver, shipment, preferences = {}) => {
    let score = 0;
    const details = {};

    // 1. Distance Score (0-100, closer is better)
    if (driver.currentLat && driver.currentLng && shipment.originLat && shipment.originLng) {
        const distance = calculateDistance(
            driver.currentLat, driver.currentLng,
            shipment.originLat, shipment.originLng
        );
        // Max 10km radius, beyond that score decreases
        const maxDistance = preferences.maxDistanceKm || 10;
        const distanceScore = Math.max(0, 100 - (distance / maxDistance) * 100);
        score += distanceScore * WEIGHTS.distance;
        details.distance = { km: distance.toFixed(2), score: distanceScore.toFixed(0) };
    } else {
        // No location data - neutral score
        score += 50 * WEIGHTS.distance;
        details.distance = { km: "N/A", score: 50 };
    }

    // 2. Capacity Score (0-100, more available capacity is better)
    const maxCapacity = driver.maxCapacity || 50;
    const currentLoad = driver.currentLoad || 0;
    const availableCapacity = maxCapacity - currentLoad;
    const requiredWeight = shipment.chargeableWeight || shipment.declaredWeight || 1;

    if (availableCapacity >= requiredWeight) {
        const capacityScore = (availableCapacity / maxCapacity) * 100;
        score += capacityScore * WEIGHTS.capacity;
        details.capacity = { available: availableCapacity, score: capacityScore.toFixed(0) };
    } else {
        // Cannot carry - zero score
        details.capacity = { available: availableCapacity, score: 0, disqualified: true };
        return { score: 0, details, disqualified: "Insufficient capacity" };
    }

    // 3. Rating Score (0-100)
    const rating = driver.rating || 3.5;
    const ratingScore = (rating / 5) * 100;
    score += ratingScore * WEIGHTS.rating;
    details.rating = { value: rating, score: ratingScore.toFixed(0) };

    // 4. On-Time Rate Score (0-100)
    const onTimeRate = driver.onTimeRate || 0.85;
    const onTimeScore = onTimeRate * 100;
    score += onTimeScore * WEIGHTS.onTimeRate;
    details.onTimeRate = { value: (onTimeRate * 100).toFixed(0) + "%", score: onTimeScore.toFixed(0) };

    // 5. Workload Score (0-100, less current deliveries = better)
    const maxDailyDeliveries = 15;
    const currentDeliveries = driver._count?.shipments || 0;
    const workloadScore = Math.max(0, 100 - (currentDeliveries / maxDailyDeliveries) * 100);
    score += workloadScore * WEIGHTS.workload;
    details.workload = { current: currentDeliveries, score: workloadScore.toFixed(0) };

    // 6. Vehicle Match Score (bonus for matching vehicle type)
    let vehicleScore = 50; // Default neutral
    if (preferences.preferredVehicleType) {
        if (driver.vehicleType === preferences.preferredVehicleType) {
            vehicleScore = 100;
        } else {
            vehicleScore = 30;
        }
    } else {
        // Auto-match based on weight
        const weight = shipment.chargeableWeight || 0;
        if (weight <= 5 && ["Bike", "Scooter"].includes(driver.vehicleType)) {
            vehicleScore = 100;
        } else if (weight <= 50 && ["ThreeWheeler", "Van"].includes(driver.vehicleType)) {
            vehicleScore = 100;
        } else if (weight > 50 && ["Truck", "Tempo"].includes(driver.vehicleType)) {
            vehicleScore = 100;
        }
    }
    score += vehicleScore * WEIGHTS.vehicleMatch;
    details.vehicleMatch = { type: driver.vehicleType, score: vehicleScore };

    return {
        driverId: driver.id,
        driverName: driver.name,
        driverPhone: driver.phone,
        vehicleType: driver.vehicleType,
        vehicleNumber: driver.vehicleNumber,
        score: Math.round(score),
        details,
    };
};

/**
 * Score all available drivers for a shipment
 * @returns Sorted array of driver scores (highest first)
 */
export const scoreAllDrivers = async (shipment, options = {}) => {
    const { companyId } = shipment;

    // Get available drivers
    const drivers = await prisma.driver.findMany({
        where: {
            companyId,
            isActive: true,
            status: options.includeReturning
                ? { in: ["Available", "Returning"] }
                : "Available",
        },
        include: {
            _count: {
                select: {
                    shipments: {
                        where: {
                            status: { notIn: ["Delivered", "Cancelled", "Failed"] },
                        },
                    },
                },
            },
        },
    });

    if (drivers.length === 0) {
        return { drivers: [], message: "No available drivers found" };
    }

    // Score each driver
    const scoredDrivers = drivers
        .map(driver => scoreDriver(driver, shipment, options))
        .filter(result => !result.disqualified)
        .sort((a, b) => b.score - a.score);

    return {
        drivers: scoredDrivers,
        total: scoredDrivers.length,
        bestMatch: scoredDrivers[0] || null,
    };
};

export default {
    calculateDistance,
    scoreDriver,
    scoreAllDrivers,
    WEIGHTS,
};
