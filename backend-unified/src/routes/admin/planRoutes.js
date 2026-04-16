// src/routes/planRoutes.js
import express from 'express';
import planController from '../../controllers/admin/planController.js';
import { adminServiceAuth } from '../../middleware/admin/adminAuth.js';

const router = express.Router();

// PUBLIC: Get all active plans (no auth required for users browsing plans)
router.get('/', planController.getAllPlans);
router.get('/:id', planController.getPlanById);

// ADMIN: Plan CRUD operations (require admin auth - unifiedAuth must be called first)
router.use(adminServiceAuth);
router.post('/', planController.createPlan);
router.put('/:id', planController.updatePlan);
router.delete('/:id', planController.deletePlan);

// Seed default plans (admin only)
router.post('/seed', planController.seedPlans);

export default router;
