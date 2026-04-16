import prisma from "../../utils/prisma.js";

// --------------------------------------
// Utility Functions
// --------------------------------------

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[AuditLog Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

// --------------------------------------
// Audit Log Service Function (for use in other controllers)
// --------------------------------------

/**
 * Create an audit log entry
 * Can be called from other controllers/middleware
 */
export const createAuditEntry = async ({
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
                companyId,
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
        console.error('[AuditLog] Failed to create audit entry:', err);
        // Don't throw - audit logging should not break the main flow
    }
};

// --------------------------------------
// Controller Functions
// --------------------------------------

/**
 * Get audit logs with filtering and pagination
 */
export const getAuditLogs = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const {
            action,
            resource,
            userId,
            employeeId,
            status,
            startDate,
            endDate,
            page = 1,
            limit = 50,
        } = req.query;

        const where = { companyId };
        if (action) where.action = action;
        if (resource) where.resource = resource;
        if (userId) where.userId = userId;
        if (employeeId) where.employeeId = employeeId;
        if (status) where.status = status;
        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) where.createdAt.gte = new Date(startDate);
            if (endDate) where.createdAt.lte = new Date(endDate);
        }

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [logs, total] = await Promise.all([
            prisma.auditLog.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.auditLog.count({ where }),
        ]);

        res.json({
            success: true,
            data: logs,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch audit logs");
    }
};

/**
 * Get single audit log by ID
 */
export const getAuditLogById = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const log = await prisma.auditLog.findFirst({
            where: { id, companyId },
        });

        if (!log) {
            return res.status(404).json({
                success: false,
                message: "Audit log not found",
            });
        }

        res.json({ success: true, data: log });
    } catch (err) {
        handleError(res, err, "Failed to fetch audit log");
    }
};

/**
 * Get activity summary stats
 */
export const getActivitySummary = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { days = 7 } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days, 10));

        const where = {
            companyId,
            createdAt: { gte: startDate },
        };

        // Get counts by action
        const byAction = await prisma.auditLog.groupBy({
            by: ['action'],
            where,
            _count: true,
        });

        // Get counts by resource
        const byResource = await prisma.auditLog.groupBy({
            by: ['resource'],
            where,
            _count: true,
        });

        // Get counts by status
        const byStatus = await prisma.auditLog.groupBy({
            by: ['status'],
            where,
            _count: true,
        });

        // Get total count
        const total = await prisma.auditLog.count({ where });

        // Get daily activity - use quoted column names for camelCase
        const dailyActivity = await prisma.$queryRaw`
      SELECT DATE("createdAt") as date, COUNT(*)::int as count
      FROM audit_logs
      WHERE "companyId" = ${companyId}
        AND "createdAt" >= ${startDate}
      GROUP BY DATE("createdAt")
      ORDER BY date DESC
    `;

        res.json({
            success: true,
            data: {
                total,
                byAction: byAction.map(a => ({ action: a.action, count: a._count })),
                byResource: byResource.map(r => ({ resource: r.resource, count: r._count })),
                byStatus: byStatus.map(s => ({ status: s.status, count: s._count })),
                dailyActivity,
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get activity summary");
    }
};

/**
 * Get activity for a specific user
 */
export const getUserActivity = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { userId, employeeId } = req.params;
        const { page = 1, limit = 50 } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const where = { companyId };
        if (userId) where.userId = userId;
        if (employeeId) where.employeeId = employeeId;

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [logs, total] = await Promise.all([
            prisma.auditLog.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.auditLog.count({ where }),
        ]);

        res.json({
            success: true,
            data: logs,
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get user activity");
    }
};

/**
 * Get available action types
 */
export const getActionTypes = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const actions = await prisma.auditLog.findMany({
            where: { companyId },
            select: { action: true },
            distinct: ['action'],
        });

        const resources = await prisma.auditLog.findMany({
            where: { companyId },
            select: { resource: true },
            distinct: ['resource'],
        });

        res.json({
            success: true,
            data: {
                actions: actions.map(a => a.action),
                resources: resources.map(r => r.resource),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get action types");
    }
};

// --------------------------------------
// Entity Change History
// --------------------------------------

/**
 * Get change history for a specific entity (e.g., invoice, customer)
 */
export const getEntityHistory = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { resource, resourceId } = req.params;
        const { page = 1, limit = 50 } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        if (!resource || !resourceId) {
            return res.status(400).json({
                success: false,
                message: "Resource and resourceId are required",
            });
        }

        const where = { companyId, resource, resourceId };
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const [logs, total] = await Promise.all([
            prisma.auditLog.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit),
            }),
            prisma.auditLog.count({ where }),
        ]);

        res.json({
            success: true,
            data: {
                resource,
                resourceId,
                history: logs,
            },
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get entity history");
    }
};

