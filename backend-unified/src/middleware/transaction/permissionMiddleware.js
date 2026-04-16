// transaction-service/middleware/permissionMiddleware.js
import { permissionService } from "../../common/services/permissionService.js";

export function requirePermission(resource, action) {
  return async (req, res, next) => {
    try {
      const { userId, employeeId, companyId, tokenType } = req.auth || {};

      // 🟢 Admin/user bypass
      if (tokenType === "user" && userId) {
        // console.log("✅ Admin bypass activated");
        return next();
      }

      // 🔴 Employee must be present
      if (!employeeId) {
        return res.status(403).json({
          success: false,
          message: "Employee authentication required",
        });
      }

      if (!companyId) {
        return res.status(400).json({
          success: false,
          message: "Missing company ID",
        });
      }

      // 🔍 Permission check from PermissionService
      const hasAccess = await permissionService.hasPermission(
        employeeId,
        companyId,
        resource,
        action
      );

      if (!hasAccess) {
        return res.status(403).json({
          success: false,
          message: `Permission denied: ${resource}:${action}`,
        });
      }

      next();
    } catch (err) {
      console.error("Permission check error:", err);
      return res.status(500).json({
        success: false,
        message: "Permission check failed",
      });
    }
  };
}
