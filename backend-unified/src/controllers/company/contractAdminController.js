// controllers/company/contractAdminController.js - Admin Contract Management for Multi-Tenant SaaS
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import documentService from "../../utils/document/documentUploadService.js";

const logger = createLogger("ContractAdminController");

// ============================================
// GET ALL CONTRACTS
// ============================================
export const getContracts = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { customerId, vendorId, status, page = 1, limit = 20, search } = req.query;

        const where = { companyId };

        // Filter by party
        if (customerId) where.customerId = customerId;
        if (vendorId) where.vendorId = vendorId;

        // If neither is specified but we want to separate, we might need a flag.
        // For now, if no customerId/vendorId is provided, it returns all.
        // But the frontend will pass either customerId=... or vendorId=... or some indicator.

        if (status) where.status = status;
        if (search) {
            where.OR = [
                { title: { contains: search, mode: 'insensitive' } },
                { contractNumber: { contains: search, mode: 'insensitive' } },
                { customer: { name: { contains: search, mode: 'insensitive' } } },
                { vendor: { name: { contains: search, mode: 'insensitive' } } }
            ];
        }

        const [contracts, total] = await Promise.all([
            prisma.customerContract.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    customer: {
                        select: { id: true, name: true, email: true }
                    },
                    vendor: {
                        select: { id: true, name: true, email: true }
                    }
                }
            }),
            prisma.customerContract.count({ where })
        ]);

        res.json({
            success: true,
            contracts,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        logger.error("Error fetching contracts:", error);
        res.status(500).json({ success: false, message: "Failed to fetch contracts" });
    }
};

// ============================================
// GET CONTRACT STATS
// ============================================
export const getContractStats = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { customerId, vendorId } = req.query;

        const where = { companyId };
        if (customerId) where.customerId = customerId;
        if (vendorId) where.vendorId = vendorId;

        const [total, byStatus, expiringSoon, recentlyAcknowledged] = await Promise.all([
            prisma.customerContract.count({ where }),
            prisma.customerContract.groupBy({
                by: ['status'],
                where,
                _count: true,
                _sum: { value: true }
            }),
            prisma.customerContract.count({
                where: {
                    ...where,
                    status: { in: ['Active', 'Acknowledged'] },
                    endDate: {
                        lte: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                        gte: new Date()
                    }
                }
            }),
            prisma.customerContract.count({
                where: {
                    ...where,
                    acknowledgedAt: { gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) }
                }
            })
        ]);

        const statusMap = byStatus.reduce((acc, s) => ({
            ...acc,
            [s.status]: { count: s._count, totalValue: s._sum.value || 0 }
        }), {});

        res.json({
            success: true,
            stats: {
                total,
                byStatus: statusMap,
                expiringSoon,
                recentlyAcknowledged,
                active: statusMap.Active?.count || 0 + statusMap.Acknowledged?.count || 0,
                pending: statusMap.PendingAcknowledgment?.count || 0,
                draft: statusMap.Draft?.count || 0
            }
        });
    } catch (error) {
        logger.error("Error fetching contract stats:", error);
        res.status(500).json({ success: false, message: "Failed to fetch contract stats" });
    }
};

// ============================================
// GET CONTRACT BY ID
// ============================================
export const getContractById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const contract = await prisma.customerContract.findFirst({
            where: { id, companyId },
            include: {
                customer: {
                    select: { id: true, name: true, email: true, phone: true }
                },
                vendor: {
                    select: { id: true, name: true, email: true, phone: true }
                }
            }
        });

        if (!contract) {
            return res.status(404).json({ success: false, message: "Contract not found" });
        }

        // Generate presigned URL if document exists
        let documentUrl = null;
        if (contract.documentUrl) {
            documentUrl = await documentService.getDocumentPresignedUrl(contract.documentUrl, 3600);
        }

        res.json({
            success: true,
            contract: { ...contract, secureDocumentUrl: documentUrl }
        });
    } catch (error) {
        logger.error("Error fetching contract:", error);
        res.status(500).json({ success: false, message: "Failed to fetch contract" });
    }
};

