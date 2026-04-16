import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("item-controller");

// ✅ Create Item (supports both admin with userId and employee without)
export const createItem = async (req, res) => {
  try {
    const { title, description, quantity, rate, gstRate, categoryId, sku, hsnCode, unit, unitId, warehouseId } = req.body;
    const { userId, employeeId, companyId } = req.auth;

    if (!companyId)
      return res.status(400).json({ success: false, message: "No active company selected" });

    // Handle createdById: use userId if available, otherwise lookup company creator
    let createdById = userId;
    if (!createdById) {
      // Employee doesn't have userId, use company's creator
      const company = await prisma.company.findUnique({
        where: { id: companyId },
        select: { createdById: true }
      });
      if (!company || !company.createdById) {
        return res.status(400).json({ success: false, message: "Company creator not found" });
      }
      createdById = company.createdById;
    }

    // Verify category exists if provided
    if (categoryId) {
      const category = await prisma.productCategory.findFirst({
        where: { id: categoryId, companyId }
      });
      if (!category) {
        return res.status(404).json({ success: false, message: "Category not found" });
      }
    }

    // Check SKU uniqueness if provided
    if (sku) {
      const existingSku = await prisma.item.findFirst({
        where: { companyId, sku: sku.trim() }
      });
      if (existingSku) {
        return res.status(400).json({ success: false, message: "SKU already exists" });
      }
    }

    const item = await prisma.item.create({
      data: {
        title,
        description: description || null,
        quantity: parseFloat(quantity) || 0,
        rate: parseFloat(rate),
        gstRate: isNaN(parseFloat(gstRate)) ? 0 : parseFloat(gstRate),
        unit: unit || "pcs",
        sku: sku ? sku.trim() : null,
        hsnCode: hsnCode || null,
        categoryId: categoryId || null,
        unitId: unitId || null,
        warehouseId: warehouseId || null,
        createdById,
        companyId,
      },
      include: {
        category: { select: { id: true, name: true } },
        unitRel: { select: { id: true, name: true, abbreviation: true } },
        warehouse: { select: { id: true, name: true, code: true, isPrimary: true } }
      }
    });

    res.status(201).json({ success: true, item });
  } catch (err) {
    console.error("❌ createItem error:", err.message || err);
    res.status(500).json({ success: false, message: err.message });
  }
};


// ✅ Get All Items
export const getAllItems = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    if (!companyId)
      return res.status(401).json({ success: false, message: "Unauthorized or no active company" });

    const { page = 1, limit = 25, search = "", categoryId } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where = {
      companyId,
      ...(categoryId && { categoryId }),
      ...(search && {
        OR: [
          { title: { contains: search, mode: "insensitive" } },
          { description: { contains: search, mode: "insensitive" } },
          { sku: { contains: search, mode: "insensitive" } },
        ],
      }),
    };

    const [items, total] = await Promise.all([
      prisma.item.findMany({
        where,
        include: {
          category: { select: { id: true, name: true } },
          unitRel: { select: { id: true, name: true, abbreviation: true } },
          warehouse: { select: { id: true, name: true, code: true, isPrimary: true } }
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: Number(limit),
      }),
      prisma.item.count({ where }),
    ]);

    res.json({ success: true, items, total, page: Number(page), limit: Number(limit) });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error fetching items" });
  }
};

// ✅ Get Item by ID
export const getItemById = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    const item = await prisma.item.findFirst({
      where: { id: req.params.id, companyId },
      include: {
        category: { select: { id: true, name: true } },
        unitRel: { select: { id: true, name: true, abbreviation: true } },
        warehouse: { select: { id: true, name: true, code: true, isPrimary: true } }
      }
    });

    if (!item)
      return res.status(404).json({ success: false, message: "Item not found" });

    res.json({ success: true, item });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error fetching item" });
  }
};

