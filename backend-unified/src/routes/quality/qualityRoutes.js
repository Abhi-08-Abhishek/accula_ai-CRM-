import express from 'express';
import qualityController from '../../controllers/quality/qualityController.js';
import { unifiedAuth } from '../../common/middleware/authMiddleware.js';

const router = express.Router();

router.post('/testing', unifiedAuth, qualityController.createQualityTest);
router.get('/testing', unifiedAuth, qualityController.getQualityTests);
router.get('/testing/batch/:batchId', unifiedAuth, qualityController.getQualityTestsByBatch);
router.get('/analytics/quality-metrics', unifiedAuth, qualityController.getQualityMetrics);

export default router;