// ============================================
// CREATE CONTRACT
// ============================================
export const createContract = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const {
            customerId,
            vendorId,
            title,
            description,
            startDate,
            endDate,
            value,
            currency,
            contractType,
            autoRenew,
            renewalNotice,
            internalNotes
        } = req.body;

        // Require either customerId or vendorId
        if ((!customerId && !vendorId) || !title || !startDate || !endDate) {
            return res.status(400).json({
                success: false,
                message: "customerId or vendorId, title, startDate, and endDate are required"
            });
        }

        // Validate the party exists
        let partyName = '';
        if (customerId) {
            const customer = await prisma.customer.findFirst({
                where: { id: customerId, companyId }
            });
            if (!customer) {
                return res.status(404).json({ success: false, message: "Customer not found" });
            }
            partyName = customer.name;
        } else if (vendorId) {
            const vendor = await prisma.vendor.findFirst({
                where: { id: vendorId, companyId }
            });
            if (!vendor) {
                return res.status(404).json({ success: false, message: "Vendor not found" });
            }
            partyName = vendor.name;
        }

        // Generate contract number
        const count = await prisma.customerContract.count({ where: { companyId } });
        const contractNumber = `CON-${new Date().getFullYear()}-${String(count + 1).padStart(4, '0')}`;

        const contract = await prisma.customerContract.create({
            data: {
                companyId,
                customerId: customerId || null,
                vendorId: vendorId || null,
                contractNumber,
                title,
                description: description || null,
                startDate: new Date(startDate),
                endDate: new Date(endDate),
                value: value ? parseFloat(value) : null,
                currency: currency || 'INR',
                contractType: contractType || 'ServiceAgreement',
                status: 'Draft',
                autoRenew: autoRenew || false,
                renewalNotice: renewalNotice ? parseInt(renewalNotice) : null,
                internalNotes: internalNotes || null,
                createdBy: userId
            },
            include: {
                customer: { select: { id: true, name: true, email: true } },
                vendor: { select: { id: true, name: true, email: true } }
            }
        });

        logger.info(`Contract ${contractNumber} created for ${customerId ? 'customer' : 'vendor'} ${partyName}`);

        res.status(201).json({
            success: true,
            message: "Contract created successfully",
            contract
        });
    } catch (error) {
        logger.error("Error creating contract:", error);
        res.status(500).json({ success: false, message: "Failed to create contract" });
    }
};

// ============================================
// UPDATE CONTRACT
// ============================================
export const updateContract = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const {
            title,
            description,
            startDate,
            endDate,
            value,
            currency,
            contractType,
            autoRenew,
            renewalNotice,
            internalNotes
        } = req.body;

        const existing = await prisma.customerContract.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Contract not found" });
        }

        // Can only edit Draft or Active contracts
        if (!['Draft', 'Active'].includes(existing.status)) {
            return res.status(400).json({
                success: false,
                message: `Cannot edit contract with status: ${existing.status}`
            });
        }

        const contract = await prisma.customerContract.update({
            where: { id },
            data: {
                title: title || existing.title,
                description: description !== undefined ? description : existing.description,
                startDate: startDate ? new Date(startDate) : existing.startDate,
                endDate: endDate ? new Date(endDate) : existing.endDate,
                value: value !== undefined ? (value ? parseFloat(value) : null) : existing.value,
                currency: currency || existing.currency,
                contractType: contractType || existing.contractType,
                autoRenew: autoRenew !== undefined ? autoRenew : existing.autoRenew,
                renewalNotice: renewalNotice !== undefined ? (renewalNotice ? parseInt(renewalNotice) : null) : existing.renewalNotice,
                internalNotes: internalNotes !== undefined ? internalNotes : existing.internalNotes
            },
            include: {
                customer: { select: { id: true, name: true, email: true } },
                vendor: { select: { id: true, name: true, email: true } }
            }
        });

        res.json({ success: true, message: "Contract updated", contract });
    } catch (error) {
        logger.error("Error updating contract:", error);
        res.status(500).json({ success: false, message: "Failed to update contract" });
    }
};

