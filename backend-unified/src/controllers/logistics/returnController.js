// src/controllers/logistics/returnController.js
// Controller for return request management operations

import prisma from "../../utils/prisma.js";
import { getCarrierAdapter } from "../../services/carriers/CarrierAdapterFactory.js";
import { notifyShipmentStatusChange } from "../../services/logistics/shipmentNotificationService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("returnController");

/**
 * Handle errors consistently
 */
function handleError(res, err, message = "Server error", status = 500) {
    logger.error(message, err);
    return res.status(status).json({
        success: false,
        message,
        error: err.message
    });
}

/**
 * Generate auto-incremented return number
 */
async function generateReturnNumber(companyId) {
    const lastReturn = await prisma.returnRequest.findFirst({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        select: { returnNumber: true }
    });

    let nextNumber = 1;
    if (lastReturn?.returnNumber) {
        const match = lastReturn.returnNumber.match(/RTN-(\d+)/);
        if (match) {
            nextNumber = parseInt(match[1], 10) + 1;
        }
    }

    return `RTN-${String(nextNumber).padStart(5, "0")}`;
}

// ============================================
// RETURN REQUEST CRUD OPERATIONS
// ============================================

/**
 * Create a new return request
 */
export async function createReturnRequest(req, res) {
    try {
        const { companyId } = req.context;
        const {
            originalShipmentId,
            salesOrderId,
            invoiceId,
            customerId,
            type = "CustomerReturn",
            reason,
            reasonCode,
            reasonCategory,
            returnItems,
            pickupName,
            pickupPhone,
            pickupEmail,
            pickupAddressLine1,
            pickupAddressLine2,
            pickupCity,
            pickupState,
            pickupPincode,
            customerPhotos,
            notes,
            customerNotes
        } = req.body;

        // Either originalShipmentId or customerId is required
        if (!originalShipmentId && !customerId) {
            return res.status(400).json({
                success: false,
                message: "Either original shipment or customer is required"
            });
        }

        // If originalShipmentId provided, get shipment details
        let shipment = null;
        if (originalShipmentId) {
            shipment = await prisma.shipment.findFirst({
                where: { id: originalShipmentId, companyId },
                include: {
                    customer: {
                        select: { id: true, name: true, phone: true, email: true }
                    }
                }
            });

            if (!shipment) {
                return res.status(404).json({
                    success: false,
                    message: "Original shipment not found"
                });
            }

            // Only allow returns for delivered shipments
            if (!["Delivered", "PartialDelivered"].includes(shipment.status)) {
                return res.status(400).json({
                    success: false,
                    message: "Returns can only be created for delivered shipments"
                });
            }
        }

        const returnNumber = await generateReturnNumber(companyId);

        const returnRequest = await prisma.returnRequest.create({
            data: {
                companyId,
                returnNumber,
                originalShipmentId,
                salesOrderId: salesOrderId || shipment?.salesOrderId,
                invoiceId: invoiceId || shipment?.invoiceId,
                customerId: customerId || shipment?.customerId,
                type,
                status: "Requested",
                reason,
                reasonCode,
                reasonCategory,
                returnItems,
                pickupName: pickupName || shipment?.destName,
                pickupPhone: pickupPhone || shipment?.destPhone,
                pickupEmail: pickupEmail || shipment?.destEmail,
                pickupAddressLine1: pickupAddressLine1 || shipment?.destAddressLine1,
                pickupAddressLine2: pickupAddressLine2 || shipment?.destAddressLine2,
                pickupCity: pickupCity || shipment?.destCity,
                pickupState: pickupState || shipment?.destState,
                pickupPincode: pickupPincode || shipment?.destPincode,
                customerPhotos: customerPhotos || [],
                notes,
                customerNotes,
                createdById: req.context?.userId || req.context?.employeeId
            },
            include: {
                customer: {
                    select: { id: true, name: true, email: true }
                },
                originalShipment: {
                    select: { id: true, shipmentNumber: true, status: true }
                }
            }
        });

        logger.info(`Return request ${returnNumber} created for shipment ${shipment?.shipmentNumber || 'N/A'}`);

        return res.status(201).json({
            success: true,
            message: "Return request created successfully",
            returnRequest
        });
    } catch (error) {
        return handleError(res, error, "Failed to create return request");
    }
}

