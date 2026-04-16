import express from 'express';
import assetController from '../../controllers/asset/fixedAssetController.js';
import { tenantAuth } from '../../middleware/company/authMiddleware.js';

const router = express.Router();

// All routes require authentication
router.use(tenantAuth);

// ============================================
// FIXED ASSET CRUD
// ============================================
router.get('/', assetController.getAllAssets);
router.post('/', assetController.createAsset);
router.get('/:id', assetController.getAssetById);
router.put('/:id', assetController.updateAsset);
router.delete('/:id', assetController.deleteAsset);

// ============================================
// DEPRECIATION
// ============================================
router.post('/:id/depreciate', assetController.runDepreciationForAsset);
router.post('/depreciate/all', assetController.runMonthlyDepreciation);
router.get('/:id/schedule', assetController.getDepreciationSchedule);

// ============================================
// DISPOSAL
// ============================================
router.post('/:id/dispose', assetController.disposeAsset);

// ============================================
// REPORTS
// ============================================
router.get('/reports/register', assetController.getAssetRegister);

export default router;
