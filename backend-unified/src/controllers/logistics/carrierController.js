import prisma from "../../utils/prisma.js";

// ============================================
// UTILITY FUNCTIONS
// ============================================

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(message, err);
    return res.status(status).json({ success: false, message, error: err.message });
};

// ============================================
// CARRIER CRUD OPERATIONS
// ============================================

/**
 * Create a new carrier
 */
export const createCarrier = async (req, res) => {
    try {
        const { companyId } = req.context;
        const {
            name,
            code,
            type = "Courier",
            trackingUrl,
            apiEndpoint,
            apiKey,
            apiSecret,
            webhookSecret,
            isActive = true,
            isDefault = false,
            supportsPickup = false,
            supportsCOD = false,
            supportsReverseShip = false,
            supportedModes = [],
            baseRate,
            perKgRate,
            codCharge,
            fuelSurcharge,
            contactName,
            contactPhone,
            contactEmail,
            serviceablePincodes = [],
        } = req.body;

        if (!name || !code) {
            return res.status(400).json({
                success: false,
                message: "Name and code are required",
            });
        }

        // Check if carrier code already exists for this company
        const existing = await prisma.carrier.findFirst({
            where: { companyId, code: code.toUpperCase() },
        });

        if (existing) {
            return res.status(400).json({
                success: false,
                message: `Carrier with code ${code} already exists`,
            });
        }

        // If this is set as default, unset other defaults
        if (isDefault) {
            await prisma.carrier.updateMany({
                where: { companyId, isDefault: true },
                data: { isDefault: false },
            });
        }

        const carrier = await prisma.carrier.create({
            data: {
                companyId,
                name,
                code: code.toUpperCase(),
                type,
                trackingUrl,
                apiEndpoint,
                apiKey,
                apiSecret,
                webhookSecret,
                isActive,
                isDefault,
                supportsPickup,
                supportsCOD,
                supportsReverseShip,
                supportedModes,
                baseRate,
                perKgRate,
                codCharge,
                fuelSurcharge,
                contactName,
                contactPhone,
                contactEmail,
                serviceablePincodes,
            },
        });

        return res.status(201).json({
            success: true,
            message: "Carrier created successfully",
            data: carrier,
        });
    } catch (err) {
        return handleError(res, err, "Failed to create carrier");
    }
};

/**
 * Get all carriers
 */
export const getAllCarriers = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { isActive, type } = req.query;

        const where = { companyId };
        if (isActive !== undefined) where.isActive = isActive === "true";
        if (type) where.type = type;

        const carriers = await prisma.carrier.findMany({
            where,
            orderBy: [{ isDefault: "desc" }, { name: "asc" }],
            include: {
                _count: { select: { shipments: true } },
            },
        });

        return res.json({
            success: true,
            data: carriers,
        });
    } catch (err) {
        return handleError(res, err, "Failed to fetch carriers");
    }
};

/**
 * Get single carrier by ID
 */
export const getCarrierById = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const carrier = await prisma.carrier.findFirst({
            where: { id, companyId },
            include: {
                _count: { select: { shipments: true } },
                shipments: {
                    take: 10,
                    orderBy: { createdAt: "desc" },
                    select: {
                        id: true,
                        shipmentNumber: true,
                        status: true,
                        createdAt: true,
                    },
                },
            },
        });

        if (!carrier) {
            return res.status(404).json({ success: false, message: "Carrier not found" });
        }

        return res.json({ success: true, data: carrier });
    } catch (err) {
        return handleError(res, err, "Failed to fetch carrier");
    }
};

/**
 * Update carrier
 */
export const updateCarrier = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const updateData = req.body;

        const existing = await prisma.carrier.findFirst({
            where: { id, companyId },
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Carrier not found" });
        }

        // Check code uniqueness if code is being updated
        if (updateData.code && updateData.code !== existing.code) {
            const codeExists = await prisma.carrier.findFirst({
                where: {
                    companyId,
                    code: updateData.code.toUpperCase(),
                    NOT: { id },
                },
            });

            if (codeExists) {
                return res.status(400).json({
                    success: false,
                    message: `Carrier with code ${updateData.code} already exists`,
                });
            }
            updateData.code = updateData.code.toUpperCase();
        }

        // If setting as default, unset other defaults
        if (updateData.isDefault === true) {
            await prisma.carrier.updateMany({
                where: { companyId, isDefault: true, NOT: { id } },
                data: { isDefault: false },
            });
        }

        // Remove fields that shouldn't be updated
        const { id: _id, companyId: _companyId, ...cleanData } = updateData;

        const carrier = await prisma.carrier.update({
            where: { id },
            data: cleanData,
        });

        return res.json({
            success: true,
            message: "Carrier updated successfully",
            data: carrier,
        });
    } catch (err) {
        return handleError(res, err, "Failed to update carrier");
    }
};

