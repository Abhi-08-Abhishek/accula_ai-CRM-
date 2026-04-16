// src/services/logistics/LocationTrackingService.js
// Service for real-time GPS location tracking of shipments

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { broadcastLocationUpdate, broadcastToLogisticsRoom } from "./logisticsSocketService.js";

const logger = createLogger("LocationTrackingService");

/**
 * Update shipment's current location
 * @param {string} shipmentId - Shipment ID
 * @param {object} locationData - GPS location data
 * @returns {object} Updated shipment
 */
export async function updateShipmentLocation(shipmentId, locationData) {
    const {
        latitude,
        longitude,
        heading,
        speed,
        altitude,
        accuracy,
        deviceId,
        battery,
        source = "Driver",
        address,
        city,
        state,
    } = locationData;

    try {
        // Create location history record
        const location = await prisma.shipmentLocation.create({
            data: {
                shipmentId,
                latitude,
                longitude,
                heading,
                speed,
                altitude,
                accuracy,
                deviceId,
                battery,
                source,
                address,
                city,
                state,
            },
        });

        // Update current position on shipment
        const shipment = await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                currentLat: latitude,
                currentLng: longitude,
                currentHeading: heading,
                currentSpeed: speed,
                lastLocationAt: new Date(),
                isLiveTracking: true,
            },
            include: {
                carrier: { select: { name: true } },
                customer: { select: { id: true, name: true } },
            },
        });

        // Broadcast location update via Socket.IO
        broadcastLocationUpdate(shipmentId, {
            latitude,
            longitude,
            heading,
            speed,
            shipmentNumber: shipment.shipmentNumber,
            status: shipment.status,
        });

        // Also broadcast to company logistics room for map view
        broadcastToLogisticsRoom(shipment.companyId, "shipment:locationUpdate", {
            shipmentId,
            shipmentNumber: shipment.shipmentNumber,
            latitude,
            longitude,
            heading,
            speed,
            status: shipment.status,
        });

        // Check geofencing for auto status updates
        await checkGeofenceStatus(shipment, latitude, longitude);

        logger.info(`Location updated for shipment ${shipment.shipmentNumber}`);

        return { shipment, location };
    } catch (error) {
        logger.error("Error updating location:", error);
        throw error;
    }
}

/**
 * Get location history for a shipment
 * @param {string} shipmentId - Shipment ID
 * @param {object} options - Query options
 * @returns {array} Location history
 */
export async function getLocationHistory(shipmentId, options = {}) {
    const { limit = 100, since } = options;

    const where = { shipmentId };
    if (since) {
        where.recordedAt = { gte: new Date(since) };
    }

    return prisma.shipmentLocation.findMany({
        where,
        orderBy: { recordedAt: "desc" },
        take: limit,
    });
}

/**
 * Get current location for multiple shipments
 * @param {array} shipmentIds - Array of shipment IDs
 * @returns {array} Shipments with current location
 */
export async function getCurrentLocations(shipmentIds) {
    return prisma.shipment.findMany({
        where: {
            id: { in: shipmentIds },
            currentLat: { not: null },
        },
        select: {
            id: true,
            shipmentNumber: true,
            status: true,
            currentLat: true,
            currentLng: true,
            currentHeading: true,
            currentSpeed: true,
            lastLocationAt: true,
            isLiveTracking: true,
            estimatedDelivery: true,
            destLat: true,
            destLng: true,
            destCity: true,
            carrier: { select: { name: true } },
        },
    });
}

/**
 * Check if shipment has arrived at origin or destination (geofencing)
 */
async function checkGeofenceStatus(shipment, lat, lng) {
    const radius = shipment.geofenceRadius || 500; // meters

    // Check arrival at destination
    if (shipment.destLat && shipment.destLng && !shipment.arrivedAtDest) {
        const distToDest = calculateDistance(
            lat,
            lng,
            shipment.destLat,
            shipment.destLng
        );

        if (distToDest <= radius) {
            await prisma.shipment.update({
                where: { id: shipment.id },
                data: { arrivedAtDest: true },
            });

            // Create geofence event
            await prisma.shipmentEvent.create({
                data: {
                    shipmentId: shipment.id,
                    eventType: "LocationUpdate",
                    status: "ReachedHub",
                    description: "Arrived at delivery location",
                    city: shipment.destCity,
                    createdByType: "System",
                },
            });

            logger.info(`Shipment ${shipment.shipmentNumber} arrived at destination`);
        }
    }

    // Check arrival at origin
    if (shipment.originLat && shipment.originLng && !shipment.arrivedAtOrigin) {
        const distToOrigin = calculateDistance(
            lat,
            lng,
            shipment.originLat,
            shipment.originLng
        );

        if (distToOrigin <= radius) {
            await prisma.shipment.update({
                where: { id: shipment.id },
                data: { arrivedAtOrigin: true },
            });

            logger.info(`Shipment ${shipment.shipmentNumber} arrived at origin`);
        }
    }
}

/**
 * Calculate distance between two coordinates in meters (Haversine formula)
 */
function calculateDistance(lat1, lon1, lat2, lon2) {
    const R = 6371e3; // Earth radius in meters
    const φ1 = (lat1 * Math.PI) / 180;
    const φ2 = (lat2 * Math.PI) / 180;
    const Δφ = ((lat2 - lat1) * Math.PI) / 180;
    const Δλ = ((lon2 - lon1) * Math.PI) / 180;

    const a =
        Math.sin(Δφ / 2) * Math.sin(Δφ / 2) +
        Math.cos(φ1) * Math.cos(φ2) * Math.sin(Δλ / 2) * Math.sin(Δλ / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

    return R * c; // Distance in meters
}

/**
 * Calculate remaining distance to destination
 */
export async function updateDistanceRemaining(shipmentId) {
    const shipment = await prisma.shipment.findUnique({
        where: { id: shipmentId },
        select: {
            currentLat: true,
            currentLng: true,
            destLat: true,
            destLng: true,
        },
    });

    if (
        shipment?.currentLat &&
        shipment?.currentLng &&
        shipment?.destLat &&
        shipment?.destLng
    ) {
        const distance =
            calculateDistance(
                shipment.currentLat,
                shipment.currentLng,
                shipment.destLat,
                shipment.destLng
            ) / 1000; // Convert to km

        await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                distanceRemaining: Math.round(distance * 100) / 100,
                etaUpdatedAt: new Date(),
            },
        });

        return distance;
    }

    return null;
}

/**
 * Stop live tracking for a shipment
 */
export async function stopLiveTracking(shipmentId) {
    return prisma.shipment.update({
        where: { id: shipmentId },
        data: { isLiveTracking: false },
    });
}

export default {
    updateShipmentLocation,
    getLocationHistory,
    getCurrentLocations,
    updateDistanceRemaining,
    stopLiveTracking,
    calculateDistance,
};
