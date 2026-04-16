/**
 * Audit Logging Middleware
 * Automatically logs CRUD operations on specified resources
 */

import prisma from "../../utils/prisma.js";
import { createLogger } from "./logger.js";

const logger = createLogger("audit");

// Resources to audit - Comprehensive list for multi-tenant SaaS
const AUDITED_RESOURCES = [
    // Core Business
    'invoice', 'customer', 'vendor', 'item', 'employee',
    'estimate', 'creditNote', 'purchaseOrder', 'salesOrder',
    'budget', 'expense', 'bill', 'payment', 'project',
    // Inventory & Assets
    'product', 'category', 'inventory', 'batch', 'serial',
    'goodsReceipt', 'fixedAsset', 'warehouse',
    // Finance & Banking
    'banking', 'bankAccount', 'bankRule', 'vendorCredit',
    'timeEntry', 'transaction', 'reconciliation',
    // Recurring & Subscriptions
    'recurringInvoice', 'subscription', 'plan',
    // Admin & Settings
    'company', 'team', 'reminder', 'notification',
    // Portals
    'portalAccess', 'ticket', 'document',
    // Auth Events (special handling)
    'auth', 'session', 'twoFactor'
];

// Methods to audit
const AUDITED_METHODS = ['POST', 'PUT', 'PATCH', 'DELETE'];

// Skip certain paths from audit (noise reduction)
const SKIP_PATHS = [
    '/health', '/metrics', '/ws', '/socket',
    '/notifications/unread', '/dashboard/summary'
];

/**
 * Extract resource name from request path
 */
