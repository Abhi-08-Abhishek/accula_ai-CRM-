/**
 * Audit Logging Service
 * Track all critical operations for compliance and security
 */

import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('audit-service');

class AuditService {
    /**
     * Log an audit event
     */
    async log(params) {
        const {
            companyId,
            userId = null,
            employeeId = null,
            action,
            resource,
            resourceId,
            metadata = {},
            ipAddress = null,
            userAgent = null,
        } = params;

        try {
            const auditLog = await prisma.auditLog.create({
                data: {
                    companyId,
                    userId,
                    employeeId,
                    action,
                    resource,
                    resourceId,
                    status: 'success',  // Required field - default to success
                    metadata,
                    ipAddress,
                    userAgent,
                },
            });

            logger.info('Audit log created', {
                id: auditLog.id,
                action,
                resource,
                resourceId,
            });

            return auditLog;
        } catch (error) {
            logger.error('Failed to create audit log', {
                error: error.message,
                action,
                resource,
                resourceId,
            });
            // Don't throw - audit logging should not break the main flow
            return null;
        }
    }

    /**
     * Log invoice creation
     */
    async logInvoiceCreation(invoice, userId, employeeId, req) {
        return await this.logDocumentAction({
            document: invoice,
            type: 'invoice',
            action: 'CREATE',
            userId,
            employeeId,
            req,
            metadata: {
                itemCount: invoice.items?.length || 0,
                customerId: invoice.customerId,
            }
        });
    }

    /**
     * Log generic document action (Bill, Estimate, etc.)
     */
    async logDocumentAction(params) {
        const { document, type, action, userId, employeeId, req, metadata = {} } = params;
        return await this.log({
            companyId: document.companyId,
            userId,
            employeeId,
            action,
            resource: type,
            resourceId: document.id,
            metadata: {
                referenceNumber: document.referenceNumber || document.invoiceNumber,
                totalAmount: document.totalAmount,
                ...metadata
            },
            ipAddress: req?.ip,
            userAgent: req?.get('user-agent'),
        });
    }

    /**
     * Log invoice update
     */
    async logInvoiceUpdate(invoice, userId, employeeId, changes, req) {
        return await this.log({
            companyId: invoice.companyId,
            userId,
            employeeId,
            action: 'UPDATE',
            resource: 'invoice',
            resourceId: invoice.id,
            metadata: {
                invoiceNumber: invoice.invoiceNumber,
                changes,
            },
            ipAddress: req?.ip,
            userAgent: req?.get('user-agent'),
        });
    }

    /**
     * Log invoice deletion
     */
    async logInvoiceDeletion(invoice, userId, employeeId, req) {
        return await this.log({
            companyId: invoice.companyId,
            userId,
            employeeId,
            action: 'DELETE',
            resource: 'invoice',
            resourceId: invoice.id,
            metadata: {
                invoiceNumber: invoice.invoiceNumber,
                totalAmount: invoice.totalAmount,
            },
            ipAddress: req?.ip,
            userAgent: req?.get('user-agent'),
        });
    }

    /**
     * Log invoice sent
     */
    async logInvoiceSent(invoice, userId, employeeId, recipientEmail, req) {
        return await this.log({
            companyId: invoice.companyId,
            userId,
            employeeId,
            action: 'SEND',
            resource: 'invoice',
            resourceId: invoice.id,
            metadata: {
                invoiceNumber: invoice.invoiceNumber,
                recipientEmail,
            },
            ipAddress: req?.ip,
            userAgent: req?.get('user-agent'),
        });
    }

    /**
     * Log payment adjustment (Manual Payment, Refund, Void)
     */
    async logPaymentAction(params) {
        const { payment, action, userId, employeeId, req, metadata = {} } = params;
        return await this.log({
            companyId: payment.companyId,
            userId,
            employeeId,
            action,
            resource: 'payment',
            resourceId: payment.id,
            metadata: {
                paymentNumber: payment.paymentNumber,
                amount: payment.amount,
                method: payment.method,
                status: payment.status,
                invoiceId: payment.invoiceId,
                ...metadata
            },
            ipAddress: req?.ip,
            userAgent: req?.get('user-agent'),
        });
    }

    /**
     * Log stock adjustment
     */
    async logStockAdjustment(movement, userId, employeeId, req) {
        return await this.log({
            companyId: movement.companyId,
            userId,
            employeeId,
            action: 'ADJUST_STOCK',
            resource: 'inventory',
            resourceId: movement.itemId,
            metadata: {
                movementId: movement.id,
                type: movement.type,
                quantity: movement.quantity,
                previousQty: movement.previousQty,
                newQty: movement.newQty,
                notes: movement.notes,
            },
            ipAddress: req?.ip,
            userAgent: req?.get('user-agent'),
        });
    }

    /**
     * Log invoice download
     */
    async logInvoiceDownload(invoice, userId, employeeId, req) {
        return await this.log({
            companyId: invoice.companyId,
            userId,
            employeeId,
            action: 'DOWNLOAD',
            resource: 'invoice',
            resourceId: invoice.id,
            metadata: {
                invoiceNumber: invoice.invoiceNumber,
            },
            ipAddress: req?.ip,
            userAgent: req?.get('user-agent'),
        });
    }

    /**
     * Get audit logs for a resource
     */
    async getResourceLogs(resource, resourceId, limit = 50) {
        return await prisma.auditLog.findMany({
            where: { resource, resourceId },
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    }

    /**
     * Get audit logs for a company
     */
    async getCompanyLogs(companyId, filters = {}, limit = 100) {
        const { action, resource, startDate, endDate } = filters;

        const where = {
            companyId,
            ...(action && { action }),
            ...(resource && { resource }),
            ...(startDate && { createdAt: { gte: new Date(startDate) } }),
            ...(endDate && { createdAt: { lte: new Date(endDate) } }),
        };

        return await prisma.auditLog.findMany({
            where,
            orderBy: { createdAt: 'desc' },
            take: limit,
        });
    }

    /**
     * Clean up old audit logs (keep for compliance period)
     */
    async cleanupOldLogs(daysToKeep = 2555) { // 7 years default
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

        const result = await prisma.auditLog.deleteMany({
            where: {
                createdAt: { lt: cutoffDate },
            },
        });

        logger.info('Cleaned up old audit logs', { deleted: result.count });
        return result.count;
    }
}

// Singleton instance
const auditService = new AuditService();

export default auditService;
