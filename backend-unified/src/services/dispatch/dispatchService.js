/**
 * Dispatch Service
 * Core auto-dispatch logic for shipment-to-driver assignment
 * 
 * Features:
 * - Auto-assign single shipment to best driver
 * - Batch dispatch multiple shipments
 * - Manual override support
 * - Assignment history tracking
 */

import prisma from "../../utils/prisma.js";
import { scoreAllDrivers, calculateDistance } from "./scoringService.js";
import { calculateETA, calculateRouteMetrics } from "./routeService.js";

/**
 * Auto-assign a single shipment to the best available driver
 */
export const autoAssignShipment = async (shipmentId, options = {}) => {
    // Get shipment with required details
    const shipment = await prisma.shipment.findUnique({
        where: { id: shipmentId },
        include: {
            deliverySlot: true,
            company: true,
        },
    });

    if (!shipment) {
        throw new Error("Shipment not found");
    }

    if (shipment.driverId) {
        throw new Error("Shipment already has a driver assigned");
    }

    // Score all available drivers
    const scoringResult = await scoreAllDrivers(shipment, options);

    if (scoringResult.drivers.length === 0) {
        return {
            success: false,
            message: "No available drivers found",
            shipmentId,
        };
    }

    // Get best match
    const bestDriver = scoringResult.bestMatch;

    // Minimum score threshold
    const minScore = options.minScore || 30;
    if (bestDriver.score < minScore) {
        return {
            success: false,
            message: `No drivers meet minimum score of ${minScore}`,
            bestAvailable: bestDriver,
            shipmentId,
        };
    }

    // Calculate ETA
    let eta = null;
    if (shipment.originLat && shipment.originLng && shipment.destLat && shipment.destLng) {
        const etaResult = calculateETA(
            shipment.originLat, shipment.originLng,
            shipment.destLat, shipment.destLng
        );
        eta = etaResult.eta;
    }

    // Assign driver to shipment
    const updatedShipment = await prisma.shipment.update({
        where: { id: shipmentId },
        data: {
            driverId: bestDriver.driverId,
            assignedAt: new Date(),
            estimatedArrival: eta,
            status: shipment.status === "Pending" ? "AwaitingPickup" : shipment.status,
        },
        include: {
            driver: {
                select: { id: true, name: true, phone: true, vehicleType: true },
            },
        },
    });

    // Update driver status and load
    await prisma.driver.update({
        where: { id: bestDriver.driverId },
        data: {
            status: "OnDelivery",
            currentLoad: {
                increment: shipment.chargeableWeight || shipment.declaredWeight || 0,
            },
        },
    });

    // Log the assignment event
    await prisma.shipmentEvent.create({
        data: {
            shipmentId,
            eventType: "system",
            status: "DriverAssigned",
            description: `Auto-assigned to ${bestDriver.driverName} (Score: ${bestDriver.score})`,
            createdByType: "System",
        },
    });

    return {
        success: true,
        shipmentId,
        driver: updatedShipment.driver,
        score: bestDriver.score,
        scoreDetails: bestDriver.details,
        estimatedArrival: eta,
        alternateDrivers: scoringResult.drivers.slice(1, 4), // Top 3 alternatives
    };
};

/**
 * Batch dispatch multiple shipments
 * Optimizes assignments across all pending shipments
 */
export const batchDispatch = async (shipmentIds, options = {}) => {
    const results = {
        successful: [],
        failed: [],
        skipped: [],
        summary: {
            total: shipmentIds.length,
            assigned: 0,
            failed: 0,
            skipped: 0,
        },
    };

    // Get all shipments
    const shipments = await prisma.shipment.findMany({
        where: {
            id: { in: shipmentIds },
        },
        include: {
            deliverySlot: true,
            driver: true,
        },
        orderBy: [
            { priority: "desc" },      // Express first
            { scheduledPickup: "asc" }, // Earlier pickups first
        ],
    });

    // Process each shipment
    for (const shipment of shipments) {
        // Skip if already assigned
        if (shipment.driverId) {
            results.skipped.push({
                shipmentId: shipment.id,
                reason: "Already has driver assigned",
            });
            results.summary.skipped++;
            continue;
        }

        try {
            const result = await autoAssignShipment(shipment.id, options);

            if (result.success) {
                results.successful.push(result);
                results.summary.assigned++;
            } else {
                results.failed.push({
                    shipmentId: shipment.id,
                    reason: result.message,
                });
                results.summary.failed++;
            }
        } catch (error) {
            results.failed.push({
                shipmentId: shipment.id,
                reason: error.message,
            });
            results.summary.failed++;
        }
    }

    return results;
};

