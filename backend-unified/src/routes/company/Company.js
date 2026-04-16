// routes/companyRoutes.js
import express from "express";
import {
  createCompany,
  listCompanies,
  switchCompany,
  updateCompany,
  deleteCompany,
  getCompanyById
} from "../../controllers/company/Company.js";

import { requirePermission } from "../../middleware/company/permissionMiddleware.js";
import { tenantAuth, userAuth } from "../../middleware/company/authMiddleware.js";
import { checkCompanyLimit } from "../../common/middleware/subscriptionMiddleware.js";

const router = express.Router();

// Company creation - uses userAuth (no companyId required) + checkCompanyLimit
// This allows first company creation during signup while enforcing plan limits
router.post("/company/create", userAuth, checkCompanyLimit, createCompany);

// List companies - uses userAuth (user may not have active company)
router.get("/company/list", userAuth, listCompanies);

// Switch company - uses userAuth 
router.post("/company/switch", userAuth, switchCompany);

// Routes that require active company (tenantAuth)
router.get("/company/:companyId", tenantAuth, requirePermission('company', 'view'), getCompanyById);
router.put("/company/:companyId", tenantAuth, updateCompany);
router.delete("/company/:companyId", tenantAuth, deleteCompany);

export default router;
