import prisma from "../../utils/prisma.js";

// --------------------------------------
// Utility Functions
// --------------------------------------

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[BatchSerial Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

// --------------------------------------
// Batch Inventory Operations
// --------------------------------------

/**
 * Create a new batch
 */
export const createBatch = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const {
            itemId,
            warehouseId,
            batchNumber,
            manufacturingDate,
            expiryDate,
            initialQuantity,
            costPrice,
        } = req.body;

        if (!itemId || !batchNumber || !initialQuantity) {
            return res.status(400).json({
                success: false,
                message: "Item ID, batch number, and initial quantity are required",
            });
        }

        // Check for duplicate batch number for this item
        const existing = await prisma.batchInventory.findFirst({
            where: { itemId, batchNumber },
        });

        if (existing) {
            return res.status(400).json({
                success: false,
                message: "A batch with this number already exists for this item",
            });
        }

        const batch = await prisma.batchInventory.create({
            data: {
                companyId,
                itemId,
                warehouseId,
                batchNumber,
                manufacturingDate: manufacturingDate ? new Date(manufacturingDate) : null,
                expiryDate: expiryDate ? new Date(expiryDate) : null,
                initialQuantity,
                currentQuantity: initialQuantity,
                costPrice,
            },
            include: {
                item: true,
                warehouse: true,
            },
        });

        res.status(201).json({
            success: true,
            message: "Batch created successfully",
            data: batch,
        });
    } catch (err) {
        handleError(res, err, "Failed to create batch");
    }
};

/**
 * Get all batches for company
 */
export const getAllBatches = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { itemId, warehouseId, status, expiringSoon, page = 1, limit = 50 } = req.query;

        const where = { companyId };
        if (itemId) where.itemId = itemId;
        if (warehouseId) where.warehouseId = warehouseId;
        if (status) where.status = status;

        // Filter for batches expiring in next 30 days
        if (expiringSoon === 'true') {
            const thirtyDaysFromNow = new Date();
            thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);
            where.expiryDate = {
                lte: thirtyDaysFromNow,
                gte: new Date(),
            };
            where.status = 'Active';
        }

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [batches, total] = await Promise.all([
            prisma.batchInventory.findMany({
                where,
                include: {
                    item: { select: { id: true, title: true, sku: true } },
                    warehouse: { select: { id: true, name: true } },
                },
                orderBy: [{ expiryDate: "asc" }, { createdAt: "desc" }],
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.batchInventory.count({ where }),
        ]);

        res.json({
            success: true,
            data: batches,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch batches");
    }
};

/**
 * Get batch by ID
 */
export const getBatchById = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const batch = await prisma.batchInventory.findFirst({
            where: { id, companyId },
            include: {
                item: true,
                warehouse: true,
            },
        });

        if (!batch) {
            return res.status(404).json({
                success: false,
                message: "Batch not found",
            });
        }

        res.json({ success: true, data: batch });
    } catch (err) {
        handleError(res, err, "Failed to fetch batch");
    }
};

/**
 * Update batch quantity
 */
export const updateBatchQuantity = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const batch = await prisma.batchInventory.findFirst({
            where: { id, companyId },
        });

        if (!batch) {
            return res.status(404).json({
                success: false,
                message: "Batch not found",
            });
        }

        const { quantityChange, reason } = req.body;

        if (quantityChange === undefined) {
            return res.status(400).json({
                success: false,
                message: "Quantity change is required",
            });
        }

        const newQuantity = batch.currentQuantity + quantityChange;

        if (newQuantity < 0) {
            return res.status(400).json({
                success: false,
                message: "Insufficient quantity in batch",
            });
        }

        const newStatus = newQuantity === 0 ? 'Depleted' : batch.status;

        const updated = await prisma.batchInventory.update({
            where: { id },
            data: {
                currentQuantity: newQuantity,
                status: newStatus,
            },
            include: {
                item: true,
                warehouse: true,
            },
        });

        res.json({
            success: true,
            message: "Batch quantity updated",
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to update batch quantity");
    }
};

// --------------------------------------
// Serial Number Operations
// --------------------------------------

/**
 * Create serial numbers
 */