/**
 * Delete carrier
 */
export const deleteCarrier = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const carrier = await prisma.carrier.findFirst({
            where: { id, companyId },
            include: { _count: { select: { shipments: true } } },
        });

        if (!carrier) {
            return res.status(404).json({ success: false, message: "Carrier not found" });
        }

        // Check if carrier has shipments
        if (carrier._count.shipments > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete carrier with ${carrier._count.shipments} shipments. Deactivate it instead.`,
            });
        }

        await prisma.carrier.delete({ where: { id } });

        return res.json({ success: true, message: "Carrier deleted successfully" });
    } catch (err) {
        return handleError(res, err, "Failed to delete carrier");
    }
};

/**
 * Set default carrier
 */
export const setDefaultCarrier = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const carrier = await prisma.carrier.findFirst({
            where: { id, companyId },
        });

        if (!carrier) {
            return res.status(404).json({ success: false, message: "Carrier not found" });
        }

        // Unset all defaults and set the new one
        await prisma.$transaction([
            prisma.carrier.updateMany({
                where: { companyId, isDefault: true },
                data: { isDefault: false },
            }),
            prisma.carrier.update({
                where: { id },
                data: { isDefault: true },
            }),
        ]);

        return res.json({
            success: true,
            message: `${carrier.name} set as default carrier`,
        });
    } catch (err) {
        return handleError(res, err, "Failed to set default carrier");
    }
};

/**
 * Toggle carrier active status
 */
export const toggleCarrierStatus = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const carrier = await prisma.carrier.findFirst({
            where: { id, companyId },
        });

        if (!carrier) {
            return res.status(404).json({ success: false, message: "Carrier not found" });
        }

        const updated = await prisma.carrier.update({
            where: { id },
            data: { isActive: !carrier.isActive },
        });

        return res.json({
            success: true,
            message: `Carrier ${updated.isActive ? "activated" : "deactivated"} successfully`,
            data: updated,
        });
    } catch (err) {
        return handleError(res, err, "Failed to toggle carrier status");
    }
};

/**
 * Check pincode serviceability
 */
export const checkServiceability = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { originPincode, destPincode, carrierId } = req.query;

        if (!destPincode) {
            return res.status(400).json({
                success: false,
                message: "Destination pincode is required",
            });
        }

        const where = { companyId, isActive: true };
        if (carrierId) where.id = carrierId;

        const carriers = await prisma.carrier.findMany({
            where,
            select: {
                id: true,
                name: true,
                code: true,
                type: true,
                supportsCOD: true,
                supportsPickup: true,
                supportsReverseShip: true,
                supportedModes: true,
                serviceablePincodes: true,
                baseRate: true,
                perKgRate: true,
            },
        });

        // Check serviceability for each carrier
        const serviceableCarriers = carriers.map((carrier) => {
            // If no pincodes defined, assume all are serviceable
            const isServiceable =
                carrier.serviceablePincodes.length === 0 ||
                carrier.serviceablePincodes.includes(destPincode);

            return {
                ...carrier,
                isServiceable,
                serviceablePincodes: undefined, // Don't expose full list
            };
        });

        return res.json({
            success: true,
            data: {
                destPincode,
                originPincode,
                carriers: serviceableCarriers.filter((c) => c.isServiceable),
                allCarriers: serviceableCarriers,
            },
        });
    } catch (err) {
        return handleError(res, err, "Failed to check serviceability");
    }
};

/**
 * Get carrier rate estimate
 */
export const getRateEstimate = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { carrierId, weight, originPincode, destPincode, isCOD = false } = req.query;

        if (!carrierId || !weight) {
            return res.status(400).json({
                success: false,
                message: "Carrier ID and weight are required",
            });
        }

        const carrier = await prisma.carrier.findFirst({
            where: { id: carrierId, companyId },
        });

        if (!carrier) {
            return res.status(404).json({ success: false, message: "Carrier not found" });
        }

        const weightKg = parseFloat(weight);

        // Calculate estimated rate
        let estimatedRate = carrier.baseRate || 0;
        if (carrier.perKgRate && weightKg) {
            estimatedRate += carrier.perKgRate * weightKg;
        }

        // Add fuel surcharge
        if (carrier.fuelSurcharge) {
            estimatedRate += (estimatedRate * carrier.fuelSurcharge) / 100;
        }

        // Add COD charge if applicable
        let codChargeAmount = 0;
        if (isCOD === "true" && carrier.codCharge) {
            codChargeAmount = carrier.codCharge;
        }

        const totalRate = estimatedRate + codChargeAmount;

        return res.json({
            success: true,
            data: {
                carrier: {
                    id: carrier.id,
                    name: carrier.name,
                    code: carrier.code,
                },
                weight: weightKg,
                baseRate: carrier.baseRate || 0,
                weightCharge: (carrier.perKgRate || 0) * weightKg,
                fuelSurcharge: carrier.fuelSurcharge
                    ? (estimatedRate * carrier.fuelSurcharge) / 100
                    : 0,
                codCharge: codChargeAmount,
                estimatedTotal: Math.round(totalRate * 100) / 100,
                note: "This is an estimate. Actual charges may vary based on carrier confirmation.",
            },
        });
    } catch (err) {
        return handleError(res, err, "Failed to calculate rate estimate");
    }
};

/**
 * Get carrier statistics
 */
export const getCarrierStats = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { carrierId, startDate, endDate } = req.query;

        const where = { companyId };
        if (carrierId) where.carrierId = carrierId;

        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) where.createdAt.gte = new Date(startDate);
            if (endDate) where.createdAt.lte = new Date(endDate);
        }

        // Get shipment counts by carrier
        const carrierStats = await prisma.shipment.groupBy({
            by: ["carrierId", "status"],
            where,
            _count: { id: true },
            _sum: { totalShippingCost: true },
        });

        // Get carrier details
        const carriers = await prisma.carrier.findMany({
            where: { companyId },
            select: { id: true, name: true, code: true },
        });

        // Build stats per carrier
        const carrierMap = {};
        carriers.forEach((carrier) => {
            carrierMap[carrier.id] = {
                ...carrier,
                totalShipments: 0,
                totalCost: 0,
                byStatus: {},
            };
        });

        carrierStats.forEach((stat) => {
            if (stat.carrierId && carrierMap[stat.carrierId]) {
                carrierMap[stat.carrierId].totalShipments += stat._count.id;
                carrierMap[stat.carrierId].totalCost += stat._sum.totalShippingCost || 0;
                carrierMap[stat.carrierId].byStatus[stat.status] = stat._count.id;
            }
        });

        const stats = Object.values(carrierMap).sort(
            (a, b) => b.totalShipments - a.totalShipments
        );

        return res.json({
            success: true,
            data: stats,
        });
    } catch (err) {
        return handleError(res, err, "Failed to fetch carrier statistics");
    }
};



/**
 * Test carrier API connection
 */
export const testCarrierConnection = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const carrier = await prisma.carrier.findFirst({
            where: { id, companyId },
        });

        if (!carrier) {
            return res.status(404).json({ success: false, message: "Carrier not found" });
        }

        // Dynamic import to avoid circular dependencies
        const { getCarrierAdapter, getSupportedCarriers, validateCarrierConfig } =
            await import("../../services/carriers/CarrierAdapterFactory.js");

        // Validate configuration first
        const validation = validateCarrierConfig(carrier);

        if (!validation.valid) {
            return res.status(400).json({
                success: false,
                message: "Carrier configuration is invalid",
                errors: validation.errors,
                warnings: validation.warnings,
            });
        }

        // Get adapter and test connection
        const adapter = getCarrierAdapter(carrier);
        const result = await adapter.testConnection();

        // Get supported features
        const supported = getSupportedCarriers().find(
            c => c.code === carrier.code.toUpperCase()
        );

        return res.json({
            success: result.success,
            message: result.message,
            data: {
                carrier: {
                    id: carrier.id,
                    name: carrier.name,
                    code: carrier.code,
                },
                integrated: supported?.integrated || false,
                features: supported?.features || [],
                testResult: result,
                warnings: validation.warnings,
            },
        });
    } catch (err) {
        return handleError(res, err, "Failed to test carrier connection");
    }
};

export default {
    createCarrier,
    getAllCarriers,
    getCarrierById,
    updateCarrier,
    deleteCarrier,
    setDefaultCarrier,
    toggleCarrierStatus,
    checkServiceability,
    getRateEstimate,
    getCarrierStats,
    testCarrierConnection,
};
