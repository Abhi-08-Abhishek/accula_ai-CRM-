import prisma from "../../utils/prisma.js";
import { successResponse, errorResponse } from "../../utils/response.js";
import {
    autoAssignShipment,
    batchDispatch,
    getDispatchQueue,
    getDriverRoute,
    reassignShipment,
    scoreAllDrivers,
    calculateETA,
} from "../../services/dispatch/index.js";

/**
 * Dispatch Controller
 * API endpoints for auto-dispatch functionality
 */

// Get dispatch queue (pending shipments without drivers)
export const getQueue = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { status, priority, limit } = req.query;

        const queue = await getDispatchQueue(companyId, {
            status,
            priority,
            limit: parseInt(limit) || 50,
        });

        return successResponse(res, queue, "Dispatch queue fetched");
    } catch (error) {
        console.error("Get dispatch queue error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Auto-assign a single shipment
export const autoAssign = async (req, res) => {
    try {
        const { shipmentId } = req.params;
        const options = req.body || {};

        const result = await autoAssignShipment(shipmentId, options);

        if (result.success) {
            return successResponse(res, result, "Driver assigned successfully");
        } else {
            return errorResponse(res, result.message, 400);
        }
    } catch (error) {
        console.error("Auto-assign error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Batch dispatch multiple shipments
export const batchAssign = async (req, res) => {
    try {
        const { shipmentIds, options } = req.body;

        if (!shipmentIds || !Array.isArray(shipmentIds) || shipmentIds.length === 0) {
            return errorResponse(res, "shipmentIds array is required", 400);
        }

        const result = await batchDispatch(shipmentIds, options || {});

        return successResponse(res, result, `Batch dispatch completed: ${result.summary.assigned}/${result.summary.total} assigned`);
    } catch (error) {
        console.error("Batch assign error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get driver scores for a shipment
export const getDriverScores = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { shipmentId } = req.params;

        const shipment = await prisma.shipment.findFirst({
            where: { id: shipmentId, companyId },
            include: { deliverySlot: true },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        const scores = await scoreAllDrivers(shipment, { includeReturning: true });

        return successResponse(res, scores, "Driver scores calculated");
    } catch (error) {
        console.error("Get driver scores error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get optimized route for a driver
export const getRoute = async (req, res) => {
    try {
        const { driverId } = req.params;

        const route = await getDriverRoute(driverId);

        return successResponse(res, route, "Driver route calculated");
    } catch (error) {
        console.error("Get route error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Calculate ETA for a delivery
export const getETA = async (req, res) => {
    try {
        const { originLat, originLng, destLat, destLng } = req.query;

        if (!originLat || !originLng || !destLat || !destLng) {
            return errorResponse(res, "Origin and destination coordinates are required", 400);
        }

        const eta = calculateETA(
            parseFloat(originLat),
            parseFloat(originLng),
            parseFloat(destLat),
            parseFloat(destLng)
        );

        return successResponse(res, eta, "ETA calculated");
    } catch (error) {
        console.error("Get ETA error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Reassign shipment to different driver
export const reassign = async (req, res) => {
    try {
        const { shipmentId } = req.params;
        const { driverId, reason } = req.body;

        if (!driverId) {
            return errorResponse(res, "driverId is required", 400);
        }

        const result = await reassignShipment(shipmentId, driverId, reason);

        return successResponse(res, result, "Shipment reassigned");
    } catch (error) {
        console.error("Reassign error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Dispatch statistics
export const getDispatchStats = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { date } = req.query;

        const targetDate = date ? new Date(date) : new Date();
        const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
        const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

        // Get counts
        const [totalPending, totalAssigned, totalDelivered, totalFailed, avgAssignTime] = await Promise.all([
            // Pending without driver
            prisma.shipment.count({
                where: {
                    companyId,
                    driverId: null,
                    status: { in: ["Pending", "AwaitingPickup"] },
                },
            }),
            // Assigned today
            prisma.shipment.count({
                where: {
                    companyId,
                    assignedAt: { gte: startOfDay, lte: endOfDay },
                },
            }),
            // Delivered today
            prisma.shipment.count({
                where: {
                    companyId,
                    status: "Delivered",
                    actualDelivery: { gte: startOfDay, lte: endOfDay },
                },
            }),
            // Failed today
            prisma.shipment.count({
                where: {
                    companyId,
                    status: "Failed",
                    updatedAt: { gte: startOfDay, lte: endOfDay },
                },
            }),
            // Average time to assign (minutes from creation to assignment)
            prisma.shipment.aggregate({
                where: {
                    companyId,
                    assignedAt: { not: null },
                    createdAt: { gte: startOfDay, lte: endOfDay },
                },
                _avg: {
                    // This would need a custom calculation
                },
            }),
        ]);

        // Driver availability
        const driverStats = await prisma.driver.groupBy({
            by: ["status"],
            where: { companyId, isActive: true },
            _count: true,
        });

        const drivers = {
            available: driverStats.find(d => d.status === "Available")?._count || 0,
            onDelivery: driverStats.find(d => d.status === "OnDelivery")?._count || 0,
            returning: driverStats.find(d => d.status === "Returning")?._count || 0,
            offline: driverStats.find(d => d.status === "Offline")?._count || 0,
        };

        return successResponse(
            res,
            {
                shipments: {
                    pending: totalPending,
                    assignedToday: totalAssigned,
                    deliveredToday: totalDelivered,
                    failedToday: totalFailed,
                },
                drivers,
                efficiency: {
                    assignmentRate: totalPending > 0 ? Math.round((totalAssigned / (totalPending + totalAssigned)) * 100) : 100,
                    deliveryRate: totalAssigned > 0 ? Math.round((totalDelivered / totalAssigned) * 100) : 0,
                },
            },
            "Dispatch statistics fetched"
        );
    } catch (error) {
        console.error("Get dispatch stats error:", error);
        return errorResponse(res, error.message, 500);
    }
};

export default {
    getQueue,
    autoAssign,
    batchAssign,
    getDriverScores,
    getRoute,
    getETA,
    reassign,
    getDispatchStats,
};
