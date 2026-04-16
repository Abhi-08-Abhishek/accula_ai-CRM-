import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import documentService from "../../utils/document/documentUploadService.js";
import { notifyContractAcknowledged } from "../../services/notification/notificationEventEmitter.js";
import { createAuditEntry } from "../admin/auditLogController.js";

const logger = createLogger("CustomerContractController");


export const getCustomerContracts = async (req, res) => {
    try {
        const { portalAuth } = req;
        const { status, page = 1, limit = 20 } = req.query;

        const where = {
            customerId: portalAuth.customerId,
            companyId: portalAuth.companyId,
            // Don't show draft contracts to customers
            status: status ? status : { not: 'Draft' },
        };

        const [contracts, total] = await Promise.all([
            prisma.customerContract.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                select: {
                    id: true,
                    contractNumber: true,
                    title: true,
                    description: true,
                    startDate: true,
                    endDate: true,
                    value: true,
                    currency: true,
                    contractType: true,
                    status: true,
                    acknowledgedAt: true,
                    autoRenew: true,
                    createdAt: true,
                },
            }),
            prisma.customerContract.count({ where }),
        ]);

        // Get summary stats
        const stats = await prisma.customerContract.groupBy({
            by: ['status'],
            where: {
                customerId: portalAuth.customerId,
                companyId: portalAuth.companyId,
                status: { not: 'Draft' },
            },
            _count: true,
        });

        res.json({
            contracts,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
            stats: stats.reduce((acc, s) => ({ ...acc, [s.status]: s._count }), {}),
        });
    } catch (error) {
        logger.error("Error fetching customer contracts:", error);
        res.status(500).json({ message: "Failed to fetch contracts" });
    }
};


export const getContractDetails = async (req, res) => {
    try {
        const { portalAuth } = req;
        const { id } = req.params;

        const contract = await prisma.customerContract.findFirst({
            where: {
                id,
                customerId: portalAuth.customerId,
                companyId: portalAuth.companyId,
                status: { not: 'Draft' },
            },
            select: {
                id: true,
                contractNumber: true,
                title: true,
                description: true,
                startDate: true,
                endDate: true,
                value: true,
                currency: true,
                contractType: true,
                status: true,
                documentUrl: true,
                acknowledgedAt: true,
                acknowledgedBy: true,
                autoRenew: true,
                renewalNotice: true,
                createdAt: true,
                updatedAt: true,
            },
        });

        if (!contract) {
            return res.status(404).json({ message: "Contract not found" });
        }

        // Generate presigned URL for secure document access (1 hour)
        let secureDocumentUrl = null;
        if (contract.documentUrl) {
            secureDocumentUrl = await documentService.getDocumentPresignedUrl(
                contract.documentUrl,
                3600
            );
        }

        res.json({
            contract: {
                ...contract,
                secureDocumentUrl,
            },
        });
    } catch (error) {
        logger.error("Error fetching contract details:", error);
        res.status(500).json({ message: "Failed to fetch contract details" });
    }
};


export const getContractSummary = async (req, res) => {
    try {
        const { portalAuth } = req;

        const [total, active, pending, expiringSoon] = await Promise.all([
            prisma.customerContract.count({
                where: {
                    customerId: portalAuth.customerId,
                    companyId: portalAuth.companyId,
                    status: { not: 'Draft' },
                },
            }),
            prisma.customerContract.count({
                where: {
                    customerId: portalAuth.customerId,
                    companyId: portalAuth.companyId,
                    status: { in: ['Active', 'Acknowledged'] },
                },
            }),
            prisma.customerContract.count({
                where: {
                    customerId: portalAuth.customerId,
                    companyId: portalAuth.companyId,
                    status: 'PendingAcknowledgment',
                },
            }),
            prisma.customerContract.count({
                where: {
                    customerId: portalAuth.customerId,
                    companyId: portalAuth.companyId,
                    status: { in: ['Active', 'Acknowledged'] },
                    endDate: {
                        lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
                        gte: new Date(),
                    },
                },
            }),
        ]);

        res.json({
            summary: {
                total,
                active,
                pendingAcknowledgment: pending,
                expiringSoon,
            },
        });
    } catch (error) {
        logger.error("Error fetching contract summary:", error);
        res.status(500).json({ message: "Failed to fetch contract summary" });
    }
};