/**
 * Get all return requests with filters
 */
export async function getReturnRequests(req, res) {
    try {
        const { companyId } = req.context;
        const {
            status,
            type,
            customerId,
            startDate,
            endDate,
            search,
            page = 1,
            limit = 20
        } = req.query;

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const where = { companyId };

        if (status) {
            where.status = status;
        }

        if (type) {
            where.type = type;
        }

        if (customerId) {
            where.customerId = customerId;
        }

        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) {
                where.createdAt.gte = new Date(startDate);
            }
            if (endDate) {
                where.createdAt.lte = new Date(endDate);
            }
        }

        if (search) {
            where.OR = [
                { returnNumber: { contains: search, mode: "insensitive" } },
                { reason: { contains: search, mode: "insensitive" } }
            ];
        }

        const [returns, total] = await Promise.all([
            prisma.returnRequest.findMany({
                where,
                include: {
                    customer: {
                        select: { id: true, name: true, email: true }
                    },
                    originalShipment: {
                        select: {
                            id: true, shipmentNumber: true, trackingNumber: true
                        }
                    },
                    returnShipment: {
                        select: {
                            id: true, shipmentNumber: true, trackingNumber: true, status: true
                        }
                    }
                },
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit)
            }),
            prisma.returnRequest.count({ where })
        ]);

        return res.json({
            success: true,
            returns,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        return handleError(res, error, "Failed to get return requests");
    }
}

/**
 * Get single return request by ID
 */
export async function getReturnRequestById(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const returnRequest = await prisma.returnRequest.findFirst({
            where: { id, companyId },
            include: {
                customer: {
                    select: { id: true, name: true, email: true, phone: true }
                },
                originalShipment: {
                    include: {
                        carrier: {
                            select: { id: true, name: true, code: true }
                        },
                        items: {
                            select: {
                                id: true, title: true, quantity: true, unitPrice: true
                            }
                        }
                    }
                },
                returnShipment: {
                    select: {
                        id: true, shipmentNumber: true, trackingNumber: true, status: true,
                        carrier: { select: { id: true, name: true } }
                    }
                },
                salesOrder: {
                    select: { id: true, soNumber: true }
                },
                invoice: {
                    select: { id: true, invoiceNumber: true }
                }
            }
        });

        if (!returnRequest) {
            return res.status(404).json({
                success: false,
                message: "Return request not found"
            });
        }

        return res.json({
            success: true,
            returnRequest
        });
    } catch (error) {
        return handleError(res, error, "Failed to get return request");
    }
}

/**
 * Approve return request
 */
export async function approveReturn(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { notes } = req.body;

        const returnRequest = await prisma.returnRequest.findFirst({
            where: { id, companyId }
        });

        if (!returnRequest) {
            return res.status(404).json({
                success: false,
                message: "Return request not found"
            });
        }

        if (!["Requested", "Pending"].includes(returnRequest.status)) {
            return res.status(400).json({
                success: false,
                message: "Return request cannot be approved in current state"
            });
        }

        await prisma.returnRequest.update({
            where: { id },
            data: {
                status: "Approved",
                notes: notes ? `${returnRequest.notes || ""}\nApproved: ${notes}` : returnRequest.notes
            }
        });

        logger.info(`Return request ${returnRequest.returnNumber} approved`);

        return res.json({
            success: true,
            message: "Return request approved"
        });
    } catch (error) {
        return handleError(res, error, "Failed to approve return");
    }
}

/**
 * Reject return request
 */
export async function rejectReturn(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { reason } = req.body;

        if (!reason) {
            return res.status(400).json({
                success: false,
                message: "Rejection reason is required"
            });
        }

        const returnRequest = await prisma.returnRequest.findFirst({
            where: { id, companyId }
        });

        if (!returnRequest) {
            return res.status(404).json({
                success: false,
                message: "Return request not found"
            });
        }

        if (!["Requested", "Pending"].includes(returnRequest.status)) {
            return res.status(400).json({
                success: false,
                message: "Return request cannot be rejected in current state"
            });
        }

        await prisma.returnRequest.update({
            where: { id },
            data: {
                status: "Rejected",
                resolution: "Rejected",
                resolutionNotes: reason,
                resolvedAt: new Date(),
                resolvedBy: req.context?.userId || req.context?.employeeId
            }
        });

        logger.info(`Return request ${returnRequest.returnNumber} rejected: ${reason}`);

        return res.json({
            success: true,
            message: "Return request rejected"
        });
    } catch (error) {
        return handleError(res, error, "Failed to reject return");
    }
}