// ============================================
// DELETE CONTRACT
// ============================================
export const deleteContract = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const contract = await prisma.customerContract.findFirst({
            where: { id, companyId }
        });

        if (!contract) {
            return res.status(404).json({ success: false, message: "Contract not found" });
        }

        // Can only delete Draft contracts
        if (contract.status !== 'Draft') {
            return res.status(400).json({
                success: false,
                message: "Can only delete draft contracts"
            });
        }

        // Delete document from S3 if exists
        if (contract.documentUrl) {
            try {
                await documentService.deleteDocument(contract.documentUrl);
            } catch (e) {
                logger.warn("Failed to delete contract document from S3:", e.message);
            }
        }

        await prisma.customerContract.delete({ where: { id } });

        res.json({ success: true, message: "Contract deleted" });
    } catch (error) {
        logger.error("Error deleting contract:", error);
        res.status(500).json({ success: false, message: "Failed to delete contract" });
    }
};

// ============================================
// SEND FOR ACKNOWLEDGMENT
// ============================================
export const sendForAcknowledgment = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const contract = await prisma.customerContract.findFirst({
            where: { id, companyId },
            include: { customer: true }
        });

        if (!contract) {
            return res.status(404).json({ success: false, message: "Contract not found" });
        }

        if (contract.status !== 'Draft' && contract.status !== 'Active') {
            return res.status(400).json({
                success: false,
                message: `Cannot send contract with status: ${contract.status}`
            });
        }

        const updated = await prisma.customerContract.update({
            where: { id },
            data: { status: 'PendingAcknowledgment' }
        });

        // Create notification for customer or vendor
        if (contract.customerId) {
            await prisma.customerNotification.create({
                data: {
                    customerId: contract.customerId,
                    companyId,
                    type: 'Contract',
                    title: 'New Contract Awaiting Acknowledgment',
                    message: `Please review and acknowledge "${contract.title}" (${contract.contractNumber}).`,
                    relatedType: 'contract',
                    relatedId: id
                }
            }).catch(() => { });
        } else if (contract.vendorId) {
            await prisma.vendorNotification.create({
                data: {
                    vendorId: contract.vendorId,
                    companyId,
                    type: 'Contract',
                    title: 'New Contract Awaiting Acknowledgment',
                    message: `Please review and acknowledge "${contract.title}" (${contract.contractNumber}).`,
                    relatedType: 'contract',
                    relatedId: id
                }
            }).catch(() => { });
        }

        logger.info(`Contract ${contract.contractNumber} sent for acknowledgment to ${contract.customer?.name || contract.vendor?.name}`);

        res.json({
            success: true,
            message: "Contract sent for acknowledgment",
            contract: updated
        });
    } catch (error) {
        logger.error("Error sending contract for acknowledgment:", error);
        res.status(500).json({ success: false, message: "Failed to send contract" });
    }
};

