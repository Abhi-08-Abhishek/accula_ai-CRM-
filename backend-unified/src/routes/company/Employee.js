import express from "express";
import {
   createEmployee,
   createTeam,
   getTeams,
   addEmployeeToTeam,
   removeEmployeeFromTeam,
   updateTeamPermissions,
   getTeamMembers,
   getEmployees,
   updateEmployee,
   deleteEmployee,
   updateTeam,
   deleteTeam,
} from "../../controllers/company/Employee.js";

import { tenantAuth } from "../../middleware/company/authMiddleware.js";
import { requirePermission } from "../../middleware/company/permissionMiddleware.js";
import { checkTeamLimit, requireService } from "../../common/middleware/subscriptionMiddleware.js";

const router = express.Router();

// Apply tenantAuth to all routes
router.use(tenantAuth);

/* ----------------------------------------------------
   EMPLOYEE CRUD ROUTES (Employee-only, permission based)
----------------------------------------------------- */
router.post("/employee", requirePermission("employee", "create"), createEmployee);
router.get("/employee", requirePermission("employee", "read"), getEmployees);
router.put("/employee/:employeeId", requirePermission("employee", "update"), updateEmployee);
router.delete("/employee/:employeeId", requirePermission("employee", "delete"), deleteEmployee);

/* ----------------------------------------------------
   TEAM ROUTES
----------------------------------------------------- */

// Team creation requires team-service enabled and team limit check
router.post("/teams", requirePermission("team", "create"), requireService("team-service"), checkTeamLimit, createTeam);
router.get("/getTeams", requirePermission("team", "read"), getTeams);
router.post("/teams/member", requirePermission("team", "update"), addEmployeeToTeam);
router.post("/team/removeEmployee", requirePermission("team", "delete"), removeEmployeeFromTeam);
router.get("/teams/:teamId/members", requirePermission("team", "read"), getTeamMembers);

// EMPLOYEE PERMISSION REQUIRED FOR MODIFYING TEAMS
router.put("/teams/:id", requirePermission("team", "update"), updateTeam);
router.delete("/teams/:id", requirePermission("team", "delete"), deleteTeam);

// TEAM PERMISSIONS UPDATE (Employee only)
router.put("/teams/:id/permissions", requirePermission("team", "update"), updateTeamPermissions);

export default router;