/**
 * Schedule return pickup
 */
export async function scheduleReturnPickup(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { scheduledDate, timeSlot, carrierId } = req.body;

        const returnRequest = await prisma.returnRequest.findFirst({
            where: { id, companyId },
            include: {
                originalShipment: true
            }
        });

        if (!returnRequest) {
            return res.status(404).json({
                success: false,
                message: "Return request not found"
            });
        }

        if (returnRequest.status !== "Approved") {
            return res.status(400).json({
                success: false,
                message: "Return must be approved before scheduling pickup"
            });
        }

        await prisma.returnRequest.update({
            where: { id },
            data: {
                status: "PickupScheduled",
                pickupScheduled: scheduledDate ? new Date(scheduledDate) : new Date(),
                pickupSlot: timeSlot,
                returnCarrierId: carrierId || returnRequest.originalShipment?.carrierId
            }
        });

        logger.info(`Return pickup scheduled for ${returnRequest.returnNumber}`);

        return res.json({
            success: true,
            message: "Pickup scheduled successfully"
        });
    } catch (error) {
        return handleError(res, error, "Failed to schedule return pickup");
    }
}

/**
 * Create return shipment
 */
export async function createReturnShipment(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { carrierId, useCarrierApi = true } = req.body;

        const returnRequest = await prisma.returnRequest.findFirst({
            where: { id, companyId },
            include: {
                originalShipment: {
                    include: {
                        carrier: true,
                        items: true
                    }
                },
                customer: true
            }
        });

        if (!returnRequest) {
            return res.status(404).json({
                success: false,
                message: "Return request not found"
            });
        }

        if (returnRequest.returnShipmentId) {
            return res.status(400).json({
                success: false,
                message: "Return shipment already exists",
                returnShipmentId: returnRequest.returnShipmentId
            });
        }

        // Get carrier
        const carrier = await prisma.carrier.findFirst({
            where: {
                id: carrierId || returnRequest.returnCarrierId || returnRequest.originalShipment?.carrierId,
                companyId
            }
        });

        if (!carrier) {
            return res.status(400).json({
                success: false,
                message: "Carrier not found. Please specify a carrier."
            });
        }

        // Generate return shipment number
        const lastShipment = await prisma.shipment.findFirst({
            where: { companyId },
            orderBy: { createdAt: "desc" },
            select: { shipmentNumber: true }
        });

        let nextNum = 1;
        if (lastShipment?.shipmentNumber) {
            const match = lastShipment.shipmentNumber.match(/SHP-(\d+)/);
            if (match) {
                nextNum = parseInt(match[1], 10) + 1;
            }
        }
        const shipmentNumber = `SHP-${String(nextNum).padStart(5, "0")}`;

        // Create return shipment (reverse of original)
        const originalShipment = returnRequest.originalShipment;

        const returnShipment = await prisma.shipment.create({
            data: {
                companyId,
                shipmentNumber,
                type: "Return",
                status: "Pending",
                carrierId: carrier.id,
                customerId: returnRequest.customerId,
                isReturn: true,
                returnReason: returnRequest.reason,
                originalShipmentId: originalShipment?.id,

                // Swap origin/destination
                originName: returnRequest.pickupName || originalShipment?.destName,
                originPhone: returnRequest.pickupPhone || originalShipment?.destPhone,
                originAddressLine1: returnRequest.pickupAddressLine1 || originalShipment?.destAddressLine1,
                originAddressLine2: returnRequest.pickupAddressLine2 || originalShipment?.destAddressLine2,
                originCity: returnRequest.pickupCity || originalShipment?.destCity,
                originState: returnRequest.pickupState || originalShipment?.destState,
                originPincode: returnRequest.pickupPincode || originalShipment?.destPincode,

                destName: originalShipment?.originName || originalShipment?.originCompany,
                destPhone: originalShipment?.originPhone,
                destAddressLine1: originalShipment?.originAddressLine1,
                destAddressLine2: originalShipment?.originAddressLine2,
                destCity: originalShipment?.originCity,
                destState: originalShipment?.originState,
                destPincode: originalShipment?.originPincode,

                paymentMode: "Prepaid", // Returns are always prepaid
                declaredWeight: originalShipment?.declaredWeight,
                notes: `Return for ${originalShipment?.shipmentNumber || 'order'}`,
                createdById: req.context?.userId || req.context?.employeeId
            }
        });

        // Try to create with carrier API
        let carrierResult = null;
        if (useCarrierApi && (carrier.apiKey || carrier.apiEndpoint)) {
            try {
                const adapter = getCarrierAdapter(carrier);
                carrierResult = await adapter.createReturn(returnShipment, returnRequest.reason);

                // Update shipment with AWB
                await prisma.shipment.update({
                    where: { id: returnShipment.id },
                    data: {
                        trackingNumber: carrierResult.awb,
                        carrierResponse: carrierResult.rawResponse
                    }
                });
            } catch (err) {
                logger.warn(`Could not create carrier return: ${err.message}`);
            }
        }

        // Update return request
        await prisma.returnRequest.update({
            where: { id },
            data: {
                returnShipmentId: returnShipment.id,
                returnTrackingNumber: carrierResult?.awb,
                returnCarrierId: carrier.id,
                status: "InTransit"
            }
        });

        logger.info(`Return shipment ${shipmentNumber} created for return ${returnRequest.returnNumber}`);

        return res.json({
            success: true,
            message: "Return shipment created",
            returnShipment: {
                id: returnShipment.id,
                shipmentNumber: returnShipment.shipmentNumber,
                trackingNumber: carrierResult?.awb
            }
        });
    } catch (error) {
        return handleError(res, error, "Failed to create return shipment");
    }
}

