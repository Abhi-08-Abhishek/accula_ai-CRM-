// src/routes/adminPlanRoutes.js - Admin plan management routes
import express from 'express';
import planController from '../../controllers/admin/planController.js';
import { adminServiceAuth } from '../../middleware/admin/adminAuth.js';

const router = express.Router();

// All routes require admin auth (unifiedAuth must be called first)
router.use(adminServiceAuth);

// Admin Plan CRUD operations (mounted at /api/admin/plans)
router.get('/', planController.getAllPlans);
router.get('/:id', planController.getPlanById);
router.post('/', planController.createPlan);
router.put('/:id', planController.updatePlan);
router.delete('/:id', planController.deletePlan);

// Seed default plans
router.post('/seed', planController.seedPlans);

export default router;
