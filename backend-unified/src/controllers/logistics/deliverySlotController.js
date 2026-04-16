import prisma from "../../utils/prisma.js";
import { successResponse, errorResponse } from "../../utils/response.js";

/**
 * Delivery Slot Controller
 * Manages time-window based delivery scheduling
 */

// Create a delivery slot
export const createDeliverySlot = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const {
            name,
            displayName,
            startTime,
            endTime,
            type,
            maxCapacity,
            surcharge,
            availableDays,
            isActive,
        } = req.body;

        // Validation
        if (!name || !startTime || !endTime) {
            return errorResponse(res, "Name, start time, and end time are required", 400);
        }

        const slot = await prisma.deliverySlot.create({
            data: {
                companyId,
                name,
                displayName: displayName || name,
                startTime,
                endTime,
                type: type || "Scheduled",
                maxCapacity: maxCapacity || null,
                surcharge: surcharge || 0,
                availableDays: availableDays || ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat"],
                isActive: isActive !== false,
            },
        });

        return successResponse(res, slot, "Delivery slot created", 201);
    } catch (error) {
        console.error("Create delivery slot error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get all delivery slots
export const getAllDeliverySlots = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { isActive, type } = req.query;

        const where = { companyId };
        if (isActive !== undefined) where.isActive = isActive === "true";
        if (type) where.type = type;

        const slots = await prisma.deliverySlot.findMany({
            where,
            orderBy: { startTime: "asc" },
        });

        return successResponse(res, slots, "Delivery slots fetched");
    } catch (error) {
        console.error("Get delivery slots error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get available slots for a specific date
export const getAvailableSlots = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { date, warehouseId } = req.query;

        if (!date) {
            return errorResponse(res, "Date is required", 400);
        }

        const targetDate = new Date(date);
        const dayOfWeek = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][targetDate.getDay()];

        // Get active slots available on this day
        const slots = await prisma.deliverySlot.findMany({
            where: {
                companyId,
                isActive: true,
                availableDays: { has: dayOfWeek },
            },
            orderBy: { startTime: "asc" },
        });

        // Get current bookings for each slot on this date
        const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
        const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

        const slotsWithAvailability = await Promise.all(
            slots.map(async (slot) => {
                const bookingCount = await prisma.shipment.count({
                    where: {
                        companyId,
                        deliverySlotId: slot.id,
                        estimatedDelivery: {
                            gte: startOfDay,
                            lte: endOfDay,
                        },
                        status: {
                            notIn: ["Cancelled", "Delivered", "Failed"],
                        },
                    },
                });

                const remaining = slot.maxCapacity ? slot.maxCapacity - bookingCount : null;
                const isAvailable = slot.maxCapacity ? bookingCount < slot.maxCapacity : true;

                return {
                    ...slot,
                    bookings: bookingCount,
                    remaining,
                    isAvailable,
                };
            })
        );

        return successResponse(res, slotsWithAvailability, "Available slots fetched");
    } catch (error) {
        console.error("Get available slots error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get slot by ID
export const getDeliverySlotById = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;

        const slot = await prisma.deliverySlot.findFirst({
            where: { id, companyId },
            include: {
                _count: {
                    select: { shipments: true },
                },
            },
        });

        if (!slot) {
            return errorResponse(res, "Delivery slot not found", 404);
        }

        return successResponse(res, slot, "Delivery slot fetched");
    } catch (error) {
        console.error("Get delivery slot error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Update delivery slot
export const updateDeliverySlot = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;
        const updateData = req.body;

        // Check if slot exists
        const existing = await prisma.deliverySlot.findFirst({
            where: { id, companyId },
        });

        if (!existing) {
            return errorResponse(res, "Delivery slot not found", 404);
        }

        const slot = await prisma.deliverySlot.update({
            where: { id },
            data: updateData,
        });

        return successResponse(res, slot, "Delivery slot updated");
    } catch (error) {
        console.error("Update delivery slot error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Toggle slot active status
export const toggleSlotStatus = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;

        const existing = await prisma.deliverySlot.findFirst({
            where: { id, companyId },
        });

        if (!existing) {
            return errorResponse(res, "Delivery slot not found", 404);
        }

        const slot = await prisma.deliverySlot.update({
            where: { id },
            data: { isActive: !existing.isActive },
        });

        return successResponse(res, slot, `Slot ${slot.isActive ? "activated" : "deactivated"}`);
    } catch (error) {
        console.error("Toggle slot status error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Delete delivery slot
export const deleteDeliverySlot = async (req, res) => {
    try {
        const companyId = req.context.companyId;
        const { id } = req.params;

        // Check if slot exists
        const existing = await prisma.deliverySlot.findFirst({
            where: { id, companyId },
        });

        if (!existing) {
            return errorResponse(res, "Delivery slot not found", 404);
        }

        // Check for active shipments using this slot
        const activeShipments = await prisma.shipment.count({
            where: {
                deliverySlotId: id,
                status: {
                    notIn: ["Cancelled", "Delivered", "Failed", "RtoDelivered"],
                },
            },
        });

        if (activeShipments > 0) {
            return errorResponse(
                res,
                `Cannot delete slot with ${activeShipments} active shipments`,
                400
            );
        }

        await prisma.deliverySlot.delete({ where: { id } });

        return successResponse(res, null, "Delivery slot deleted");
    } catch (error) {
        console.error("Delete delivery slot error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get slot statistics
export const getSlotStats = async (req, res) => {
    try {
        const companyId = req.context.companyId;
        const { startDate, endDate } = req.query;

        const where = { companyId };
        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) where.createdAt.gte = new Date(startDate);
            if (endDate) where.createdAt.lte = new Date(endDate);
        }

        // Get slot usage statistics
        const slots = await prisma.deliverySlot.findMany({
            where: { companyId },
            include: {
                _count: {
                    select: { shipments: true },
                },
            },
        });

        // Total counts
        const total = slots.length;
        const active = slots.filter((s) => s.isActive).length;
        const inactive = total - active;

        // Most popular slots
        const popularSlots = [...slots]
            .sort((a, b) => b._count.shipments - a._count.shipments)
            .slice(0, 5)
            .map((s) => ({
                id: s.id,
                name: s.displayName || s.name,
                bookings: s._count.shipments,
            }));

        // Slot type breakdown
        const byType = slots.reduce((acc, slot) => {
            acc[slot.type] = (acc[slot.type] || 0) + 1;
            return acc;
        }, {});

        return successResponse(
            res,
            {
                total,
                active,
                inactive,
                popularSlots,
                byType,
            },
            "Slot statistics fetched"
        );
    } catch (error) {
        console.error("Get slot stats error:", error);
        return errorResponse(res, error.message, 500);
    }
};