/**
 * Mark return as received at warehouse
 */
export async function markReceived(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { notes } = req.body;

        const returnRequest = await prisma.returnRequest.findFirst({
            where: { id, companyId }
        });

        if (!returnRequest) {
            return res.status(404).json({
                success: false,
                message: "Return request not found"
            });
        }

        await prisma.returnRequest.update({
            where: { id },
            data: {
                status: "Received",
                qcStatus: "Pending",
                notes: notes ? `${returnRequest.notes || ""}\nReceived: ${notes}` : returnRequest.notes
            }
        });

        // Update return shipment if exists
        if (returnRequest.returnShipmentId) {
            await prisma.shipment.update({
                where: { id: returnRequest.returnShipmentId },
                data: {
                    status: "Delivered",
                    actualDelivery: new Date()
                }
            });
        }

        logger.info(`Return ${returnRequest.returnNumber} marked as received`);

        return res.json({
            success: true,
            message: "Return marked as received"
        });
    } catch (error) {
        return handleError(res, error, "Failed to mark return as received");
    }
}

/**
 * Update QC/inspection status
 */
export async function updateQCStatus(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { qcStatus, qcNotes, qcChecklist, qcPhotos } = req.body;

        const returnRequest = await prisma.returnRequest.findFirst({
            where: { id, companyId }
        });

        if (!returnRequest) {
            return res.status(404).json({
                success: false,
                message: "Return request not found"
            });
        }

        if (returnRequest.status !== "Received" && returnRequest.qcStatus !== "InProgress") {
            return res.status(400).json({
                success: false,
                message: "Return must be received before QC"
            });
        }

        const updateData = {
            qcStatus,
            qcNotes,
            qcChecklist,
            status: qcStatus === "Pending" ? "InspectionPending" : "Inspected"
        };

        if (qcPhotos) {
            updateData.qcPhotos = [...(returnRequest.qcPhotos || []), ...qcPhotos];
        }

        if (["Passed", "Failed", "PartialPass"].includes(qcStatus)) {
            updateData.qcCompletedAt = new Date();
            updateData.qcCompletedBy = req.context?.userId || req.context?.employeeId;
        }

        await prisma.returnRequest.update({
            where: { id },
            data: updateData
        });

        logger.info(`Return ${returnRequest.returnNumber} QC updated: ${qcStatus}`);

        return res.json({
            success: true,
            message: "QC status updated"
        });
    } catch (error) {
        return handleError(res, error, "Failed to update QC status");
    }
}

