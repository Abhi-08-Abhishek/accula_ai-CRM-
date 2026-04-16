import prisma from "../../utils/prisma.js";
import auditService from "../../services/audit/AuditService.js";
import InventoryService from "../../services/inventory/inventoryService.js";

// ============================================
// WAREHOUSE CRUD
// ============================================

/**
 * Get all warehouses for a company
 */
export const getAllWarehouses = async (req, res) => {
    try {
        const { companyId } = req.context;

        const warehouses = await prisma.warehouse.findMany({
            where: { companyId },
            include: {
                _count: {
                    select: { items: true, stockMovements: true }
                }
            },
            orderBy: [{ isPrimary: 'desc' }, { name: 'asc' }]
        });

        res.json({ success: true, data: warehouses });
    } catch (err) {
        console.error("Get warehouses error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Create a new warehouse
 */
export const createWarehouse = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { name, code, address, city, state, pincode, isPrimary } = req.body;

        if (!name) {
            return res.status(400).json({ success: false, message: "Warehouse name is required" });
        }

        // If this is set as primary, unset other primary warehouses
        if (isPrimary) {
            await prisma.warehouse.updateMany({
                where: { companyId, isPrimary: true },
                data: { isPrimary: false }
            });
        }

        const warehouse = await prisma.warehouse.create({
            data: {
                companyId,
                name,
                code,
                address,
                city,
                state,
                pincode,
                isPrimary: isPrimary || false
            }
        });

        res.status(201).json({ success: true, data: warehouse });
    } catch (err) {
        if (err.code === 'P2002') {
            return res.status(400).json({ success: false, message: "Warehouse name or code already exists" });
        }
        console.error("Create warehouse error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Update a warehouse
 */
export const updateWarehouse = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { name, code, address, city, state, pincode, isPrimary, isActive } = req.body;

        // If this is set as primary, unset other primary warehouses
        if (isPrimary) {
            await prisma.warehouse.updateMany({
                where: { companyId, isPrimary: true, id: { not: id } },
                data: { isPrimary: false }
            });
        }

        const warehouse = await prisma.warehouse.update({
            where: { id, companyId },
            data: { name, code, address, city, state, pincode, isPrimary, isActive }
        });

        res.json({ success: true, data: warehouse });
    } catch (err) {
        console.error("Update warehouse error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Delete a warehouse
 */
export const deleteWarehouse = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        // Check if warehouse has items
        const itemCount = await prisma.item.count({ where: { warehouseId: id } });
        if (itemCount > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete warehouse with ${itemCount} items. Reassign items first.`
            });
        }

        await prisma.warehouse.delete({ where: { id, companyId } });
        res.json({ success: true, message: "Warehouse deleted" });
    } catch (err) {
        console.error("Delete warehouse error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============================================
// INVENTORY DASHBOARD
// ============================================

/**
 * Get inventory overview with stock levels
 */
export const getInventoryOverview = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { warehouseId, lowStock, search } = req.query;

        const where = { companyId };
        if (warehouseId) where.warehouseId = warehouseId;
        if (lowStock === 'true') where.lowStockAlert = true;
        if (search) {
            where.OR = [
                { title: { contains: search, mode: 'insensitive' } },
                { sku: { contains: search, mode: 'insensitive' } }
            ];
        }

        const items = await prisma.item.findMany({
            where,
            include: {
                category: { select: { id: true, name: true } },
                warehouse: { select: { id: true, name: true, code: true } }
            },
            orderBy: [{ lowStockAlert: 'desc' }, { title: 'asc' }]
        });

        // Calculate summary stats
        const totalItems = items.length;
        const lowStockItems = items.filter(i => i.lowStockAlert).length;
        const outOfStock = items.filter(i => i.quantity <= 0).length;
        const totalValue = items.reduce((sum, i) => sum + (i.quantity * i.rate), 0);

        res.json({
            success: true,
            items,
            summary: {
                totalItems,
                lowStockItems,
                outOfStock,
                totalValue
            }
        });
    } catch (err) {
        console.error("Inventory overview error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get low stock alerts
 */
export const getLowStockAlerts = async (req, res) => {
    try {
        const { companyId } = req.context;

        const items = await prisma.item.findMany({
            where: {
                companyId,
                reorderPoint: { not: null },
                lowStockAlert: true
            },
            include: {
                category: { select: { id: true, name: true } },
                warehouse: { select: { id: true, name: true } }
            },
            orderBy: { quantity: 'asc' }
        });

        res.json({ success: true, data: items });
    } catch (err) {
        console.error("Low stock alerts error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============================================
// STOCK ADJUSTMENTS
// ============================================

/**
 * Adjust stock for an item (manual adjustment)
 */
export const adjustStock = async (req, res) => {
    try {
        const { companyId, userId } = req.context;
        const { itemId } = req.params;
        const { quantity, type, notes, warehouseId, unitCost } = req.body;

        if (!quantity || quantity === 0) {
            return res.status(400).json({ success: false, message: "Quantity is required" });
        }

        const updatedItem = await InventoryService.recordMovement(null, {
            itemId,
            quantity,
            type: type || 'Adjustment',
            referenceType: 'manual_adjustment',
            referenceId: `adj_${Date.now()}`,
            companyId,
            createdById: userId,
            notes,
            warehouseId,
            unitCost
        });

        // Get the movement for the response
        const movement = await prisma.stockMovement.findFirst({
            where: { itemId, companyId },
            orderBy: { createdAt: 'desc' }
        });

        res.json({
            success: true,
            data: updatedItem,
            movement,
            message: `Stock ${movement.type.toLowerCase()} recorded successfully`
        });

        // Audit Log entry
        setImmediate(async () => {
            try {
                const employeeId = req.auth?.employeeId;
                await auditService.logStockAdjustment(movement, userId, employeeId, req);
            } catch (err) {
                console.error(`Audit logging failed for stock adjustment: ${err.message}`);
            }
        });
    } catch (err) {
        console.error("Stock adjustment error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get stock movement history for an item
 */
export const getStockHistory = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { itemId } = req.params;
        const { limit = 50 } = req.query;

        const movements = await prisma.stockMovement.findMany({
            where: { companyId, itemId },
            include: {
                warehouse: { select: { id: true, name: true } }
            },
            orderBy: { createdAt: 'desc' },
            take: parseInt(limit)
        });

        res.json({ success: true, data: movements });
    } catch (err) {
        console.error("Stock history error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Set reorder configuration for an item
 */
export const setReorderConfig = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { itemId } = req.params;
        const { reorderPoint, reorderQuantity, preferredVendorId } = req.body;

        const item = await prisma.item.findFirst({
            where: { id: itemId, companyId }
        });

        if (!item) {
            return res.status(404).json({ success: false, message: "Item not found" });
        }

        const lowStockAlert = reorderPoint ? item.quantity <= reorderPoint : false;

        const updatedItem = await prisma.item.update({
            where: { id: itemId },
            data: {
                reorderPoint,
                reorderQuantity,
                preferredVendorId,
                lowStockAlert
            }
        });

        res.json({ success: true, data: updatedItem });
    } catch (err) {
        console.error("Set reorder config error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Bulk update reorder points
 */
export const bulkSetReorderPoints = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { items } = req.body; // [{ itemId, reorderPoint }]

        if (!items || !Array.isArray(items)) {
            return res.status(400).json({ success: false, message: "Items array is required" });
        }

        const updates = await Promise.all(
            items.map(async ({ itemId, reorderPoint }) => {
                const item = await prisma.item.findFirst({
                    where: { id: itemId, companyId }
                });

                if (!item) return null;

                const lowStockAlert = reorderPoint ? item.quantity <= reorderPoint : false;

                return prisma.item.update({
                    where: { id: itemId },
                    data: { reorderPoint, lowStockAlert }
                });
            })
        );

        const updated = updates.filter(Boolean);
        res.json({ success: true, updated: updated.length });
    } catch (err) {
        console.error("Bulk set reorder points error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get inventory valuation report
 */
export const getInventoryValuation = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { warehouseId, categoryId } = req.query;

        const where = { companyId };
        if (warehouseId) where.warehouseId = warehouseId;
        if (categoryId) where.categoryId = categoryId;

        const items = await prisma.item.findMany({
            where,
            include: {
                category: { select: { id: true, name: true } },
                warehouse: { select: { id: true, name: true } }
            }
        });

        const byCategory = {};
        const valuationPromises = items.map(async (item) => {
            const valuation = await InventoryService.calculateValuation(item.id, companyId);
            const catName = item.category?.name || 'Uncategorized';

            if (!byCategory[catName]) {
                byCategory[catName] = { items: [], totalQty: 0, totalValue: 0 };
            }

            byCategory[catName].items.push({
                id: item.id,
                title: item.title,
                sku: item.sku,
                quantity: item.quantity,
                rate: item.rate,
                valuationMethod: valuation.method,
                averageCost: valuation.averageCost,
                value: valuation.totalValue
            });

            byCategory[catName].totalQty += item.quantity;
            byCategory[catName].totalValue += valuation.totalValue;

            return { qty: item.quantity, value: valuation.totalValue };
        });

        const results = await Promise.all(valuationPromises);
        const grandTotal = results.reduce((sum, r) => sum + r.value, 0);
        const totalQuantity = results.reduce((sum, r) => sum + r.qty, 0);

        res.json({
            success: true,
            reportType: 'Inventory Valuation',
            generatedAt: new Date(),
            byCategory,
            summary: {
                totalItems: items.length,
                totalQuantity,
                grandTotal: Math.round(grandTotal * 100) / 100
            }
        });
    } catch (err) {
        console.error("Inventory valuation error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    // Warehouses
    getAllWarehouses,
    createWarehouse,
    updateWarehouse,
    deleteWarehouse,
    // Inventory
    getInventoryOverview,
    getLowStockAlerts,
    adjustStock,
    getStockHistory,
    setReorderConfig,
    bulkSetReorderPoints,
    getInventoryValuation
};
