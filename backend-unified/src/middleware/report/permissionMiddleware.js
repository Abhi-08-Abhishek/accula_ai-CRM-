// report-service/middleware/permissionMiddleware.js
import { permissionService } from "../../common/services/permissionService.js";

export function requirePermission(resource, action) {
  return async (req, res, next) => {
    const startTime = Date.now();

    try {
      const { userId, employeeId, companyId, tokenType } = req.auth || {};

      // 🟢 ADMIN BYPASS (User token)
      if (tokenType === "user" && userId) {
        return next();
      }

      // 🔴 Employee token required
      if (!employeeId || !companyId) {
        await logAudit(req, "failure", "no_employee_token");
        return res.status(403).json({
          success: false,
          message: "Employee authentication required",
          code: "AUTH_REQUIRED",
        });
      }

      // 🔍 Check permission using permissionService
      const allowed = await permissionService.hasPermission(
        employeeId,
        companyId,
        resource,
        action
      );

      if (!allowed) {
        await logAudit(req, "failure", "permission_denied");
        return res.status(403).json({
          success: false,
          message: `Permission denied: ${resource}:${action}`,
          code: "PERMISSION_DENIED",
        });
      }

      // Audit log (allowed)
      await logAudit(req, "success", "permission_granted");

      req.permissionCheckTime = Date.now() - startTime;
      next();

    } catch (err) {
      console.error("Permission error:", err);
      await logAudit(req, "error", "permission_check_failed");
      return res.status(500).json({
        success: false,
        message: "Permission system failed",
        code: "INTERNAL_ERROR",
      });
    }
  };
}




async function logAudit(req, status, reason) {
  // Simple console logging - no database call required
  // This can be enhanced later to use a separate audit service if needed
  if (process.env.LOG_AUDIT === 'true') {
    const { userId, employeeId, companyId } = req.auth || {};
    // console.log(`📝 Audit: ${req.method} ${req.path} | status=${status} | reason=${reason} | userId=${userId} | employeeId=${employeeId}`);
  }
}
