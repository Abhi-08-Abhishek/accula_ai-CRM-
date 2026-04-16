/**
 * Permission Middleware for Reminder Service
 * Uses common permissionService for access control
 */

import { permissionService } from "../../common/services/permissionService.js";

/**
 * Require permission middleware
 * @param {string} resource - Resource name (e.g., 'reminder', 'invoice')
 * @param {string} action - Action name (e.g., 'view', 'create', 'edit', 'delete')
 */
export function requirePermission(resource, action) {
    return async (req, res, next) => {
        try {
            const { userId, employeeId, companyId } = req.context || {};

            // Admin/user token bypasses permission checks
            if (userId) {
                return next();
            }

            // Employee must be present
            if (!employeeId || !companyId) {
                return res.status(403).json({
                    success: false,
                    message: "Employee authentication required",
                    code: 'AUTH_REQUIRED'
                });
            }

            // Check permission using PermissionService (with caching)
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
                    code: 'PERMISSION_DENIED'
                });
            }

            next();
        } catch (err) {
            console.error("❌ Permission middleware error:", err);
            return res.status(500).json({
                success: false,
                message: "Permission check failed",
                code: 'INTERNAL_ERROR'
            });
        }
    };
}
