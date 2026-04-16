import prisma from "../../utils/prisma.js";
import { notifyContractAcknowledged } from "../../services/notification/notificationEventEmitter.js";
import documentService from "../../utils/document/documentUploadService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("VendorContractController");

/**
 * Get vendor's contracts (from both VendorContract and CustomerContract tables)
 */
const getContracts = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { status, page = 1, limit = 20 } = req.query;

        // Build where clause for VendorContract
        const vendorContractWhere = { vendorId, companyId };
        if (status) {
            vendorContractWhere.status = status;
        }

        // Build where clause for CustomerContract (contracts assigned to this vendor)
        const customerContractWhere = { vendorId, companyId };
        if (status) {
            customerContractWhere.status = status;
        }

        // Query both tables in parallel
        const [vendorContracts, customerContracts, vendorTotal, customerTotal] = await Promise.all([
            prisma.vendorContract.findMany({
                where: vendorContractWhere,
                orderBy: { startDate: 'desc' },
                select: {
                    id: true,
                    contractNumber: true,
                    title: true,
                    description: true,
                    startDate: true,
                    endDate: true,
                    value: true,
                    currency: true,
                    status: true,
                    documentUrl: true,
                    autoRenew: true,
                    createdAt: true
                }
            }),
            prisma.customerContract.findMany({
                where: customerContractWhere,
                orderBy: { startDate: 'desc' },
                select: {
                    id: true,
                    contractNumber: true,
                    title: true,
                    description: true,
                    startDate: true,
                    endDate: true,
                    value: true,
                    currency: true,
                    status: true,
                    documentUrl: true,
                    autoRenew: true,
                    createdAt: true,
                    contractType: true
                }
            }),
            prisma.vendorContract.count({ where: vendorContractWhere }),
            prisma.customerContract.count({ where: customerContractWhere })
        ]);

        // Merge contracts from both tables
        const allContracts = [
            ...vendorContracts.map(c => ({ ...c, source: 'vendor' })),
            ...customerContracts.map(c => ({ ...c, source: 'customer' }))
        ].sort((a, b) => new Date(b.startDate) - new Date(a.startDate));

        // Apply pagination to merged results
        const total = vendorTotal + customerTotal;
        const skip = (parseInt(page) - 1) * parseInt(limit);
        const paginatedContracts = allContracts.slice(skip, skip + parseInt(limit));

        // Add computed fields
        const contractsWithMeta = paginatedContracts.map(contract => {
            const now = new Date();
            const endDate = new Date(contract.endDate);
            const daysRemaining = Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));

            return {
                ...contract,
                daysRemaining,
                isExpiringSoon: daysRemaining > 0 && daysRemaining <= 30,
                isExpired: daysRemaining < 0
            };
        });

        res.json({
            success: true,
            data: {
                contracts: contractsWithMeta,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        console.error('Get contracts error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch contracts',
            error: error.message
        });
    }
};

/**
 * Get contract details (from either VendorContract or CustomerContract)
 */
const getContractDetails = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { id } = req.params;

        // Try VendorContract first
        let contract = await prisma.vendorContract.findFirst({
            where: {
                id,
                vendorId,
                companyId
            }
        });

        let source = 'vendor';

        // If not found, try CustomerContract
        if (!contract) {
            contract = await prisma.customerContract.findFirst({
                where: {
                    id,
                    vendorId,
                    companyId
                }
            });
            source = 'customer';
        }

        if (!contract) {
            return res.status(404).json({
                success: false,
                message: 'Contract not found'
            });
        }

        // Add computed fields
        const now = new Date();
        const endDate = new Date(contract.endDate);
        const daysRemaining = Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));

        // Generate presigned URL for secure document access (1 hour)
        let secureDocumentUrl = null;
        if (contract.documentUrl) {
            secureDocumentUrl = await documentService.getDocumentPresignedUrl(
                contract.documentUrl,
                3600
            );
        }

        res.json({
            success: true,
            data: {
                contract: {
                    ...contract,
                    daysRemaining,
                    isExpiringSoon: daysRemaining > 0 && daysRemaining <= 30,
                    isExpired: daysRemaining < 0,
                    secureDocumentUrl
                }
            }
        });
    } catch (error) {
        console.error('Get contract details error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch contract details',
            error: error.message
        });
    }
};

/**
 * Get contract summary stats (from both tables)
 */
