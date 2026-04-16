import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("category-controller");

/**
 * Create a new product category
 * POST /api/v1/categories
 */
export const createCategory = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Company ID required" });
        }

        const { name, description, parentId, icon, color, sortOrder = 0 } = req.body;

        if (!name || name.trim() === "") {
            return res.status(400).json({ success: false, message: "Category name is required" });
        }

        // Check if category name already exists for this company
        const existing = await prisma.productCategory.findFirst({
            where: {
                companyId,
                name: name.trim()
            }
        });

        if (existing) {
            return res.status(400).json({
                success: false,
                message: "Category with this name already exists"
            });
        }

        // Verify parent exists if provided
        if (parentId) {
            const parent = await prisma.productCategory.findFirst({
                where: { id: parentId, companyId }
            });

            if (!parent) {
                return res.status(404).json({ success: false, message: "Parent category not found" });
            }
        }

        const category = await prisma.productCategory.create({
            data: {
                companyId,
                name: name.trim(),
                description: description || null,
                parentId: parentId || null,
                icon: icon || null,
                color: color || null,
                sortOrder
            },
            include: {
                parent: { select: { id: true, name: true } }
            }
        });

        logger.info("Category created", { categoryId: category.id, companyId });

        res.status(201).json({
            success: true,
            message: "Category created successfully",
            category
        });
    } catch (err) {
        logger.error("Create category failed", { error: err.message });
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get all categories for a company (tree structure)
 * GET /api/v1/categories
 */
export const getCategories = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Company ID required" });
        }

        const { flat = "false" } = req.query;

        // Get all categories for this company
        const categories = await prisma.productCategory.findMany({
            where: { companyId, isActive: true },
            include: {
                _count: { select: { items: true } },
                parent: { select: { id: true, name: true } }
            },
            orderBy: [{ sortOrder: "asc" }, { name: "asc" }]
        });

        // If flat requested, return as-is
        if (flat === "true") {
            return res.json({ success: true, categories });
        }

        // Build tree structure
        const categoryMap = new Map();
        const rootCategories = [];

        categories.forEach(cat => {
            categoryMap.set(cat.id, { ...cat, children: [] });
        });

        categories.forEach(cat => {
            const category = categoryMap.get(cat.id);
            if (cat.parentId && categoryMap.has(cat.parentId)) {
                categoryMap.get(cat.parentId).children.push(category);
            } else {
                rootCategories.push(category);
            }
        });

        res.json({
            success: true,
            categories: rootCategories,
            total: categories.length
        });
    } catch (err) {
        logger.error("Get categories failed", { error: err.message });
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get a single category by ID with its products
 * GET /api/v1/categories/:id
 */
export const getCategoryById = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Company ID required" });
        }

        const category = await prisma.productCategory.findFirst({
            where: { id, companyId },
            include: {
                parent: { select: { id: true, name: true } },
                children: {
                    where: { isActive: true },
                    select: { id: true, name: true, _count: { select: { items: true } } }
                },
                items: {
                    take: 50,
                    orderBy: { title: "asc" },
                    select: { id: true, title: true, sku: true, rate: true, unit: true, quantity: true }
                },
                _count: { select: { items: true } }
            }
        });

        if (!category) {
            return res.status(404).json({ success: false, message: "Category not found" });
        }

        res.json({ success: true, category });
    } catch (err) {
        logger.error("Get category failed", { error: err.message });
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Update a category
 * PUT /api/v1/categories/:id
 */
export const updateCategory = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;
        const { id } = req.params;
        const { name, description, parentId, icon, color, isActive, sortOrder } = req.body;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Company ID required" });
        }

        const existing = await prisma.productCategory.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Category not found" });
        }

        // Check name uniqueness if name is being changed
        if (name && name.trim() !== existing.name) {
            const duplicate = await prisma.productCategory.findFirst({
                where: {
                    companyId,
                    name: name.trim(),
                    id: { not: id }
                }
            });

            if (duplicate) {
                return res.status(400).json({
                    success: false,
                    message: "Category with this name already exists"
                });
            }
        }

        // Prevent circular parent reference
        if (parentId && parentId === id) {
            return res.status(400).json({
                success: false,
                message: "Category cannot be its own parent"
            });
        }

        const category = await prisma.productCategory.update({
            where: { id },
            data: {
                name: name ? name.trim() : undefined,
                description: description !== undefined ? description : undefined,
                parentId: parentId !== undefined ? parentId : undefined,
                icon: icon !== undefined ? icon : undefined,
                color: color !== undefined ? color : undefined,
                isActive: isActive !== undefined ? isActive : undefined,
                sortOrder: sortOrder !== undefined ? sortOrder : undefined
            },
            include: {
                parent: { select: { id: true, name: true } }
            }
        });

        logger.info("Category updated", { categoryId: id, companyId });

        res.json({
            success: true,
            message: "Category updated successfully",
            category
        });
    } catch (err) {
        logger.error("Update category failed", { error: err.message });
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Delete a category (soft delete or hard delete if no products)
 * DELETE /api/v1/categories/:id
 */
export const deleteCategory = async (req, res) => {
    try {
        const companyId = req.auth?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "Company ID required" });
        }

        const category = await prisma.productCategory.findFirst({
            where: { id, companyId },
            include: {
                _count: { select: { items: true, children: true } }
            }
        });

        if (!category) {
            return res.status(404).json({ success: false, message: "Category not found" });
        }

        // Check if category has products or children
        if (category._count.items > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete category with ${category._count.items} products. Move or delete products first.`
            });
        }

        if (category._count.children > 0) {
            return res.status(400).json({
                success: false,
                message: `Cannot delete category with ${category._count.children} sub-categories. Delete sub-categories first.`
            });
        }

        await prisma.productCategory.delete({ where: { id } });

        logger.info("Category deleted", { categoryId: id, companyId });

        res.json({ success: true, message: "Category deleted successfully" });
    } catch (err) {
        logger.error("Delete category failed", { error: err.message });
        res.status(500).json({ success: false, message: err.message });
    }
};