// ✅ Update Item
export const updateItem = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    const { title, description, quantity, rate, gstRate, categoryId, sku, hsnCode, unit, unitId, warehouseId } = req.body;

    const existing = await prisma.item.findFirst({
      where: { id: req.params.id, companyId },
    });

    if (!existing)
      return res.status(404).json({ success: false, message: "Item not found" });

    // Check SKU uniqueness if changed
    if (sku && sku.trim() !== existing.sku) {
      const existingSku = await prisma.item.findFirst({
        where: { companyId, sku: sku.trim(), id: { not: req.params.id } }
      });
      if (existingSku) {
        return res.status(400).json({ success: false, message: "SKU already exists" });
      }
    }

    // Verify category if provided
    if (categoryId && categoryId !== existing.categoryId) {
      const category = await prisma.productCategory.findFirst({
        where: { id: categoryId, companyId }
      });
      if (!category) {
        return res.status(404).json({ success: false, message: "Category not found" });
      }
    }

    const updateData = {};
    if (title !== undefined) updateData.title = title;
    if (description !== undefined) updateData.description = description;
    if (quantity !== undefined) updateData.quantity = parseFloat(quantity) || 0;
    if (rate !== undefined) updateData.rate = parseFloat(rate) || 0;
    if (gstRate !== undefined) updateData.gstRate = parseFloat(gstRate);
    if (unit !== undefined) updateData.unit = unit;
    if (sku !== undefined) updateData.sku = sku ? sku.trim() : null;
    if (hsnCode !== undefined) updateData.hsnCode = hsnCode;
    if (categoryId !== undefined) updateData.categoryId = categoryId;
    if (unitId !== undefined) updateData.unitId = unitId;
    if (warehouseId !== undefined) updateData.warehouseId = warehouseId || null;

    const item = await prisma.item.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        category: { select: { id: true, name: true } },
        unitRel: { select: { id: true, name: true, abbreviation: true } },
        warehouse: { select: { id: true, name: true, code: true, isPrimary: true } }
      }
    });

    res.json({ success: true, message: "Item updated successfully", item });
  } catch (err) {
    res.status(500).json({ success: false, message: "Error updating item" });
  }
};

// ✅ Delete Item
export const deleteItem = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    const existing = await prisma.item.findFirst({
      where: { id: req.params.id, companyId },
    });

    if (!existing)
      return res.status(404).json({ success: false, message: "Item not found" });

    await prisma.item.delete({ where: { id: req.params.id } });

    res.json({ success: true, message: "Item deleted successfully" });
  } catch (err) {
    res.status(500).json("Error deleting item");
  }
};


// ============================================
// STOCK ADJUSTMENTS
// ============================================

/**
 * Adjust stock quantity for an item
 * Supports add/remove with reason tracking
 */
