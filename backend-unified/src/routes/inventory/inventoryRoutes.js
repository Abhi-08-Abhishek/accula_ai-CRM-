import express from 'express';
import inventoryController from '../../controllers/inventory/inventoryController.js';
import { buildContext } from '../../middleware/invoice/permissionMiddleware.js';

const router = express.Router();

// All routes require authentication
router.use(buildContext);

// ============================================
// WAREHOUSE ROUTES
// ============================================
router.get('/warehouses', inventoryController.getAllWarehouses);
router.post('/warehouses', inventoryController.createWarehouse);
router.put('/warehouses/:id', inventoryController.updateWarehouse);
router.delete('/warehouses/:id', inventoryController.deleteWarehouse);

// ============================================
// INVENTORY DASHBOARD & REPORTS
// ============================================
router.get('/overview', inventoryController.getInventoryOverview);
router.get('/low-stock', inventoryController.getLowStockAlerts);
router.get('/valuation', inventoryController.getInventoryValuation);

// ============================================
// STOCK ADJUSTMENTS
// ============================================
router.post('/items/:itemId/adjust', inventoryController.adjustStock);
router.get('/items/:itemId/history', inventoryController.getStockHistory);
router.put('/items/:itemId/reorder-point', inventoryController.setReorderConfig);
router.post('/bulk-reorder-points', inventoryController.bulkSetReorderPoints);

export default router;