// ============================================
// UPLOAD CONTRACT DOCUMENT
// ============================================
export const uploadContractDocument = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        if (!req.file) {
            return res.status(400).json({ success: false, message: "No file uploaded" });
        }

        const contract = await prisma.customerContract.findFirst({
            where: { id, companyId }
        });

        if (!contract) {
            return res.status(404).json({ success: false, message: "Contract not found" });
        }

        // Validate file
        const validation = documentService.validateDocument(req.file, {
            maxSize: 10 * 1024 * 1024,
            allowedTypes: ['application/pdf']
        });

        if (!validation.valid) {
            return res.status(400).json({ success: false, message: validation.error });
        }

        // Delete old document if exists
        if (contract.documentUrl) {
            try {
                await documentService.deleteDocument(contract.documentUrl);
            } catch (e) {
                logger.warn("Failed to delete old document:", e.message);
            }
        }

        // Upload new document
        const uploadResult = await documentService.uploadDocument(req.file.buffer, {
            companyId,
            entityType: 'contract',
            entityId: id,
            originalFilename: req.file.originalname,
            contentType: req.file.mimetype
        });

        // Update contract with document URL
        const updated = await prisma.customerContract.update({
            where: { id },
            data: {
                documentUrl: uploadResult.url,
                s3Key: uploadResult.key,
                fileHash: uploadResult.hash
            }
        });

        logger.info(`Document uploaded for contract ${contract.contractNumber}`);

        res.json({
            success: true,
            message: "Document uploaded successfully",
            documentUrl: uploadResult.url,
            contract: updated
        });
    } catch (error) {
        logger.error("Error uploading contract document:", error);
        res.status(500).json({ success: false, message: "Failed to upload document" });
    }
};

// ============================================
// ACTIVATE CONTRACT (Set to Active)
// ============================================
export const activateContract = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const contract = await prisma.customerContract.findFirst({
            where: { id, companyId }
        });

        if (!contract) {
            return res.status(404).json({ success: false, message: "Contract not found" });
        }

        if (contract.status !== 'Acknowledged') {
            return res.status(400).json({
                success: false,
                message: "Can only activate acknowledged contracts"
            });
        }

        const updated = await prisma.customerContract.update({
            where: { id },
            data: { status: 'Active' }
        });

        res.json({ success: true, message: "Contract activated", contract: updated });
    } catch (error) {
        logger.error("Error activating contract:", error);
        res.status(500).json({ success: false, message: "Failed to activate contract" });
    }
};

// ============================================
// TERMINATE CONTRACT
// ============================================
export const terminateContract = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { reason } = req.body;

        const contract = await prisma.customerContract.findFirst({
            where: { id, companyId }
        });

        if (!contract) {
            return res.status(404).json({ success: false, message: "Contract not found" });
        }

        const updated = await prisma.customerContract.update({
            where: { id },
            data: {
                status: 'Terminated',
                internalNotes: contract.internalNotes
                    ? `${contract.internalNotes}\n\nTermination Reason: ${reason || 'Not specified'}`
                    : `Termination Reason: ${reason || 'Not specified'}`
            }
        });

        // Notify customer
        await prisma.customerNotification.create({
            data: {
                customerId: contract.customerId,
                companyId,
                type: 'System',
                title: 'Contract Terminated',
                message: `Contract "${contract.title}" (${contract.contractNumber}) has been terminated.`,
                relatedType: 'contract',
                relatedId: id
            }
        }).catch(() => { });

        res.json({ success: true, message: "Contract terminated", contract: updated });
    } catch (error) {
        logger.error("Error terminating contract:", error);
        res.status(500).json({ success: false, message: "Failed to terminate contract" });
    }
};

/**
 * Get contract download URL for admin
 */
export const getContractDownloadUrl = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const contract = await prisma.customerContract.findFirst({
            where: { id, companyId }
        });

        if (!contract) {
            return res.status(404).json({ success: false, message: "Contract not found" });
        }

        if (!contract.documentUrl) {
            return res.status(400).json({ success: false, message: "Contract has no document" });
        }

        // Generate presigned URL for download with attachment disposition
        const downloadUrl = await documentService.getDocumentPresignedUrl(contract.documentUrl, 3600, {
            download: true,
            filename: `${contract.contractNumber}.pdf`
        });

        res.json({ success: true, downloadUrl });
    } catch (error) {
        logger.error("Error generating contract download URL:", error);
        res.status(500).json({ success: false, message: "Failed to generate download URL" });
    }
};

export default {
    getContracts,
    getContractStats,
    getContractById,
    createContract,
    updateContract,
    deleteContract,
    sendForAcknowledgment,
    uploadContractDocument,
    activateContract,
    terminateContract,
    getContractDownloadUrl
};
