// team-service/src/middleware/requirePermission.js
import { permissionService } from "../../common/services/permissionService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("permission-middleware");

export function requirePermission(resource, action) {
  return async (req, res, next) => {
    try {
      const { userId, employeeId, companyId } = req.auth || {};

      // ADMIN → full access
      if (userId) return next();

      if (!employeeId || !companyId) {
        return res.status(403).json({ success: false, message: "Missing employee auth" });
      }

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

      next();
    } catch (err) {
      logger.error("requirePermission error:", err);
      res.status(500).json({ success: false, message: "Permission system error" });
    }
  };
}
