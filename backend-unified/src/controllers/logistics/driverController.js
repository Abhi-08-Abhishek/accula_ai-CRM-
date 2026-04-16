// src/controllers/logistics/driverController.js
// Controller for managing own fleet drivers

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import bcrypt from "bcryptjs";

const logger = createLogger("driverController");

// ============================================
// UTILITY FUNCTIONS
// ============================================

const handleError = (res, err, message = "Server error", status = 500) => {
    logger.error(message, err);
    return res.status(status).json({ success: false, message, error: err.message });
};

// ============================================
// DRIVER CRUD OPERATIONS
// ============================================

/**
 * Create a new driver
 * POST /api/v1/logistics/drivers
 */
export async function createDriver(req, res) {
    try {
        const { companyId } = req.context;
        const {
            name,
            phone,
            email,
            password,
            vehicleType,
            vehicleNumber,
            maxCapacity,
            shiftStart,
            shiftEnd,
            licenseNumber,
            licenseExpiry,
        } = req.body;

        // Validate required fields
        if (!name || !phone) {
            return res.status(400).json({
                success: false,
                message: "Name and phone are required",
            });
        }

        // Check if driver with same phone exists
        const existingDriver = await prisma.driver.findUnique({
            where: {
                companyId_phone: { companyId, phone },
            },
        });

        if (existingDriver) {
            return res.status(400).json({
                success: false,
                message: "Driver with this phone already exists",
            });
        }

        // Hash password if provided (for mobile app login)
        let hashedPassword = null;
        if (password) {
            hashedPassword = await bcrypt.hash(password, 10);
        }

        const driver = await prisma.driver.create({
            data: {
                companyId,
                name,
                phone,
                email,
                password: hashedPassword,
                vehicleType: vehicleType || "Bike",
                vehicleNumber,
                maxCapacity: maxCapacity ? parseFloat(maxCapacity) : null,
                shiftStart,
                shiftEnd,
                licenseNumber,
                licenseExpiry: licenseExpiry ? new Date(licenseExpiry) : null,
                status: "Offline",
                isActive: true,
            },
        });

        // Don't return password
        const { password: _, ...driverWithoutPassword } = driver;

        logger.info(`Driver created: ${driver.id} for company ${companyId}`);

        res.status(201).json({
            success: true,
            message: "Driver created successfully",
            data: driverWithoutPassword,
        });
    } catch (err) {
        handleError(res, err, "Failed to create driver");
    }
}

/**
 * Get all drivers with filters
 * GET /api/v1/logistics/drivers
 */