const extractResource = (path) => {
    // Remove version prefix and get segments
    const segments = path.replace(/^\/v1\//, '').split('/');
    let resource = segments[0];

    // Handle nested routes (e.g., /companies/customer -> customer)
    if (resource === 'companies' && segments[1]) {
        resource = segments[1];
    }

    // Comprehensive resource mapping for multi-tenant SaaS
    const resourceMap = {
        // Core Business
        'invoices': 'invoice',
        'customers': 'customer',
        'customer': 'customer',
        'vendors': 'vendor',
        'vendor': 'vendor',
        'items': 'item',
        'employees': 'employee',
        'employee': 'employee',
        'estimates': 'estimate',
        'estimate': 'estimate',
        'credit-notes': 'creditNote',
        'credit-note': 'creditNote',
        'purchase-orders': 'purchaseOrder',
        'purchase-order': 'purchaseOrder',
        'sales-orders': 'salesOrder',
        'budgets': 'budget',
        'expenses': 'expense',
        'bills': 'bill',
        'bill': 'bill',
        'payments': 'payment',
        'projects': 'project',

        // Inventory & Assets
        'products': 'product',
        'product': 'product',
        'categories': 'category',
        'inventory': 'inventory',
        'batches': 'batch',
        'serials': 'serial',
        'goods-receipts': 'goodsReceipt',
        'assets': 'fixedAsset',
        'warehouses': 'warehouse',

        // Finance & Banking
        'banking': 'banking',
        'bank-rules': 'bankRule',
        'accounts': 'bankAccount',
        'vendor-credits': 'vendorCredit',
        'time-entries': 'timeEntry',
        'transactions': 'transaction',
        'reconciliation': 'reconciliation',

        // Recurring & Subscriptions
        'recurring': 'recurringInvoice',
        'subscriptions': 'subscription',
        'plans': 'plan',

        // Admin & Settings
        'company': 'company',
        'teams': 'team',
        'getTeams': 'team',
        'reminders': 'reminder',
        'notifications': 'notification',
        'expense-category': 'category',

        // Portals
        'customer-portal': 'portalAccess',
        'vendor-portal': 'portalAccess',
        'tickets': 'ticket',
        'documents': 'document',

        // Auth
        'auth': 'auth',
        '2fa': 'twoFactor',
    };

    return resourceMap[resource] || resource;
};

/**
 * Determine action from HTTP method and path
 * Handles standard CRUD + business-specific + auth operations
 */
const determineAction = (method, path) => {
    const segments = path.split('/');
    const pathLower = path.toLowerCase();

    switch (method) {
        case 'POST':
            // Auth events
            if (pathLower.includes('/login')) return 'login';
            if (pathLower.includes('/logout')) return 'logout';
            if (pathLower.includes('/register')) return 'register';
            if (pathLower.includes('/verify')) return 'verify';
            if (pathLower.includes('/setup')) return 'setup';
            if (pathLower.includes('/disable')) return 'disable';

            // Business operations
            if (pathLower.includes('/send')) return 'send';
            if (pathLower.includes('/apply')) return 'apply';
            if (pathLower.includes('/void')) return 'void';
            if (pathLower.includes('/confirm')) return 'confirm';
            if (pathLower.includes('/convert')) return 'convert';
            if (pathLower.includes('/approve')) return 'approve';
            if (pathLower.includes('/reject')) return 'reject';
            if (pathLower.includes('/reconcile')) return 'reconcile';
            if (pathLower.includes('/unreconcile')) return 'unreconcile';
            if (pathLower.includes('/depreciate')) return 'depreciate';
            if (pathLower.includes('/dispose')) return 'dispose';
            if (pathLower.includes('/activate')) return 'activate';
            if (pathLower.includes('/deactivate')) return 'deactivate';
            if (pathLower.includes('/toggle')) return 'toggle';
            if (pathLower.includes('/cancel')) return 'cancel';
            if (pathLower.includes('/trigger')) return 'trigger';
            if (pathLower.includes('/remind')) return 'remind';
            if (pathLower.includes('/generate')) return 'generate';
            if (pathLower.includes('/import')) return 'import';
            if (pathLower.includes('/export')) return 'export';
            if (pathLower.includes('/adjust')) return 'adjust';
            if (pathLower.includes('/close')) return 'close';
            if (pathLower.includes('/reply')) return 'reply';
            if (pathLower.includes('/read')) return 'markRead';
            if (pathLower.includes('/payment')) return 'recordPayment';
            if (pathLower.includes('/start')) return 'start';
            if (pathLower.includes('/stop')) return 'stop';

            return 'create';
        case 'PUT':
        case 'PATCH':
            return 'update';
        case 'DELETE':
            return 'delete';
        case 'GET':
            // Only log sensitive data views
            if (pathLower.includes('/export') || pathLower.includes('/download')) return 'export';
            return 'view';
        default:
            return method.toLowerCase();
    }
};

/**
 * Create audit log entry
 */
const createAuditLog = async ({
    userId,
    employeeId,
    companyId,
    action,
    resource,
    resourceId,
    status,
    ipAddress,
    userAgent,
    metadata,
}) => {
    try {
        await prisma.auditLog.create({
            data: {
                userId,
                employeeId,
                companyId: companyId || metadata?.companyId,
                action,
                resource,
                resourceId,
                status: status || 'success',
                ipAddress,
                userAgent,
                metadata,
            },
        });
    } catch (err) {
        logger.error('Failed to create audit log:', err);
    }
};

/**
 * Audit logging middleware for multi-tenant SaaS
 * Call after authentication middleware
 */
export const auditMiddleware = (req, res, next) => {
    // Skip non-audited methods (allow GET for exports/downloads)
    if (!AUDITED_METHODS.includes(req.method)) {
        return next();
    }

    // Skip noise paths
    if (SKIP_PATHS.some(skip => req.path.includes(skip))) {
        return next();
    }

    const resource = extractResource(req.path);

    // Skip non-audited resources
    if (!AUDITED_RESOURCES.includes(resource)) {
        return next();
    }

    // Store original json function
    const originalJson = res.json.bind(res);
    const startTime = Date.now();

    // Override json to capture response
    res.json = (data) => {
        // Log after response
        setImmediate(async () => {
            try {
                const action = determineAction(req.method, req.path);
                const isSuccess = res.statusCode >= 200 && res.statusCode < 300;
                const duration = Date.now() - startTime;

                // Enhanced resource ID extraction
                let resourceId = req.params?.id;
                if (!resourceId && data?.data?.id) {
                    resourceId = data.data.id;
                }
                if (!resourceId && req.body?.id) {
                    resourceId = req.body.id;
                }

                // Multi-tenant context
                const tenantContext = {
                    companyId: req.auth?.companyId || req.portalAuth?.companyId || req.vendorAuth?.companyId || req.context?.companyId,
                    userId: req.auth?.userId || req.portalAuth?.email || req.vendorAuth?.email, // Log email as user identifier for portals
                    employeeId: req.auth?.employeeId,
                    portalType: req.portalAuth ? 'customer' :
                        req.vendorAuth ? 'vendor' :
                            req.path.includes('customer-portal') ? 'customer' :
                                req.path.includes('vendor-portal') ? 'vendor' : null,
                    portalAccessId: req.portalAuth?.portalAccessId || req.vendorAuth?.vendorPortalAccessId
                };

                await createAuditLog({
                    userId: tenantContext.userId,
                    employeeId: tenantContext.employeeId,
                    companyId: tenantContext.companyId,
                    action,
                    resource,
                    resourceId,
                    status: isSuccess ? 'success' : 'failed',
                    ipAddress: req.ip || req.headers['x-forwarded-for'] || req.connection?.remoteAddress || 'unknown',
                    userAgent: req.get('user-agent'),
                    metadata: {
                        method: req.method,
                        path: req.path,
                        statusCode: res.statusCode,
                        duration,
                        portalType: tenantContext.portalType,
                        requestId: req.headers['x-request-id'],
                        // Capture what changed (for updates)
                        changes: req.method === 'PUT' || req.method === 'PATCH'
                            ? Object.keys(req.body || {}).filter(k => !['id', 'companyId', 'createdAt', 'updatedAt'].includes(k))
                            : undefined,
                    },
                });
            } catch (err) {
                logger.error('Audit middleware error:', err);
            }
        });

        // Call original json
        return originalJson(data);
    };

    next();
};

/**
 * Manual audit log helper for custom events
 */
export const logAuditEvent = async ({
    req,
    action,
    resource,
    resourceId,
    status = 'success',
    metadata = {},
}) => {
    try {
        await createAuditLog({
            userId: req.auth?.userId,
            employeeId: req.auth?.employeeId,
            companyId: req.auth?.companyId || req.context?.companyId,
            action,
            resource,
            resourceId,
            status,
            ipAddress: req.ip || req.connection?.remoteAddress || 'unknown',
            userAgent: req.get('user-agent'),
            metadata,
        });
    } catch (err) {
        logger.error('Manual audit log error:', err);
    }
};

export default auditMiddleware;
