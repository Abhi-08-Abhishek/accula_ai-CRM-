import express from 'express';
import * as revaluationController from '../../controllers/accounting/revaluationController.js';
import { unifiedAuth } from '../../common/middleware/authMiddleware.js';

const router = express.Router();

/**
 * @route   GET /api/v1/accounting/revaluation/preview
 * @desc    Preview revaluation impact
 * @access  Private
 */
router.get('/preview', unifiedAuth, revaluationController.previewRevaluation);

/**
 * @route   POST /api/v1/accounting/revaluation/run
 * @desc    Run revaluation and post entries
 * @access  Private
 */
router.post('/run', unifiedAuth, revaluationController.runRevaluation);

export default router;