export async function getAllDrivers(req, res) {
    try {
        const { companyId } = req.context;
        const {
            status,
            vehicleType,
            isActive,
            search,
            page = 1,
            limit = 20,
            sortBy = "name",
            sortOrder = "asc",
        } = req.query;

        const where = { companyId };

        if (status) where.status = status;
        if (vehicleType) where.vehicleType = vehicleType;
        if (isActive !== undefined) where.isActive = isActive === "true";

        if (search) {
            where.OR = [
                { name: { contains: search, mode: "insensitive" } },
                { phone: { contains: search } },
                { vehicleNumber: { contains: search, mode: "insensitive" } },
            ];
        }

        const [drivers, total] = await Promise.all([
            prisma.driver.findMany({
                where,
                orderBy: { [sortBy]: sortOrder },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                select: {
                    id: true,
                    name: true,
                    phone: true,
                    email: true,
                    status: true,
                    isActive: true,
                    vehicleType: true,
                    vehicleNumber: true,
                    currentLat: true,
                    currentLng: true,
                    lastLocationAt: true,
                    totalDeliveries: true,
                    rating: true,
                    onTimeRate: true,
                    profileImageUrl: true,
                    shiftStart: true,
                    shiftEnd: true,
                    createdAt: true,
                    _count: {
                        select: { shipments: true },
                    },
                },
            }),
            prisma.driver.count({ where }),
        ]);

        res.json({
            success: true,
            data: drivers,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                pages: Math.ceil(total / parseInt(limit)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch drivers");
    }
}

/**
 * Get single driver by ID
 * GET /api/v1/logistics/drivers/:id
 */
export async function getDriverById(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const driver = await prisma.driver.findFirst({
            where: { id, companyId },
            include: {
                shipments: {
                    where: {
                        status: { in: ["Pending", "AwaitingPickup", "PickedUp", "InTransit", "OutForDelivery"] },
                    },
                    take: 10,
                    orderBy: { createdAt: "desc" },
                    select: {
                        id: true,
                        shipmentNumber: true,
                        status: true,
                        destCity: true,
                        estimatedDelivery: true,
                        customer: { select: { name: true } },
                    },
                },
                locations: {
                    take: 50,
                    orderBy: { recordedAt: "desc" },
                },
                _count: {
                    select: { shipments: true, locations: true },
                },
            },
        });

        if (!driver) {
            return res.status(404).json({
                success: false,
                message: "Driver not found",
            });
        }

        // Don't return password
        const { password: _, ...driverWithoutPassword } = driver;

        res.json({
            success: true,
            data: driverWithoutPassword,
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch driver");
    }
}

/**
 * Update driver
 * PUT /api/v1/logistics/drivers/:id
 */
export async function updateDriver(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const updateData = { ...req.body };

        // Remove fields that shouldn't be updated directly
        delete updateData.id;
        delete updateData.companyId;
        delete updateData.totalDeliveries;
        delete updateData.totalDistance;

        // Handle password update
        if (updateData.password) {
            updateData.password = await bcrypt.hash(updateData.password, 10);
        }

        // Handle date fields
        if (updateData.licenseExpiry) {
            updateData.licenseExpiry = new Date(updateData.licenseExpiry);
        }

        const driver = await prisma.driver.update({
            where: { id },
            data: updateData,
        });

        const { password: _, ...driverWithoutPassword } = driver;

        logger.info(`Driver updated: ${id}`);

        res.json({
            success: true,
            message: "Driver updated successfully",
            data: driverWithoutPassword,
        });
    } catch (err) {
        if (err.code === "P2025") {
            return res.status(404).json({
                success: false,
                message: "Driver not found",
            });
        }
        handleError(res, err, "Failed to update driver");
    }
}

/**
 * Delete driver
 * DELETE /api/v1/logistics/drivers/:id
 */
export async function deleteDriver(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        // Check for active shipments
        const activeShipments = await prisma.shipment.count({
            where: {
                driverId: id,
                status: { in: ["Pending", "AwaitingPickup", "PickedUp", "InTransit", "OutForDelivery"] },
            },
        });

        if (activeShipments > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete driver with ${activeShipments} active shipments`,
            });
        }

        await prisma.driver.delete({ where: { id } });

        logger.info(`Driver deleted: ${id}`);

        res.json({
            success: true,
            message: "Driver deleted successfully",
        });
    } catch (err) {
        if (err.code === "P2025") {
            return res.status(404).json({
                success: false,
                message: "Driver not found",
            });
        }
        handleError(res, err, "Failed to delete driver");
    }
}

// ============================================
// STATUS & LOCATION MANAGEMENT
// ============================================

/**
 * Update driver status
 * POST /api/v1/logistics/drivers/:id/status
 */
export async function updateDriverStatus(req, res) {
    try {
        const { id } = req.params;
        const { status } = req.body;

        const validStatuses = ["Available", "OnDelivery", "Returning", "OnBreak", "Offline"];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status. Must be one of: ${validStatuses.join(", ")}`,
            });
        }

        const driver = await prisma.driver.update({
            where: { id },
            data: { status },
            select: {
                id: true,
                name: true,
                status: true,
            },
        });

        logger.info(`Driver ${id} status updated to ${status}`);

        res.json({
            success: true,
            message: "Status updated successfully",
            data: driver,
        });
    } catch (err) {
        if (err.code === "P2025") {
            return res.status(404).json({
                success: false,
                message: "Driver not found",
            });
        }
        handleError(res, err, "Failed to update driver status");
    }
}

/**
 * Update driver location (from mobile app)
 * POST /api/v1/logistics/drivers/:id/location
 */
export async function updateDriverLocation(req, res) {
    try {
        const { id } = req.params;
        const { latitude, longitude, heading, speed, accuracy, battery } = req.body;

        if (!latitude || !longitude) {
            return res.status(400).json({
                success: false,
                message: "Latitude and longitude are required",
            });
        }

        // Update driver's current location
        const driver = await prisma.driver.update({
            where: { id },
            data: {
                currentLat: parseFloat(latitude),
                currentLng: parseFloat(longitude),
                currentHeading: heading ? parseFloat(heading) : null,
                currentSpeed: speed ? parseFloat(speed) : null,
                lastLocationAt: new Date(),
            },
        });

        // Store in location history
        await prisma.driverLocation.create({
            data: {
                driverId: id,
                latitude: parseFloat(latitude),
                longitude: parseFloat(longitude),
                heading: heading ? parseFloat(heading) : null,
                speed: speed ? parseFloat(speed) : null,
                accuracy: accuracy ? parseFloat(accuracy) : null,
                battery: battery ? parseInt(battery) : null,
            },
        });

        res.json({
            success: true,
            message: "Location updated",
        });
    } catch (err) {
        if (err.code === "P2025") {
            return res.status(404).json({
                success: false,
                message: "Driver not found",
            });
        }
        handleError(res, err, "Failed to update driver location");
    }
}

/**
 * Get available drivers for assignment
 * GET /api/v1/logistics/drivers/available
 */
