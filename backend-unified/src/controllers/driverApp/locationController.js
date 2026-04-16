import prisma from "../../utils/prisma.js";
import { successResponse, errorResponse } from "../../utils/response.js";

/**
 * Driver App Location Controller
 * Handles GPS location updates and sharing
 */

// Update driver location
export const updateLocation = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const {
            latitude,
            longitude,
            accuracy,
            heading,
            speed,
            altitude,
            battery,
            isBackground,
        } = req.body;

        if (!latitude || !longitude) {
            return errorResponse(res, "Latitude and longitude are required", 400);
        }

        // Update driver location
        await prisma.driver.update({
            where: { id: driverId },
            data: {
                currentLat: latitude,
                currentLng: longitude,
                currentHeading: heading,
                currentSpeed: speed,
                lastLocationAt: new Date(),
                batteryLevel: battery,
                isLiveSharing: true,
            },
        });

        // Store location history
        await prisma.driverLocation.create({
            data: {
                driverId,
                latitude,
                longitude,
                accuracy,
                heading,
                speed,
                altitude,
                battery,
                source: isBackground ? "background" : "foreground",
            },
        });

        // Update active shipments with driver's location
        await prisma.shipment.updateMany({
            where: {
                driverId,
                isLiveTracking: true,
                status: { in: ["InTransit", "OutForDelivery"] },
            },
            data: {
                currentLat: latitude,
                currentLng: longitude,
                currentHeading: heading,
                currentSpeed: speed,
                lastLocationAt: new Date(),
            },
        });

        return successResponse(res, { received: true }, "Location updated");
    } catch (error) {
        console.error("Update location error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Batch update locations (for offline sync)
export const batchUpdateLocations = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { locations } = req.body;

        if (!locations || !Array.isArray(locations) || locations.length === 0) {
            return errorResponse(res, "Locations array is required", 400);
        }

        // Insert all locations
        const created = await prisma.driverLocation.createMany({
            data: locations.map((loc) => ({
                driverId,
                latitude: loc.latitude,
                longitude: loc.longitude,
                accuracy: loc.accuracy,
                heading: loc.heading,
                speed: loc.speed,
                altitude: loc.altitude,
                battery: loc.battery,
                source: "batch",
                recordedAt: loc.timestamp ? new Date(loc.timestamp) : new Date(),
            })),
        });

        // Update driver with latest location
        const latest = locations[locations.length - 1];
        await prisma.driver.update({
            where: { id: driverId },
            data: {
                currentLat: latest.latitude,
                currentLng: latest.longitude,
                lastLocationAt: new Date(),
            },
        });

        return successResponse(
            res,
            { processed: created.count },
            `${created.count} locations synced`
        );
    } catch (error) {
        console.error("Batch update error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Toggle location sharing
export const toggleSharing = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { enabled } = req.body;

        const driver = await prisma.driver.update({
            where: { id: driverId },
            data: {
                isLiveSharing: enabled === true,
                ...(enabled === false && { status: "Available" }),
            },
        });

        // Stop tracking on all shipments if disabled
        if (!enabled) {
            await prisma.shipment.updateMany({
                where: { driverId, isLiveTracking: true },
                data: { isLiveTracking: false },
            });
        }

        return successResponse(
            res,
            { sharing: driver.isLiveSharing },
            `Location sharing ${enabled ? "enabled" : "disabled"}`
        );
    } catch (error) {
        console.error("Toggle sharing error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get location history
export const getLocationHistory = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { date, limit = 100 } = req.query;

        const where = { driverId };

        if (date) {
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            where.recordedAt = { gte: startOfDay, lte: endOfDay };
        }

        const locations = await prisma.driverLocation.findMany({
            where,
            orderBy: { recordedAt: "desc" },
            take: parseInt(limit),
        });

        return successResponse(res, locations, "Location history fetched");
    } catch (error) {
        console.error("Get location history error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Report arrived at destination
export const reportArrival = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { shipmentId, type, latitude, longitude } = req.body;

        if (!shipmentId) {
            return errorResponse(res, "Shipment ID is required", 400);
        }

        const shipment = await prisma.shipment.findFirst({
            where: { id: shipmentId, driverId },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        const field = type === "pickup" ? "arrivedAtOrigin" : "arrivedAtDest";

        await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                [field]: true,
                ...(latitude && longitude && {
                    currentLat: latitude,
                    currentLng: longitude,
                    lastLocationAt: new Date(),
                }),
            },
        });

        // Log event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId,
                eventType: "driver",
                status: type === "pickup" ? "ArrivedAtPickup" : "ArrivedAtDelivery",
                description: `Driver arrived at ${type} location`,
                createdByType: "Driver",
                ...(latitude && longitude && { location: `${latitude}, ${longitude}` }),
            },
        });

        return successResponse(res, null, `Arrived at ${type} reported`);
    } catch (error) {
        console.error("Report arrival error:", error);
        return errorResponse(res, error.message, 500);
    }
};

export default {
    updateLocation,
    batchUpdateLocations,
    toggleSharing,
    getLocationHistory,
    reportArrival,
};