export const adjustStock = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;
    const { id } = req.params;
    const { adjustmentType, quantity, reason, notes } = req.body;

    if (!companyId)
      return res.status(400).json({ success: false, message: "No active company selected" });

    if (!adjustmentType || !['add', 'remove', 'set'].includes(adjustmentType))
      return res.status(400).json({ success: false, message: "Invalid adjustment type. Use 'add', 'remove', or 'set'" });

    if (quantity === undefined || isNaN(parseFloat(quantity)))
      return res.status(400).json({ success: false, message: "Quantity is required" });

    const item = await prisma.item.findFirst({
      where: { id, companyId }
    });

    if (!item)
      return res.status(404).json({ success: false, message: "Item not found" });

    const adjustQty = parseFloat(quantity);
    let newQuantity;

    switch (adjustmentType) {
      case 'add':
        newQuantity = (item.quantity || 0) + adjustQty;
        break;
      case 'remove':
        newQuantity = Math.max(0, (item.quantity || 0) - adjustQty);
        break;
      case 'set':
        newQuantity = adjustQty;
        break;
    }

    // Update item quantity
    const updatedItem = await prisma.item.update({
      where: { id },
      data: { quantity: newQuantity },
      include: { category: { select: { id: true, name: true } } }
    });

    // Log the adjustment (using a simple approach - could be extended to a separate StockAdjustment model)
    logger.info(`Stock adjusted: ${item.title} | ${adjustmentType} ${adjustQty} | Old: ${item.quantity} → New: ${newQuantity}`);

    res.json({
      success: true,
      message: `Stock ${adjustmentType === 'add' ? 'increased' : adjustmentType === 'remove' ? 'decreased' : 'set'} successfully`,
      item: updatedItem,
      adjustment: {
        previousQuantity: item.quantity || 0,
        newQuantity,
        adjustmentType,
        adjustedQuantity: adjustQty,
        reason,
        notes,
        adjustedAt: new Date()
      }
    });
  } catch (err) {
    console.error("❌ adjustStock error:", err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};



/**
 * Get low stock items (below reorder level or quantity = 0)
 */
export const getLowStockItems = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { threshold = 10 } = req.query;

    logger.info(`📦 [getLowStockItems] Called - companyId: ${companyId}, threshold: ${threshold}`);

    if (!companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    // Fetch items that are below the global threshold OR have a reorder point set
    const allPotentiallyLow = await prisma.item.findMany({
      where: {
        companyId,
        OR: [
          { quantity: { lte: parseFloat(threshold) } },
          { reorderPoint: { not: null } }
        ]
      },
      include: {
        category: { select: { id: true, name: true } }
      },
      orderBy: { quantity: 'asc' }
    });

    // Precise filtering: quantity <= reorderPoint (if set) OR quantity <= threshold
    const lowStockItems = allPotentiallyLow.filter(i => {
      const limit = i.reorderPoint !== null ? i.reorderPoint : parseFloat(threshold);
      return (i.quantity || 0) <= limit;
    });

    logger.info(`Found low stock items: ${lowStockItems.length}`);

    // Categorize by severity using reorderPoint logic
    const outOfStock = lowStockItems.filter(i => (i.quantity || 0) <= 0);
    const lowStock = lowStockItems.filter(i => {
      const limit = i.reorderPoint !== null ? i.reorderPoint : parseFloat(threshold);
      return (i.quantity || 0) > 0 && (i.quantity || 0) <= limit;
    });

    logger.info(`📦 [getLowStockItems] Summary: outOfStock: ${outOfStock.length}, lowStock: ${lowStock.length}, total: ${lowStockItems.length}`);

    res.json({
      success: true,
      items: lowStockItems,
      summary: {
        total: lowStockItems.length,
        outOfStock: outOfStock.length,
        lowStock: lowStock.length
      },
      outOfStock,
      lowStock
    });
  } catch (err) {
    console.error('📦 getLowStockItems ERROR:', err);
    res.status(500).json({ success: false, message: err.message });
  }
};


/**
 * Get inventory summary/dashboard
 */
export const getInventorySummary = async (req, res) => {
  try {
    const { companyId } = req.auth;

    if (!companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const items = await prisma.item.findMany({
      where: { companyId },
      include: { category: { select: { id: true, name: true } } }
    });

    // Calculate summaries
    const totalItems = items.length;
    const totalValue = items.reduce((sum, i) => sum + ((i.quantity || 0) * (i.rate || 0)), 0);
    const totalQuantity = items.reduce((sum, i) => sum + (i.quantity || 0), 0);
    const outOfStock = items.filter(i => !i.quantity || i.quantity === 0).length;
    const lowStock = items.filter(i => {
      const threshold = i.reorderPoint !== null ? i.reorderPoint : 10;
      return (i.quantity || 0) > 0 && (i.quantity || 0) <= threshold;
    }).length;

    // Group by category
    const byCategory = {};
    items.forEach(item => {
      const catName = item.category?.name || 'Uncategorized';
      if (!byCategory[catName]) {
        byCategory[catName] = { name: catName, count: 0, quantity: 0, value: 0 };
      }
      byCategory[catName].count += 1;
      byCategory[catName].quantity += item.quantity || 0;
      byCategory[catName].value += (item.quantity || 0) * (item.rate || 0);
    });

    // Top items by value
    const topByValue = [...items]
      .map(i => ({ ...i, totalValue: (i.quantity || 0) * (i.rate || 0) }))
      .sort((a, b) => b.totalValue - a.totalValue)
      .slice(0, 10);

    res.json({
      success: true,
      summary: {
        totalItems,
        totalQuantity,
        totalValue,
        outOfStock,
        lowStock,
        inStock: totalItems - outOfStock
      },
      byCategory: Object.values(byCategory).sort((a, b) => b.value - a.value),
      topByValue
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
