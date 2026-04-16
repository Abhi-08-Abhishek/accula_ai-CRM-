import express from 'express';
import projectController from '../../controllers/project/projectController.js';
import { tenantAuth } from '../../middleware/company/authMiddleware.js';

const router = express.Router();

// All routes require authentication
router.use(tenantAuth);

// ============================================
// PROJECT ROUTES
// ============================================
router.get('/', projectController.getAllProjects);
router.post('/', projectController.createProject);
router.get('/:id', projectController.getProjectById);
router.put('/:id', projectController.updateProject);
router.delete('/:id', projectController.deleteProject);

// Billing Summary
router.get('/:id/billing', projectController.getProjectBillingSummary);

// ============================================
// MILESTONE ROUTES
// ============================================
router.post('/:projectId/milestones', projectController.createMilestone);
router.put('/milestones/:id', projectController.updateMilestone);
router.delete('/milestones/:id', projectController.deleteMilestone);
router.post('/milestones/:id/complete', projectController.completeMilestone);

// ============================================
// PROGRESS INVOICING
// ============================================
router.post('/milestones/:milestoneId/invoice', projectController.invoiceMilestone);

export default router;
