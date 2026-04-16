

import { permissionService } from "../../common/services/permissionService.js";


/**
 * Require permission middleware
 * @param {string} resource - Resource name (e.g., 'gst', 'digest')
 * @param {string} action - Action name (e.g., 'view', 'create', 'delete')
 */
export function requirePermission(resource, action) {
    return async (req, res, next) => {
        try {
            const { tokenType, userId, employeeId, companyId } = req.context || {};

            // ✅ User/Admin token bypass
            if (tokenType === "user" || userId) {
                return next();
            }

            // ❌ Employee auth missing
            if (!employeeId || !companyId) {
                return res.status(403).json({
                    success: false,
                    message: "Employee authentication required",
                    code: "AUTH_REQUIRED"
                });
            }

            // 🔐 Permission check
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
                    code: "PERMISSION_DENIED"
                });
            }

            next();
        } catch (err) {
            console.error("❌ Permission middleware error:", err);
            return res.status(500).json({
                success: false,
                message: "Permission check failed",
                code: "INTERNAL_ERROR"
            });
        }
    };
}

