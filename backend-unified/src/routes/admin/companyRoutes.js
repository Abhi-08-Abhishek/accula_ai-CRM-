// src/routes/companyRoutes.js
import express from 'express';
import companyController from '../../controllers/admin/companyController.js';
import { adminServiceAuth, requireSuperAdmin } from '../../middleware/admin/adminAuth.js';

const router = express.Router();

// All routes require admin authentication (unifiedAuth must be called first)
router.use(adminServiceAuth);

// Company management routes
router.get('/companies', companyController.getAllCompanies);
router.get('/companies/stats', companyController.getCompanyStats);
router.get('/companies/trial', companyController.getTrialCompanies);
router.get('/companies/paid', companyController.getPaidCompanies);
router.get('/companies/:id', companyController.getCompanyById);
router.get('/companies/:id/users', companyController.getCompanyUsers);
router.post('/companies/:id/users', companyController.addUserToCompany);
router.put('/companies/:id/users/:userId', companyController.updateCompanyUserRole);
router.delete('/companies/:id/users/:userId', companyController.removeUserFromCompany);
router.put('/companies/:id', companyController.updateCompany);
router.delete('/companies/:id', requireSuperAdmin, companyController.deleteCompany);

// User management routes (SaaS admin)
router.get('/users', companyController.getAllUsers);
router.post('/users/:id/impersonate', requireSuperAdmin, companyController.impersonateUser);
router.post('/users/:id/reset-password', requireSuperAdmin, companyController.resetUserPassword);
router.delete('/users/:id', requireSuperAdmin, companyController.deleteUser);

// Employee management routes (SaaS admin)
router.get('/employees', companyController.getAllEmployees);
router.delete('/employees/:id', requireSuperAdmin, companyController.deleteEmployee);

// Team management routes (SaaS admin)
router.get('/teams', companyController.getAllTeams);
router.post('/teams', companyController.createTeam);
router.delete('/teams/:id', requireSuperAdmin, companyController.deleteTeam);

export default router;
