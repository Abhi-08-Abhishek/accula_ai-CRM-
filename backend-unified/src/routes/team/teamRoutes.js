// src/routes/teamRoutes.js
import express from "express";
import {
  getEmployeeProfile,
  loginEmployee,
  refreshEmployeeToken,
  logoutEmployee,
  getEmployeeAccess,
} from "../../controllers/team/teamController.js";
import { buildContext } from "../../middleware/team/permissionMiddleware.js";
import { loginRateLimiter } from "../../common/middleware/rateLimiter.js";

// Public routes: no auth/token required (with rate limiting)
const publicTeamRouter = express.Router();
publicTeamRouter.post("/employee/login", loginRateLimiter, loginEmployee);

// Protected routes: require unifiedAuth at app level + buildContext
const protectedTeamRouter = express.Router();

// Attach context AFTER unifiedAuth has populated req.auth
protectedTeamRouter.use(buildContext);

// Employee profile and auth routes
protectedTeamRouter.get("/profile", getEmployeeProfile);
protectedTeamRouter.get("/employee/access", getEmployeeAccess);
protectedTeamRouter.get("/employee/:employeeId", getEmployeeProfile);
protectedTeamRouter.post("/employee/logout", logoutEmployee);
protectedTeamRouter.post("/employee/refresh", refreshEmployeeToken);

export { publicTeamRouter, protectedTeamRouter };


