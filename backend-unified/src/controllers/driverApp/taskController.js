import prisma from "../../utils/prisma.js";
import { successResponse, errorResponse } from "../../utils/response.js";

/**
 * Driver App Task Controller
 * Handles task list, status updates, and delivery management
 */

// Get driver's task list
export const getTasks = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { status, date } = req.query;

        const where = { driverId };

        if (status) {
            where.status = status;
        } else {
            // Default: active tasks
            where.status = { in: ["AwaitingPickup", "PickedUp", "InTransit", "OutForDelivery"] };
        }

        if (date) {
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            where.assignedAt = { gte: startOfDay, lte: endOfDay };
        }

        const tasks = await prisma.shipment.findMany({
            where,
            select: {
                id: true,
                shipmentNumber: true,
                status: true,
                priority: true,
                paymentMode: true,
                codAmount: true,
                destName: true,
                destPhone: true,
                destAddressLine1: true,
                destAddressLine2: true,
                destCity: true,
                destState: true,
                destPincode: true,
                destLat: true,
                destLng: true,
                originName: true,
                originPhone: true,
                originAddressLine1: true,
                originCity: true,
                originLat: true,
                originLng: true,
                estimatedDelivery: true,
                estimatedArrival: true,
                assignedAt: true,
                specialInstructions: true,
                requiresSignature: true,
                deliveryOtpVerified: true,
                deliverySlot: {
                    select: { name: true, startTime: true, endTime: true },
                },
            },
            orderBy: [
                { priority: "desc" },
                { estimatedArrival: "asc" },
            ],
        });

        // Group by status
        const grouped = {
            awaitingPickup: tasks.filter(t => t.status === "AwaitingPickup"),
            inProgress: tasks.filter(t => ["PickedUp", "InTransit", "OutForDelivery"].includes(t.status)),
            completed: tasks.filter(t => t.status === "Delivered"),
        };

        return successResponse(
            res,
            {
                tasks,
                grouped,
                summary: {
                    total: tasks.length,
                    pending: grouped.awaitingPickup.length,
                    inProgress: grouped.inProgress.length,
                    completed: grouped.completed.length,
                },
            },
            "Tasks fetched"
        );
    } catch (error) {
        console.error("Get tasks error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get single task details
export const getTaskById = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { id } = req.params;

        const task = await prisma.shipment.findFirst({
            where: { id, driverId },
            include: {
                deliverySlot: true,
                events: {
                    orderBy: { eventTime: "desc" },
                    take: 10,
                },
            },
        });

        if (!task) {
            return errorResponse(res, "Task not found", 404);
        }

        return successResponse(res, task, "Task fetched");
    } catch (error) {
        console.error("Get task error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Update task status
export const updateTaskStatus = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { id } = req.params;
        const { status, remarks, latitude, longitude } = req.body;

        if (!status) {
            return errorResponse(res, "Status is required", 400);
        }

        const task = await prisma.shipment.findFirst({
            where: { id, driverId },
        });

        if (!task) {
            return errorResponse(res, "Task not found", 404);
        }

        // Valid status transitions for drivers
        const validTransitions = {
            AwaitingPickup: ["PickedUp"],
            PickedUp: ["InTransit"],
            InTransit: ["OutForDelivery", "AttemptedDelivery"],
            OutForDelivery: ["Delivered", "Failed", "AttemptedDelivery"],
        };

        if (validTransitions[task.status] && !validTransitions[task.status].includes(status)) {
            return errorResponse(res, `Cannot change from ${task.status} to ${status}`, 400);
        }

        const updateData = {
            status,
            ...(status === "PickedUp" && { actualPickup: new Date() }),
            ...(status === "Delivered" && { actualDelivery: new Date() }),
            ...(latitude && longitude && {
                currentLat: latitude,
                currentLng: longitude,
                lastLocationAt: new Date(),
            }),
        };

        const updated = await prisma.shipment.update({
            where: { id },
            data: updateData,
        });

        // Log event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId: id,
                eventType: "driver",
                status,
                description: remarks || `Status updated to ${status}`,
                createdByType: "Driver",
                ...(latitude && longitude && { location: `${latitude}, ${longitude}` }),
            },
        });

        return successResponse(res, updated, "Status updated");
    } catch (error) {
        console.error("Update task status error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Start navigation to task
export const startNavigation = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { id } = req.params;
        const { type } = req.body; // "pickup" or "delivery"

        const task = await prisma.shipment.findFirst({
            where: { id, driverId },
        });

        if (!task) {
            return errorResponse(res, "Task not found", 404);
        }

        // Get destination coordinates
        const destLat = type === "pickup" ? task.originLat : task.destLat;
        const destLng = type === "pickup" ? task.originLng : task.destLng;
        const destAddress = type === "pickup"
            ? `${task.originAddressLine1}, ${task.originCity}`
            : `${task.destAddressLine1}, ${task.destCity}`;

        if (!destLat || !destLng) {
            return errorResponse(res, "Destination coordinates not available", 400);
        }

        // Generate navigation URL
        const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&destination=${destLat},${destLng}`;
        const appleMapsUrl = `maps://maps.apple.com/?daddr=${destLat},${destLng}`;

        // Update tracking status
        await prisma.shipment.update({
            where: { id },
            data: {
                isLiveTracking: true,
                status: type === "pickup" ? "AwaitingPickup" : "OutForDelivery",
            },
        });

        return successResponse(
            res,
            {
                destination: {
                    lat: destLat,
                    lng: destLng,
                    address: destAddress,
                },
                navigation: {
                    google: googleMapsUrl,
                    apple: appleMapsUrl,
                },
            },
            "Navigation started"
        );
    } catch (error) {
        console.error("Start navigation error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get task summary for today
export const getDailySummary = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const tomorrow = new Date(today);
        tomorrow.setDate(tomorrow.getDate() + 1);

        const [assigned, delivered, failed, earnings] = await Promise.all([
            prisma.shipment.count({
                where: {
                    driverId,
                    assignedAt: { gte: today, lt: tomorrow },
                },
            }),
            prisma.shipment.count({
                where: {
                    driverId,
                    status: "Delivered",
                    actualDelivery: { gte: today, lt: tomorrow },
                },
            }),
            prisma.shipment.count({
                where: {
                    driverId,
                    status: "Failed",
                    updatedAt: { gte: today, lt: tomorrow },
                },
            }),
            prisma.shipment.aggregate({
                where: {
                    driverId,
                    status: "Delivered",
                    actualDelivery: { gte: today, lt: tomorrow },
                },
                _sum: { codAmount: true },
            }),
        ]);

        return successResponse(
            res,
            {
                date: today.toISOString().split("T")[0],
                assigned,
                delivered,
                failed,
                pending: assigned - delivered - failed,
                codCollected: earnings._sum.codAmount || 0,
            },
            "Daily summary fetched"
        );
    } catch (error) {
        console.error("Get daily summary error:", error);
        return errorResponse(res, error.message, 500);
    }
};

export default {
    getTasks,
    getTaskById,
    updateTaskStatus,
    startNavigation,
    getDailySummary,
};