export const createSerialNumbers = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { itemId, warehouseId, serialNumbers } = req.body;

        if (!itemId || !serialNumbers || serialNumbers.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Item ID and at least one serial number are required",
            });
        }

        // Check for duplicates
        const existing = await prisma.serialNumber.findMany({
            where: {
                itemId,
                serialNumber: { in: serialNumbers },
            },
        });

        if (existing.length > 0) {
            return res.status(400).json({
                success: false,
                message: `Duplicate serial numbers: ${existing.map(s => s.serialNumber).join(', ')}`,
            });
        }

        const created = await prisma.serialNumber.createMany({
            data: serialNumbers.map(sn => ({
                companyId,
                itemId,
                warehouseId,
                serialNumber: sn,
            })),
        });

        res.status(201).json({
            success: true,
            message: `${created.count} serial numbers created`,
            count: created.count,
        });
    } catch (err) {
        handleError(res, err, "Failed to create serial numbers");
    }
};

/**
 * Get all serial numbers
 */
export const getAllSerialNumbers = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { itemId, warehouseId, status, page = 1, limit = 100 } = req.query;

        const where = { companyId };
        if (itemId) where.itemId = itemId;
        if (warehouseId) where.warehouseId = warehouseId;
        if (status) where.status = status;

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [serials, total] = await Promise.all([
            prisma.serialNumber.findMany({
                where,
                include: {
                    item: { select: { id: true, title: true, sku: true } },
                    warehouse: { select: { id: true, name: true } },
                },
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.serialNumber.count({ where }),
        ]);

        res.json({
            success: true,
            data: serials,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch serial numbers");
    }
};

/**
 * Get serial number by ID or number
 */
export const getSerialNumber = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const serial = await prisma.serialNumber.findFirst({
            where: {
                companyId,
                OR: [
                    { id },
                    { serialNumber: id },
                ],
            },
            include: {
                item: true,
                warehouse: true,
            },
        });

        if (!serial) {
            return res.status(404).json({
                success: false,
                message: "Serial number not found",
            });
        }

        res.json({ success: true, data: serial });
    } catch (err) {
        handleError(res, err, "Failed to fetch serial number");
    }
};

/**
 * Update serial number status (sell, return, etc.)
 */
export const updateSerialStatus = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const serial = await prisma.serialNumber.findFirst({
            where: { id, companyId },
        });

        if (!serial) {
            return res.status(404).json({
                success: false,
                message: "Serial number not found",
            });
        }

        const { status, customerId, invoiceId } = req.body;

        if (!status) {
            return res.status(400).json({
                success: false,
                message: "Status is required",
            });
        }

        const updateData = { status };

        if (status === 'Sold') {
            updateData.soldAt = new Date();
            if (customerId) updateData.customerId = customerId;
            if (invoiceId) updateData.invoiceId = invoiceId;
        } else if (status === 'Returned' || status === 'InStock') {
            updateData.soldAt = null;
            updateData.customerId = null;
            updateData.invoiceId = null;
        }

        const updated = await prisma.serialNumber.update({
            where: { id },
            data: updateData,
            include: {
                item: true,
                warehouse: true,
            },
        });

        res.json({
            success: true,
            message: `Serial number marked as ${status}`,
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to update serial number status");
    }
};

/**
 * Get inventory summary by batch/serial
 */
export const getInventorySummary = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        // Get batch stats
        const batchStats = await prisma.batchInventory.groupBy({
            by: ['status'],
            where: { companyId },
            _count: true,
            _sum: { currentQuantity: true },
        });

        // Get expiring soon count
        const thirtyDaysFromNow = new Date();
        thirtyDaysFromNow.setDate(thirtyDaysFromNow.getDate() + 30);

        const expiringSoon = await prisma.batchInventory.count({
            where: {
                companyId,
                status: 'Active',
                expiryDate: {
                    lte: thirtyDaysFromNow,
                    gte: new Date(),
                },
            },
        });

        // Get serial stats
        const serialStats = await prisma.serialNumber.groupBy({
            by: ['status'],
            where: { companyId },
            _count: true,
        });

        res.json({
            success: true,
            data: {
                batches: {
                    byStatus: batchStats.map(s => ({
                        status: s.status,
                        count: s._count,
                        totalQuantity: s._sum.currentQuantity || 0,
                    })),
                    expiringSoon,
                },
                serials: {
                    byStatus: serialStats.map(s => ({
                        status: s.status,
                        count: s._count,
                    })),
                },
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get inventory summary");
    }
};

export default {
    createBatch,
    getAllBatches,
    getBatchById,
    updateBatchQuantity,
    createSerialNumbers,
    getAllSerialNumbers,
    getSerialNumber,
    updateSerialStatus,
    getInventorySummary,
};