const getContractSummary = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;

        // Query both contract tables
        const [vendorContracts, customerContracts] = await Promise.all([
            prisma.vendorContract.findMany({
                where: { vendorId, companyId },
                select: {
                    status: true,
                    endDate: true,
                    value: true
                }
            }),
            prisma.customerContract.findMany({
                where: { vendorId, companyId },
                select: {
                    status: true,
                    endDate: true,
                    value: true
                }
            })
        ]);

        // Merge contracts
        const contracts = [...vendorContracts, ...customerContracts];

        const now = new Date();
        const summary = {
            total: contracts.length,
            active: 0,
            expiringSoon: 0,
            expired: 0,
            totalValue: 0
        };

        contracts.forEach(contract => {
            const endDate = new Date(contract.endDate);
            const daysRemaining = Math.ceil((endDate - now) / (1000 * 60 * 60 * 24));

            if (contract.status === 'Active') {
                summary.active++;
                if (daysRemaining > 0 && daysRemaining <= 30) {
                    summary.expiringSoon++;
                }
            }
            if (daysRemaining < 0 || contract.status === 'Expired') {
                summary.expired++;
            }
            summary.totalValue += contract.value || 0;
        });

        res.json({
            success: true,
            data: { summary }
        });
    } catch (error) {
        console.error('Get contract summary error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch contract summary',
            error: error.message
        });
    }
};
/**
 * Acknowledge/sign a contract (vendor acknowledgment)
 * Handles both VendorContract and CustomerContract tables
 */
const acknowledgeContract = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { id } = req.params;
        const { acknowledgedBy, signature } = req.body;

        // Try VendorContract first
        let contract = await prisma.vendorContract.findFirst({
            where: { id, vendorId, companyId }
        });
        let source = 'vendor';

        // If not found, try CustomerContract
        if (!contract) {
            contract = await prisma.customerContract.findFirst({
                where: { id, vendorId, companyId }
            });
            source = 'customer';
        }

        if (!contract) {
            return res.status(404).json({
                success: false,
                message: 'Contract not found'
            });
        }

        let updatedContract;

        if (source === 'vendor') {
            // VendorContract - update description with acknowledgment note
            updatedContract = await prisma.vendorContract.update({
                where: { id },
                data: {
                    description: contract.description
                        ? `${contract.description}\n\n--- ACKNOWLEDGED BY VENDOR ---\nDate: ${new Date().toISOString()}\nBy: ${acknowledgedBy || 'Vendor'}`
                        : `--- ACKNOWLEDGED BY VENDOR ---\nDate: ${new Date().toISOString()}\nBy: ${acknowledgedBy || 'Vendor'}`
                }
            });
        } else {
            // CustomerContract - use dedicated acknowledgment fields and update status
            updatedContract = await prisma.customerContract.update({
                where: { id },
                data: {
                    status: 'Acknowledged',
                    acknowledgedAt: new Date(),
                    acknowledgedBy: acknowledgedBy || 'Vendor',
                    acknowledgeIp: req.ip || req.headers['x-forwarded-for'] || 'unknown',
                    digitalSignature: signature || null
                }
            });
        }

        // Trigger Internal Notification (Async)
        notifyContractAcknowledged({
            companyId: companyId,
            contract: updatedContract,
            entityName: acknowledgedBy || 'Vendor',
            type: 'VENDOR'
        }).catch(err => console.error("Contract acknowledgment notification failed:", err));

        res.json({
            success: true,
            message: 'Contract acknowledged successfully',
            data: { contract: updatedContract }
        });
    } catch (error) {
        console.error('Acknowledge contract error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to acknowledge contract',
            error: error.message
        });
    }
};

/**
 * Get contract download URL (presigned)
 * Handles both VendorContract and CustomerContract tables
 */
const getContractDocumentUrl = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { id } = req.params;

        // Try VendorContract first
        let contract = await prisma.vendorContract.findFirst({
            where: {
                id,
                vendorId,
                companyId,
                documentUrl: { not: null }
            }
        });

        // If not found, try CustomerContract
        if (!contract) {
            contract = await prisma.customerContract.findFirst({
                where: {
                    id,
                    vendorId,
                    companyId,
                    documentUrl: { not: null }
                }
            });
        }

        if (!contract) {
            return res.status(404).json({
                success: false,
                message: 'Contract or document not found'
            });
        }

        // Generate presigned URL (15 minutes for download)
        const downloadUrl = await documentService.getDocumentPresignedUrl(
            contract.documentUrl,
            900
        );

        res.json({
            success: true,
            data: {
                contractId: id,
                contractNumber: contract.contractNumber,
                downloadUrl,
                expiresIn: 900
            }
        });
    } catch (error) {
        logger.error('Error generating contract download URL:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate download URL',
            error: error.message
        });
    }
};

export {
    getContracts,
    getContractDetails,
    getContractSummary,
    acknowledgeContract,
    getContractDocumentUrl
};