/**
 * Process return resolution (refund/exchange/reject)
 */
export async function processResolution(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const {
            resolution,
            refundAmount,
            refundMethod,
            resolutionNotes,
            restockable,
            restockingFee,
            shippingDeduction
        } = req.body;

        if (!resolution) {
            return res.status(400).json({
                success: false,
                message: "Resolution is required"
            });
        }

        const returnRequest = await prisma.returnRequest.findFirst({
            where: { id, companyId }
        });

        if (!returnRequest) {
            return res.status(404).json({
                success: false,
                message: "Return request not found"
            });
        }

        const updateData = {
            resolution,
            resolutionNotes,
            resolvedAt: new Date(),
            resolvedBy: req.context?.userId || req.context?.employeeId,
            status: "Completed"
        };

        if (restockable !== undefined) {
            updateData.restockable = restockable;
        }

        if (restockingFee) {
            updateData.restockingFee = restockingFee;
        }

        if (shippingDeduction) {
            updateData.shippingDeduction = shippingDeduction;
        }

        // Handle refund resolutions
        if (["FullRefund", "PartialRefund", "StoreCredit"].includes(resolution)) {
            updateData.refundAmount = refundAmount;
            updateData.refundMethod = refundMethod;
            updateData.refundStatus = "Pending";
            updateData.status = "ProcessingRefund";
        }

        await prisma.returnRequest.update({
            where: { id },
            data: updateData
        });

        logger.info(`Return ${returnRequest.returnNumber} resolved: ${resolution}`);

        return res.json({
            success: true,
            message: "Return resolution processed"
        });
    } catch (error) {
        return handleError(res, error, "Failed to process resolution");
    }
}

/**
 * Get return statistics
 */
export async function getReturnStats(req, res) {
    try {
        const { companyId } = req.context;
        const { startDate, endDate } = req.query;

        const dateFilter = {};
        if (startDate) {
            dateFilter.gte = new Date(startDate);
        }
        if (endDate) {
            dateFilter.lte = new Date(endDate);
        }

        const where = { companyId };
        if (startDate || endDate) {
            where.createdAt = dateFilter;
        }

        const [
            total,
            requested,
            approved,
            inTransit,
            received,
            completed,
            rejected,
            byType,
            byResolution
        ] = await Promise.all([
            prisma.returnRequest.count({ where }),
            prisma.returnRequest.count({ where: { ...where, status: "Requested" } }),
            prisma.returnRequest.count({ where: { ...where, status: "Approved" } }),
            prisma.returnRequest.count({ where: { ...where, status: "InTransit" } }),
            prisma.returnRequest.count({ where: { ...where, status: "Received" } }),
            prisma.returnRequest.count({ where: { ...where, status: "Completed" } }),
            prisma.returnRequest.count({ where: { ...where, status: "Rejected" } }),
            prisma.returnRequest.groupBy({
                by: ["type"],
                where,
                _count: { type: true }
            }),
            prisma.returnRequest.groupBy({
                by: ["resolution"],
                where: { ...where, resolution: { not: null } },
                _count: { resolution: true }
            })
        ]);

        return res.json({
            success: true,
            stats: {
                total,
                byStatus: {
                    requested,
                    approved,
                    inTransit,
                    received,
                    completed,
                    rejected
                },
                byType: byType.reduce((acc, t) => {
                    acc[t.type] = t._count.type;
                    return acc;
                }, {}),
                byResolution: byResolution.reduce((acc, r) => {
                    acc[r.resolution] = r._count.resolution;
                    return acc;
                }, {})
            }
        });
    } catch (error) {
        return handleError(res, error, "Failed to get return stats");
    }
}

export default {
    createReturnRequest,
    getReturnRequests,
    getReturnRequestById,
    approveReturn,
    rejectReturn,
    scheduleReturnPickup,
    createReturnShipment,
    markReceived,
    updateQCStatus,
    processResolution,
    getReturnStats
};
