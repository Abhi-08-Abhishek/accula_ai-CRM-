import express from 'express';
import workflowController from '../../controllers/workflow/workflowController.js';
import { tenantAuth } from '../../middleware/company/authMiddleware.js';

const router = express.Router();

// All routes require authentication
router.use(tenantAuth);

// ============================================
// METADATA
// ============================================
router.get('/options', workflowController.getWorkflowOptions);

// ============================================
// WORKFLOW CRUD
// ============================================
router.get('/', workflowController.getAllWorkflows);
router.post('/', workflowController.createWorkflow);
router.get('/executions', workflowController.getExecutionHistory);
router.get('/:id', workflowController.getWorkflowById);
router.put('/:id', workflowController.updateWorkflow);
router.delete('/:id', workflowController.deleteWorkflow);

// ============================================
// WORKFLOW ACTIONS
// ============================================
router.post('/:id/toggle', workflowController.toggleWorkflow);
router.post('/:id/trigger', workflowController.manualTrigger);

export default router;