// --------------------------------------
// Export & Search
// --------------------------------------

/**
 * Export audit logs to CSV
 */
export const exportAuditLogs = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const { startDate, endDate, action, resource, format = 'csv' } = req.query;

        const where = { companyId };
        if (action) where.action = action;
        if (resource) where.resource = resource;
        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) where.createdAt.gte = new Date(startDate);
            if (endDate) where.createdAt.lte = new Date(endDate);
        }

        const logs = await prisma.auditLog.findMany({
            where,
            orderBy: { createdAt: "desc" },
            take: 10000, // Limit export size
        });

        if (format === 'json') {
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Content-Disposition', 'attachment; filename=audit_logs.json');
            return res.json(logs);
        }

        // CSV format
        const headers = ['ID', 'Timestamp', 'Action', 'Resource', 'Resource ID', 'Status', 'User ID', 'Employee ID', 'IP Address'];
        const csvRows = [headers.join(',')];

        for (const log of logs) {
            const row = [
                log.id,
                log.createdAt.toISOString(),
                log.action,
                log.resource,
                log.resourceId || '',
                log.status,
                log.userId || '',
                log.employeeId || '',
                log.ipAddress || '',
            ].map(v => `"${String(v).replace(/"/g, '""')}"`);
            csvRows.push(row.join(','));
        }

        res.setHeader('Content-Type', 'text/csv');
        res.setHeader('Content-Disposition', 'attachment; filename=audit_logs.csv');
        res.send(csvRows.join('\n'));
    } catch (err) {
        handleError(res, err, "Failed to export audit logs");
    }
};

/**
 * Full-text search in audit logs
 */
export const searchAuditLogs = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { q, page = 1, limit = 50 } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        if (!q) {
            return res.status(400).json({
                success: false,
                message: "Search query 'q' is required",
            });
        }

        const searchTerm = q.toLowerCase();
        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Search in action, resource, resourceId, and metadata
        const where = {
            companyId,
            OR: [
                { action: { contains: searchTerm, mode: 'insensitive' } },
                { resource: { contains: searchTerm, mode: 'insensitive' } },
                { resourceId: { contains: searchTerm, mode: 'insensitive' } },
            ],
        };

        const [logs, total] = await Promise.all([
            prisma.auditLog.findMany({
                where,
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit),
            }),
            prisma.auditLog.count({ where }),
        ]);

        res.json({
            success: true,
            data: logs,
            searchQuery: q,
            pagination: {
                total,
                page: parseInt(page),
                limit: parseInt(limit),
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to search audit logs");
    }
};

/**
 * Get recent activity feed (real-time ready)
 */
export const getActivityFeed = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { limit = 20, since } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const where = { companyId };
        if (since) {
            where.createdAt = { gt: new Date(since) };
        }

        const logs = await prisma.auditLog.findMany({
            where,
            orderBy: { createdAt: "desc" },
            take: parseInt(limit),
        });

        res.json({
            success: true,
            data: logs,
            lastUpdated: new Date().toISOString(),
        });
    } catch (err) {
        handleError(res, err, "Failed to get activity feed");
    }
};

export default {
    createAuditEntry,
    getAuditLogs,
    getAuditLogById,
    getActivitySummary,
    getUserActivity,
    getActionTypes,
    // New endpoints
    getEntityHistory,
    exportAuditLogs,
    searchAuditLogs,
    getActivityFeed,
};
