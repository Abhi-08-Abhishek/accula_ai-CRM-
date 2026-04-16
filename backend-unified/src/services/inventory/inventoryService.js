import prisma from "../../utils/prisma.js";


const InventoryService = {
    /**
     * Records a stock movement and updates the current quantity of an item.
     * Uses a transaction to ensure database consistency.
     * 
     * @param {object} tx - Prisma transaction client (optional)
     * @param {object} params - Movement parameters
     * @returns {Promise<object>} - Updated item
     */
    async recordMovement(tx, {
        itemId,
        quantity, // Change in quantity (positive for increase, negative for decrease)
        type, // 'Purchase', 'Sale', 'Adjustment', 'Return', 'Damage', 'Transfer'
        referenceType, // e.g., 'goods_receipt', 'invoice', 'sales_order'
        referenceId,
        companyId,
        createdById = null,
        notes = null,
        warehouseId = null,
        unitCost = null, // New parameter for valuation
        batchId = null // Added batchId support
    }) {
        const executeUpdate = async (db) => {
            // 1. Get current item stock and basic info
            const item = await db.item.findUnique({
                where: { id: itemId },
                select: {
                    id: true,
                    quantity: true,
                    companyId: true,
                    reorderPoint: true,
                    reorderQuantity: true,
                    lowStockAlert: true,
                    title: true,
                    sku: true,
                    warehouseId: true,
                    preferredVendorId: true,
                }
            });

            if (!item) {
                throw new Error(`Item with ID ${itemId} not found`);
            }

            if (item.companyId !== companyId) {
                throw new Error(`Item "${item.title}" does not belong to the authorized company`);
            }

            const previousQty = item.quantity || 0;
            const newQty = previousQty + quantity;
            const previousAlert = item.lowStockAlert;
            const newAlert = item.reorderPoint !== null ? (newQty <= item.reorderPoint) : false;

            // 2. Update Item Quantity
            const updatedItem = await db.item.update({
                where: { id: itemId },
                data: {
                    quantity: newQty,
                    lowStockAlert: newAlert
                }
            });

            // 2b. Update Batch Quantity if batchId provided
            if (batchId) {
                await db.batchInventory.update({
                    where: { id: batchId },
                    data: {
                        currentQuantity: {
                            increment: quantity
                        }
                    }
                });
            }

            // 3. Create StockMovement Audit Log
            await db.stockMovement.create({
                data: {
                    companyId,
                    itemId,
                    warehouseId: warehouseId || item.warehouseId || null,
                    type,
                    quantity: Math.abs(quantity),
                    previousQty,
                    newQty,
                    referenceType,
                    referenceId,
                    notes,
                    unitCost: unitCost || (quantity < 0 ? null : (item.rate || 0)), // Default to item rate for inward if not provided
                    createdById,
                    batchId // Link movement to batch if provided
                }
            });

            // 4. Trigger Proactive Notification if alert shifted to true (Backgrounded)
            if (!previousAlert && newAlert) {
                setImmediate(async () => {
                    try {
                        const { notifyLowStock } = await import("../notification/notificationEventEmitter.js");
                        await notifyLowStock({
                            companyId,
                            userId: createdById,
                            item: { ...item, quantity: newQty }
                        });
                    } catch (err) {
                        console.error("Failed to trigger low stock notification:", err.message);
                    }
                });
            }

            return updatedItem;
        };

        if (tx) {
            return await executeUpdate(tx);
        } else {
            return await prisma.$transaction(async (newTx) => {
                return await executeUpdate(newTx);
            });
        }
    },

    /**
     * Reverts a previous movement (e.g., when a document is deleted/cancelled)
     */
    async revertMovement(tx, {
        referenceType,
        referenceId,
        companyId,
        createdById = null,
        notes = "Reversion of movement"
    }) {
        const prismaClient = tx || prisma;

        // Find all movements associated with this reference
        const movements = await prismaClient.stockMovement.findMany({
            where: {
                referenceType,
                referenceId,
                companyId
            }
        });

        if (movements.length === 0) return;

        const executeReversion = async (db) => {
            for (const movement of movements) {
                // To revert, we apply the opposite of the original change
                // If original movement was Purchase (+5), we now do -5.
                // If original was Sale (-3), we now do +3.

                // We need to know the original quantity and whether it was an increment or decrement.
                // StockMovement stores Math.abs(quantity), so we need to infer sign from context or store it.
                // Let's improve recordMovement to use the 'quantity' as the actual delta.

                // For now, let's assume we can deduce the sign from the previous vs new
                const originalDelta = movement.newQty - movement.previousQty;
                const revertDelta = -originalDelta;

                await this.recordMovement(db, {
                    itemId: movement.itemId,
                    quantity: revertDelta,
                    type: 'Adjustment', // Or 'Reversion' if added to enum
                    referenceType: `revert_${referenceType}`,
                    referenceId,
                    companyId,
                    createdById,
                    notes: notes || `Reverting movement ID ${movement.id}`,
                    warehouseId: movement.warehouseId,
                    batchId: movement.batchId
                });
            }
        };

        if (tx) {
            await executeReversion(tx);
        } else {
            await prisma.$transaction(async (newTx) => {
                await executeReversion(newTx);
            });
        }
    },

    /**
     * Calculates the current valuation of an item using FIFO or Weighted Average
     * @param {string} itemId 
     * @param {string} companyId 
     * @returns {Promise<object>} - { totalValue, averageCost, method }
     */
    async calculateValuation(itemId, companyId) {
        const item = await prisma.item.findUnique({
            where: { id: itemId },
            select: {
                quantity: true,
                valuationMethod: true,
                rate: true // Standard rate fallback
            }
        });

        if (!item) throw new Error("Item not found");

        const currentQty = item.quantity || 0;
        if (currentQty <= 0) return { totalValue: 0, averageCost: 0, method: item.valuationMethod };

        // Get all inward movements (Purchase, Adjustment, Return)
        const inwardMovements = await prisma.stockMovement.findMany({
            where: {
                itemId,
                companyId,
                type: { in: ['Purchase', 'Adjustment', 'Return'] },
                quantity: { gt: 0 }
            },
            orderBy: { createdAt: 'desc' } // For FIFO we actually need the latest inward that makes up the stock
        });

        if (item.valuationMethod === 'WeightedAverage') {
            const totalInwardValue = inwardMovements.reduce((sum, m) => sum + (m.quantity * (m.unitCost || 0)), 0);
            const totalInwardQty = inwardMovements.reduce((sum, m) => sum + m.quantity, 0);
            const avgCost = totalInwardQty > 0 ? totalInwardValue / totalInwardQty : item.rate;

            return {
                totalValue: Math.round(currentQty * avgCost * 100) / 100,
                averageCost: Math.round(avgCost * 100) / 100,
                method: 'WeightedAverage'
            };
        }

        // FIFO Logic (First In First Out)
        // To find current value, we take the LATEST purchases that sum up to currentQty
        let remainingToValue = currentQty;
        let totalValue = 0;

        for (const move of inwardMovements) {
            const take = Math.min(remainingToValue, move.quantity);
            totalValue += take * (move.unitCost || item.rate);
            remainingToValue -= take;
            if (remainingToValue <= 0) break;
        }

        // If inward movements don't cover currentQty (shouldn't happen with clean data), fallback to rate
        if (remainingToValue > 0) {
            totalValue += remainingToValue * item.rate;
        }

        return {
            totalValue: Math.round(totalValue * 100) / 100,
            averageCost: Math.round((totalValue / currentQty) * 100) / 100,
            method: 'FIFO'
        };
    }
};

export default InventoryService;
