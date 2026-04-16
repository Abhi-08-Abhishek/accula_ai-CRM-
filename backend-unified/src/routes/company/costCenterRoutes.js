import express from 'express';
import * as costCenterController from '../../controllers/company/costCenterController.js';
import { unifiedAuth } from '../../common/middleware/authMiddleware.js';

const router = express.Router();

/**
 * @route   GET /api/v1/companies/cost-centers
 * @desc    Get all cost centers
 * @access  Private
 */
router.get('/', unifiedAuth, costCenterController.getCostCenters);

/**
 * @route   GET /api/v1/companies/cost-centers/:id
 * @desc    Get cost center by ID
 * @access  Private
 */
router.get('/:id', unifiedAuth, costCenterController.getCostCenterById);

/**
 * @route   POST /api/v1/companies/cost-centers
 * @desc    Create a new cost center
 * @access  Private
 */
router.post('/', unifiedAuth, costCenterController.createCostCenter);

/**
 * @route   PUT /api/v1/companies/cost-centers/:id
 * @desc    Update a cost center
 * @access  Private
 */
router.put('/:id', unifiedAuth, costCenterController.updateCostCenter);

/**
 * @route   DELETE /api/v1/companies/cost-centers/:id
 * @desc    Delete or deactivate a cost center
 * @access  Private
 */
router.delete('/:id', unifiedAuth, costCenterController.deleteCostCenter);

/**
 * @route   GET /api/v1/companies/cost-centers/:id/report
 * @desc    Get cost center performance report
 * @access  Private
 */
router.get('/:id/report', unifiedAuth, costCenterController.getCostCenterReport);

export default router;
