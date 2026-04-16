import { permissionService } from "../../common/services/permissionService.js";

/**
 * Enhanced permission middleware for invoice service
 */
export const requirePermission = (resource, action) => {
  return async (req, res, next) => {
    const startTime = Date.now();

    try {
      // FIXED: Always prefer req.context
      const ctx = req.context || req.auth;

      const {
        tokenType = null,
        userId = null,
        employeeId = null,
        companyId = null
      } = ctx;

      // 1️⃣ ADMIN BYPASS
      if (tokenType === "user" || userId) {
        req.permissionCheckTime = Date.now() - startTime;
        return next();
      }

      // 2️⃣ EMPLOYEE REQUIRED
      if (!employeeId || !companyId) {
        return res.status(403).json({
          success: false,
          code: "AUTH_REQUIRED",
          message: "Employee authentication required"
        });
      }

      // 3️⃣ EMPLOYEE PERMISSION CHECK
      const hasAccess = await permissionService.hasPermission(
        employeeId,
        companyId,
        resource,
        action
      );

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          code: "PERMISSION_DENIED",
          message: `Permission denied: ${resource}:${action}`
        });
      }

      req.permissionCheckTime = Date.now() - startTime;
      return next();
    } catch (err) {
      console.error("❌ Permission middleware error:", err);

      return res.status(500).json({
        success: false,
        code: "INTERNAL_ERROR",
        message: "Permission check failed"
      });
    }
  };
};

/**
 * Middleware that allows access if employee has ANY permission on a resource
 * Used for list endpoints - if employee can create/edit/delete, they can view the list
 */
export const requireAnyPermission = (resource) => {
  return async (req, res, next) => {
    try {
      const ctx = req.context || req.auth;

      const { tokenType = null, userId = null, employeeId = null, companyId = null } = ctx;

      // ADMIN/USER BYPASS
      if (tokenType === "user" || userId) {
        return next();
      }

      // EMPLOYEE REQUIRED
      if (!employeeId || !companyId) {
        return res.status(403).json({
          success: false,
          code: "AUTH_REQUIRED",
          message: "Employee authentication required"
        });
      }

      // CHECK ANY PERMISSION ON RESOURCE
      const hasAccess = await permissionService.hasAnyPermission(employeeId, companyId, resource);

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          code: "PERMISSION_DENIED",
          message: `No permissions for resource: ${resource}`
        });
      }

      return next();
    } catch (err) {
      console.error("❌ requireAnyPermission error:", err);
      return res.status(500).json({
        success: false,
        code: "INTERNAL_ERROR",
        message: "Permission check failed"
      });
    }
  };
};


export function buildContext(req, res, next) {
  const ctx = {
    userId: req.auth?.userId || null,
    employeeId: req.auth?.employeeId || null,
    companyId: req.auth?.companyId || null,
    role: req.auth?.role || null,
    tokenType: req.auth?.tokenType || null,
  };

  // Attach both → compatible with all services
  req.context = ctx;
  req.auth = ctx;

  next();
}