export const acknowledgeContract = async (req, res) => {
    try {
        const { portalAuth } = req;
        const { id } = req.params;
        const { acknowledgedBy, digitalSignature } = req.body;

        // Find contract
        const contract = await prisma.customerContract.findFirst({
            where: {
                id,
                customerId: portalAuth.customerId,
                companyId: portalAuth.companyId,
                status: 'PendingAcknowledgment',
            },
        });

        if (!contract) {
            return res.status(404).json({
                message: "Contract not found or not pending acknowledgment"
            });
        }

        // Already acknowledged
        if (contract.acknowledgedAt) {
            return res.status(400).json({
                message: "Contract has already been acknowledged"
            });
        }

        // Get client IP for audit
        const clientIp = req.headers['x-forwarded-for'] ||
            req.connection?.remoteAddress ||
            req.ip || 'unknown';

        // Update contract
        const updatedContract = await prisma.customerContract.update({
            where: { id },
            data: {
                status: 'Acknowledged',
                acknowledgedAt: new Date(),
                acknowledgedBy: acknowledgedBy || portalAuth.customerName || 'Customer',
                acknowledgeIp: clientIp,
                digitalSignature: digitalSignature || null,
            },
        });

        // Trigger Internal Notification (Async)
        notifyContractAcknowledged({
            companyId: portalAuth.companyId,
            contract: updatedContract,
            entityName: portalAuth.customerName || "Customer",
            type: 'CUSTOMER'
        }).catch(err => logger.error("Contract acknowledgment notification failed:", err));

        // Create notification for customer
        await prisma.customerNotification.create({
            data: {
                customerId: portalAuth.customerId,
                companyId: portalAuth.companyId,
                type: 'System',
                title: 'Contract Acknowledged',
                message: `You have successfully acknowledged "${contract.title}" (${contract.contractNumber}).`,
                relatedType: 'contract',
                relatedId: id,
            },
        });

        // Log audit entry
        await createAuditEntry({
            companyId: portalAuth.companyId,
            resource: "contract",
            resourceId: id,
            action: "acknowledge",
            status: "success",
            metadata: {
                entityType: 'CustomerContract',
                contractNumber: contract.contractNumber,
                acknowledgedBy: acknowledgedBy,
                clientIp,
                performedBy: portalAuth.customerId,
                performedByType: 'customer',
            },
        });

        logger.info(`Contract ${contract.contractNumber} acknowledged by customer ${portalAuth.customerId}`);

        res.json({
            success: true,
            message: "Contract acknowledged successfully",
            contract: updatedContract,
        });
    } catch (error) {
        logger.error("Error acknowledging contract:", error);
        res.status(500).json({ message: "Failed to acknowledge contract" });
    }
};


export const getContractDocumentUrl = async (req, res) => {
    try {
        const { portalAuth } = req;
        const { id } = req.params;

        const contract = await prisma.customerContract.findFirst({
            where: {
                id,
                customerId: portalAuth.customerId,
                companyId: portalAuth.companyId,
                status: { not: 'Draft' },
                documentUrl: { not: null },
            },
        });

        if (!contract) {
            return res.status(404).json({ message: "Contract or document not found" });
        }

        // Generate presigned URL (15 minutes for download) with attachment disposition
        const downloadUrl = await documentService.getDocumentPresignedUrl(
            contract.documentUrl,
            900,
            { download: true, filename: `${contract.contractNumber}_${contract.title}.pdf` }
        );

        res.json({
            contractId: id,
            contractNumber: contract.contractNumber,
            downloadUrl,
            expiresIn: 900,
        });
    } catch (error) {
        logger.error("Error generating contract download URL:", error);
        res.status(500).json({ message: "Failed to generate download URL" });
    }
};