export async function getAvailableDrivers(req, res) {
    try {
        const { companyId } = req.context;
        const { vehicleType, maxLoad } = req.query;

        const where = {
            companyId,
            isActive: true,
            status: "Available",
        };

        if (vehicleType) where.vehicleType = vehicleType;

        const drivers = await prisma.driver.findMany({
            where,
            orderBy: [
                { rating: "desc" },
                { totalDeliveries: "desc" },
            ],
            select: {
                id: true,
                name: true,
                phone: true,
                vehicleType: true,
                vehicleNumber: true,
                currentLat: true,
                currentLng: true,
                maxCapacity: true,
                currentLoad: true,
                rating: true,
                profileImageUrl: true,
            },
        });

        // Filter by capacity if maxLoad specified
        let filteredDrivers = drivers;
        if (maxLoad) {
            const requiredLoad = parseFloat(maxLoad);
            filteredDrivers = drivers.filter((d) => {
                const available = (d.maxCapacity || 100) - d.currentLoad;
                return available >= requiredLoad;
            });
        }

        res.json({
            success: true,
            data: filteredDrivers,
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch available drivers");
    }
}

/**
 * Get driver stats/summary
 * GET /api/v1/logistics/drivers/stats
 */
export async function getDriverStats(req, res) {
    try {
        const { companyId } = req.context;

        const [
            totalDrivers,
            activeDrivers,
            availableDrivers,
            onDeliveryDrivers,
            offlineDrivers,
            byVehicleType,
        ] = await Promise.all([
            prisma.driver.count({ where: { companyId } }),
            prisma.driver.count({ where: { companyId, isActive: true } }),
            prisma.driver.count({ where: { companyId, isActive: true, status: "Available" } }),
            prisma.driver.count({ where: { companyId, isActive: true, status: "OnDelivery" } }),
            prisma.driver.count({ where: { companyId, isActive: true, status: "Offline" } }),
            prisma.driver.groupBy({
                by: ["vehicleType"],
                where: { companyId, isActive: true },
                _count: true,
            }),
        ]);

        res.json({
            success: true,
            data: {
                total: totalDrivers,
                active: activeDrivers,
                available: availableDrivers,
                onDelivery: onDeliveryDrivers,
                offline: offlineDrivers,
                byVehicleType: byVehicleType.reduce((acc, curr) => {
                    acc[curr.vehicleType] = curr._count;
                    return acc;
                }, {}),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch driver stats");
    }
}

/**
 * Assign driver to shipment
 * POST /api/v1/logistics/shipments/:shipmentId/assign-driver
 */
export async function assignDriverToShipment(req, res) {
    try {
        const { companyId } = req.context;
        const { shipmentId } = req.params;
        const { driverId } = req.body;

        if (!driverId) {
            return res.status(400).json({
                success: false,
                message: "Driver ID is required",
            });
        }

        // Verify driver exists and is available
        const driver = await prisma.driver.findFirst({
            where: { id: driverId, companyId, isActive: true },
        });

        if (!driver) {
            return res.status(404).json({
                success: false,
                message: "Driver not found or inactive",
            });
        }

        if (driver.status !== "Available") {
            return res.status(400).json({
                success: false,
                message: `Driver is currently ${driver.status}`,
            });
        }

        // Update shipment with driver
        const shipment = await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                driverId,
                assignedAt: new Date(),
            },
            include: {
                driver: {
                    select: { id: true, name: true, phone: true, vehicleNumber: true },
                },
            },
        });

        // Update driver status
        await prisma.driver.update({
            where: { id: driverId },
            data: { status: "OnDelivery" },
        });

        logger.info(`Driver ${driverId} assigned to shipment ${shipmentId}`);

        res.json({
            success: true,
            message: "Driver assigned successfully",
            data: shipment,
        });
    } catch (err) {
        if (err.code === "P2025") {
            return res.status(404).json({
                success: false,
                message: "Shipment not found",
            });
        }
        handleError(res, err, "Failed to assign driver");
    }
}

/**
 * Unassign driver from shipment
 * POST /api/v1/logistics/shipments/:shipmentId/unassign-driver
 */
export async function unassignDriverFromShipment(req, res) {
    try {
        const { shipmentId } = req.params;

        const shipment = await prisma.shipment.findUnique({
            where: { id: shipmentId },
            select: { driverId: true },
        });

        if (!shipment || !shipment.driverId) {
            return res.status(400).json({
                success: false,
                message: "No driver assigned to this shipment",
            });
        }

        const driverId = shipment.driverId;

        // Remove driver from shipment
        await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                driverId: null,
                assignedAt: null,
            },
        });

        // Check if driver has other active shipments
        const otherShipments = await prisma.shipment.count({
            where: {
                driverId,
                status: { in: ["Pending", "AwaitingPickup", "PickedUp", "InTransit", "OutForDelivery"] },
            },
        });

        // If no other active shipments, set driver to Available
        if (otherShipments === 0) {
            await prisma.driver.update({
                where: { id: driverId },
                data: { status: "Available" },
            });
        }

        logger.info(`Driver ${driverId} unassigned from shipment ${shipmentId}`);

        res.json({
            success: true,
            message: "Driver unassigned successfully",
        });
    } catch (err) {
        handleError(res, err, "Failed to unassign driver");
    }
}

export default {
    createDriver,
    getAllDrivers,
    getDriverById,
    updateDriver,
    deleteDriver,
    updateDriverStatus,
    updateDriverLocation,
    getAvailableDrivers,
    getDriverStats,
    assignDriverToShipment,
    unassignDriverFromShipment,
};
