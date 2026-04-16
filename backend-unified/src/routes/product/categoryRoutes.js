import express from "express";
import {
    createCategory,
    getCategories,
    getCategoryById,
    updateCategory,
    deleteCategory,
} from "../../controllers/product/categoryController.js";
import { unifiedAuth } from "../../common/middleware/authMiddleware.js";

const router = express.Router();

// All routes require authentication
router.use(unifiedAuth);

// CRUD routes
router.post("/", createCategory);           // Create category
router.get("/", getCategories);             // List all (tree structure)
router.get("/:id", getCategoryById);        // Get single with products
router.put("/:id", updateCategory);         // Update category
router.delete("/:id", deleteCategory);      // Delete category

export default router;