/**
 * Get pending shipments for dispatch queue
 */
export const getDispatchQueue = async (companyId, options = {}) => {
    const { status, priority, limit = 50 } = options;

    const where = {
        companyId,
        driverId: null,
        status: status || { in: ["Pending", "AwaitingPickup"] },
    };

    if (priority) {
        where.priority = priority;
    }

    const shipments = await prisma.shipment.findMany({
        where,
        include: {
            deliverySlot: true,
            carrier: {
                select: { name: true, type: true },
            },
        },
        orderBy: [
            { priority: "desc" },
            { scheduledPickup: "asc" },
            { createdAt: "asc" },
        ],
        take: limit,
    });

    // Add scoring preview for each shipment
    const queue = await Promise.all(
        shipments.map(async (shipment) => {
            const scoring = await scoreAllDrivers(shipment, { includeReturning: true });
            return {
                ...shipment,
                availableDrivers: scoring.total,
                bestDriverScore: scoring.bestMatch?.score || 0,
                bestDriver: scoring.bestMatch ? {
                    id: scoring.bestMatch.driverId,
                    name: scoring.bestMatch.driverName,
                    score: scoring.bestMatch.score,
                } : null,
            };
        })
    );

    return {
        queue,
        total: queue.length,
        readyToDispatch: queue.filter(s => s.availableDrivers > 0).length,
        noDriversAvailable: queue.filter(s => s.availableDrivers === 0).length,
    };
};

/**
 * Get driver's current assigned shipments with route
 */
export const getDriverRoute = async (driverId) => {
    const driver = await prisma.driver.findUnique({
        where: { id: driverId },
    });

    if (!driver) {
        throw new Error("Driver not found");
    }

    // Get active shipments assigned to driver
    const shipments = await prisma.shipment.findMany({
        where: {
            driverId,
            status: { in: ["AwaitingPickup", "PickedUp", "InTransit", "OutForDelivery"] },
        },
        include: {
            deliverySlot: true,
        },
        orderBy: { assignedAt: "asc" },
    });

    if (shipments.length === 0) {
        return {
            driver: {
                id: driver.id,
                name: driver.name,
                currentLat: driver.currentLat,
                currentLng: driver.currentLng,
            },
            shipments: [],
            route: null,
        };
    }

    // Calculate optimized route
    const routeMetrics = await calculateRouteMetrics(driverId, shipments);

    return {
        driver: {
            id: driver.id,
            name: driver.name,
            currentLat: driver.currentLat,
            currentLng: driver.currentLng,
            vehicleType: driver.vehicleType,
        },
        shipments: shipments.map(s => ({
            id: s.id,
            shipmentNumber: s.shipmentNumber,
            destAddress: s.destAddressLine1,
            destCity: s.destCity,
            status: s.status,
            priority: s.priority,
        })),
        route: routeMetrics,
    };
};

/**
 * Reassign shipment to a different driver
 */
export const reassignShipment = async (shipmentId, newDriverId, reason) => {
    const shipment = await prisma.shipment.findUnique({
        where: { id: shipmentId },
        include: { driver: true },
    });

    if (!shipment) {
        throw new Error("Shipment not found");
    }

    const oldDriverId = shipment.driverId;

    // Update shipment with new driver
    const updated = await prisma.shipment.update({
        where: { id: shipmentId },
        data: {
            driverId: newDriverId,
            assignedAt: new Date(),
        },
        include: {
            driver: {
                select: { id: true, name: true, phone: true },
            },
        },
    });

    // Update old driver status
    if (oldDriverId) {
        const activeShipmentsCount = await prisma.shipment.count({
            where: {
                driverId: oldDriverId,
                status: { notIn: ["Delivered", "Cancelled", "Failed"] },
            },
        });

        if (activeShipmentsCount === 0) {
            await prisma.driver.update({
                where: { id: oldDriverId },
                data: { status: "Available" },
            });
        }
    }

    // Update new driver status
    await prisma.driver.update({
        where: { id: newDriverId },
        data: { status: "OnDelivery" },
    });

    // Log the event
    await prisma.shipmentEvent.create({
        data: {
            shipmentId,
            eventType: "system",
            status: "DriverReassigned",
            description: `Reassigned to ${updated.driver.name}${reason ? `: ${reason}` : ""}`,
            createdByType: "Admin",
        },
    });

    return updated;
};

export default {
    autoAssignShipment,
    batchDispatch,
    getDispatchQueue,
    getDriverRoute,
    reassignShipment,
};
