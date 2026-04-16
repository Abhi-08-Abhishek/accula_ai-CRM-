// src/controllers/logistics/locationController.js
// Controller for real-time location tracking endpoints

import LocationTrackingService from "../../services/logistics/LocationTrackingService.js";
import prisma from "../../utils/prisma.js";

/**
 * Update shipment location (from driver app or webhook)
 * POST /api/v1/logistics/shipments/:id/location
 */
export async function updateLocation(req, res) {
    try {
        const { id } = req.params;
        const companyId = req.auth?.companyId;

        // Verify shipment belongs to company
        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
        });

        if (!shipment) {
            return res.status(404).json({
                success: false,
                message: "Shipment not found",
            });
        }

        const result = await LocationTrackingService.updateShipmentLocation(
            id,
            req.body
        );

        return res.json({
            success: true,
            message: "Location updated",
            data: result,
        });
    } catch (error) {
        console.error("Error updating location:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update location",
            error: error.message,
        });
    }
}

/**
 * Get location history for a shipment
 * GET /api/v1/logistics/shipments/:id/locations
 */
export async function getLocationHistory(req, res) {
    try {
        const { id } = req.params;
        const { limit, since } = req.query;
        const companyId = req.auth?.companyId;

        // Verify shipment belongs to company
        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
        });

        if (!shipment) {
            return res.status(404).json({
                success: false,
                message: "Shipment not found",
            });
        }

        const locations = await LocationTrackingService.getLocationHistory(id, {
            limit: parseInt(limit) || 100,
            since,
        });

        return res.json({
            success: true,
            data: locations,
        });
    } catch (error) {
        console.error("Error fetching location history:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch location history",
            error: error.message,
        });
    }
}

/**
 * Get current locations for multiple shipments (for map view)
 * GET /api/v1/logistics/shipments/locations
 */
export async function getCurrentLocations(req, res) {
    try {
        const companyId = req.auth?.companyId;
        const { status, limit } = req.query;

        // Get active shipments with location data
        const where = {
            companyId,
            currentLat: { not: null },
        };

        if (status) {
            where.status = status;
        }

        const shipments = await prisma.shipment.findMany({
            where,
            select: {
                id: true,
                shipmentNumber: true,
                status: true,
                type: true,
                currentLat: true,
                currentLng: true,
                currentHeading: true,
                currentSpeed: true,
                lastLocationAt: true,
                isLiveTracking: true,
                estimatedDelivery: true,
                distanceRemaining: true,
                destLat: true,
                destLng: true,
                destCity: true,
                destState: true,
                originCity: true,
                originState: true,
                carrier: { select: { name: true, code: true } },
                customer: { select: { name: true } },
            },
            take: parseInt(limit) || 50,
            orderBy: { lastLocationAt: "desc" },
        });

        return res.json({
            success: true,
            data: shipments,
            count: shipments.length,
        });
    } catch (error) {
        console.error("Error fetching current locations:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch current locations",
            error: error.message,
        });
    }
}

/**
 * Stop live tracking for a shipment
 * POST /api/v1/logistics/shipments/:id/stop-tracking
 */
export async function stopTracking(req, res) {
    try {
        const { id } = req.params;
        const companyId = req.auth?.companyId;

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
        });

        if (!shipment) {
            return res.status(404).json({
                success: false,
                message: "Shipment not found",
            });
        }

        await LocationTrackingService.stopLiveTracking(id);

        return res.json({
            success: true,
            message: "Live tracking stopped",
        });
    } catch (error) {
        console.error("Error stopping tracking:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to stop tracking",
            error: error.message,
        });
    }
}

export default {
    updateLocation,
    getLocationHistory,
    getCurrentLocations,
    stopTracking,
};
