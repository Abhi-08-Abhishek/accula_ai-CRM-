// team-service/src/middleware/requirePermission.js
import { permissionService } from "../../common/services/permissionService.js";

export function requirePermission(resource, action) {
  return async (req, res, next) => {
    try {
      const { tokenType, userId, employeeId, companyId, role } = req.auth;

      // ---------------------------------------------------
      // 1️⃣ ADMIN → ALWAYS ALLOWED
      // ---------------------------------------------------
      if (tokenType === "user" || userId) {
        return next();
      }

      // ---------------------------------------------------
      // 2️⃣ EMPLOYEE MUST HAVE employeeId + companyId
      // ---------------------------------------------------
      if (tokenType !== "employee" || !employeeId || !companyId) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized: missing employee identity",
        });
      }

      // ---------------------------------------------------
      // 3️⃣ TEAM LEADER SPECIAL OVERRIDE (if required)
      // Example: leaders always have full access to team resource
      // ---------------------------------------------------
      if (resource === "team" && role === "leader") {
        return next();
      }

      // ---------------------------------------------------
      // 4️⃣ STANDARD PERMISSION CHECK
      // ---------------------------------------------------
      const allowed = await permissionService.hasPermission(
        employeeId,
        companyId,
        resource,
        action
      );

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: `Permission denied: ${resource}:${action}`,
        });
      }

      return next();
    } catch (err) {
      console.error("requirePermission error:", err);
      return res.status(500).json({
        success: false,
        message: "Permission system error",
      });
    }
  };
}

/**
 * Middleware that allows access if employee has ANY permission on a resource
 * Used for list endpoints - if employee can create/edit/delete, they can view the list
 */
export function requireAnyPermission(resource) {
  return async (req, res, next) => {
    try {
      const { tokenType, userId, employeeId, companyId } = req.auth || {};

      // ADMIN BYPASS
      if (tokenType === "user" || userId) {
        return next();
      }

      // EMPLOYEE MUST HAVE employeeId + companyId
      if (tokenType !== "employee" || !employeeId || !companyId) {
        return res.status(403).json({
          success: false,
          message: "Unauthorized: missing employee identity",
        });
      }

      // CHECK ANY PERMISSION ON RESOURCE
      const allowed = await permissionService.hasAnyPermission(
        employeeId,
        companyId,
        resource
      );

      if (!allowed) {
        return res.status(403).json({
          success: false,
          message: `No permissions for resource: ${resource}`,
        });
      }

      return next();
    } catch (err) {
      console.error("requireAnyPermission error:", err);
      return res.status(500).json({
        success: false,
        message: "Permission system error",
      });
    }
  };
}
