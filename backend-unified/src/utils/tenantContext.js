/**
 * Tenant Context Utility
 * Unified helper for extracting multi-tenant context from requests
 * No fallbacks - throws error if context is missing
 */

import { createLogger } from '../common/middleware/logger.js';

const logger = createLogger('tenantContext');

/**
 * Extract tenant context from request
 * Supports both auth middleware patterns (req.auth, req.context, req.user)
 * @throws Error if companyId is not found
 */
export function getTenantContext(req) {
    // Try all possible sources in order of preference
    const companyId = req.context?.companyId ||
        req.auth?.companyId ||
        req.user?.companyId;

    const userId = req.context?.userId ||
        req.auth?.userId ||
        req.user?.userId;

    const employeeId = req.context?.employeeId ||
        req.auth?.employeeId ||
        req.user?.employeeId;

    if (!companyId) {
        logger.error('Tenant context missing - no companyId found in request');
        throw new TenantContextError('TENANT_CONTEXT_MISSING', 'Company ID is required for this operation');
    }

    return {
        companyId,
        userId: userId || null,
        employeeId: employeeId || null,
        actorId: userId || employeeId || null,
        actorType: userId ? 'user' : (employeeId ? 'employee' : null)
    };
}

/**
 * Get tenant context with optional requirement
 * Returns null instead of throwing if context not found
 */
export function getTenantContextOptional(req) {
    try {
        return getTenantContext(req);
    } catch (error) {
        if (error instanceof TenantContextError) {
            return null;
        }
        throw error;
    }
}

/**
 * Validate that a resource belongs to the tenant
 * @param {Object} resource - Database record with companyId
 * @param {string} tenantCompanyId - Company ID from tenant context
 * @throws Error if resource doesn't belong to tenant
 */
export function validateTenantOwnership(resource, tenantCompanyId) {
    if (!resource) {
        throw new TenantContextError('RESOURCE_NOT_FOUND', 'Resource not found');
    }

    if (resource.companyId !== tenantCompanyId) {
        logger.warn(`Tenant ownership violation: attempted access to resource from different company`);
        throw new TenantContextError('TENANT_MISMATCH', 'Resource does not belong to your organization');
    }

    return true;
}

/**
 * Custom error class for tenant context issues
 */
export class TenantContextError extends Error {
    constructor(code, message) {
        super(message);
        this.name = 'TenantContextError';
        this.code = code;
        this.statusCode = code === 'TENANT_CONTEXT_MISSING' ? 401 : 403;
    }
}

/**
 * Express middleware to enforce tenant context
 */
export function requireTenantContext(req, res, next) {
    try {
        req.tenantContext = getTenantContext(req);
        next();
    } catch (error) {
        if (error instanceof TenantContextError) {
            return res.status(error.statusCode).json({
                success: false,
                error: error.message,
                code: error.code
            });
        }
        next(error);
    }
}

/**
 * Middleware to verify resource ownership before processing
 * @param {string} model - Prisma model name
 * @param {string} paramName - Request param containing resource ID
 */
export function verifyResourceOwnership(model, paramName = 'id') {
    return async (req, res, next) => {
        try {
            const { companyId } = getTenantContext(req);
            const resourceId = req.params[paramName];

            if (!resourceId) {
                return res.status(400).json({
                    success: false,
                    error: `Resource ID required in parameter: ${paramName}`,
                    code: 'MISSING_RESOURCE_ID'
                });
            }

            // Dynamic import to avoid circular dependencies
            const { default: prisma } = await import('./prisma.js');

            const resource = await prisma[model].findFirst({
                where: { id: resourceId, companyId },
                select: { id: true }
            });

            if (!resource) {
                return res.status(404).json({
                    success: false,
                    error: 'Resource not found or access denied',
                    code: 'RESOURCE_NOT_FOUND'
                });
            }

            next();
        } catch (error) {
            if (error instanceof TenantContextError) {
                return res.status(error.statusCode).json({
                    success: false,
                    error: error.message,
                    code: error.code
                });
            }
            next(error);
        }
    };
}

export default {
    getTenantContext,
    getTenantContextOptional,
    validateTenantOwnership,
    requireTenantContext,
    verifyResourceOwnership,
    TenantContextError
};
