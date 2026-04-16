import { permissionService } from "../services/permissionService.js";

export function requirePermission(resource, action) {
  return async (req, res, next) => {
    try {
      const { tokenType, userId, employeeId, companyId } = req.auth || {};

      // USER ADMIN → FULL ACCESS
      if (tokenType === "user" && userId) {
        return next();
      }

      // Employee must exist
      if (!employeeId) {
        return res.status(403).json({
          success: false,
          message: "Employee authentication required",
        });
      }

      if (!companyId) {
        return res.status(400).json({
          success: false,
          message: "Company context missing",
        });
      }

      // Main access check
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
      console.error("Permission error:", err);
      return res.status(500).json({
        success: false,
        message: "Internal permission validation failed",
      });
    }
  };
}
