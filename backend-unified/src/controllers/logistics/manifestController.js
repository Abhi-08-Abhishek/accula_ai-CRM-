// src/controllers/logistics/manifestController.js
// Controller for manifest management operations

import prisma from "../../utils/prisma.js";
import { getCarrierAdapter } from "../../services/carriers/CarrierAdapterFactory.js";
import { createLogger } from "../../common/middleware/logger.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";

const logger = createLogger("manifestController");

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
 * Generate auto-incremented manifest number
 */
async function generateManifestNumber(companyId) {
    const lastManifest = await prisma.manifest.findFirst({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        select: { manifestNumber: true }
    });

    let nextNumber = 1;
    if (lastManifest?.manifestNumber) {
        const match = lastManifest.manifestNumber.match(/MAN-(\d+)/);
        if (match) {
            nextNumber = parseInt(match[1], 10) + 1;
        }
    }

    return `MAN-${String(nextNumber).padStart(5, "0")}`;
}

// ============================================
// MANIFEST CRUD OPERATIONS
// ============================================

/**
 * Create a new manifest for a carrier
 */
export async function createManifest(req, res) {
    try {
        const { companyId } = req.context;
        const { carrierId, notes, pickupLocation, pickupPhone } = req.body;

        if (!carrierId) {
            return res.status(400).json({
                success: false,
                message: "Carrier ID is required"
            });
        }

        // Verify carrier exists and belongs to company
        const carrier = await prisma.carrier.findFirst({
            where: { id: carrierId, companyId }
        });

        if (!carrier) {
            return res.status(404).json({
                success: false,
                message: "Carrier not found"
            });
        }

        // Check for existing open manifest for this carrier
        const existingOpen = await prisma.manifest.findFirst({
            where: {
                companyId,
                carrierId,
                status: "Open"
            }
        });

        if (existingOpen) {
            return res.status(400).json({
                success: false,
                message: "An open manifest already exists for this carrier",
                manifestId: existingOpen.id
            });
        }

        const manifestNumber = await generateManifestNumber(companyId);

        const manifest = await prisma.manifest.create({
            data: {
                companyId,
                carrierId,
                manifestNumber,
                status: "Open",
                notes,
                pickupLocation,
                pickupPhone,
                createdById: req.context?.userId || req.context?.employeeId
            },
            include: {
                carrier: {
                    select: { id: true, name: true, code: true }
                }
            }
        });

        logger.info(`Manifest ${manifestNumber} created for carrier ${carrier.name}`);

        return res.status(201).json({
            success: true,
            message: "Manifest created successfully",
            manifest
        });
    } catch (error) {
        return handleError(res, error, "Failed to create manifest");
    }
}

/**
 * Get all manifests with filters
 */
export async function getManifests(req, res) {
    try {
        const { companyId } = req.context;
        const {
            status,
            carrierId,
            startDate,
            endDate,
            page = 1,
            limit = 20
        } = req.query;

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const where = { companyId };

        if (status) {
            where.status = status;
        }

        if (carrierId) {
            where.carrierId = carrierId;
        }

        if (startDate || endDate) {
            where.manifestDate = {};
            if (startDate) {
                where.manifestDate.gte = new Date(startDate);
            }
            if (endDate) {
                where.manifestDate.lte = new Date(endDate);
            }
        }

        const [manifests, total] = await Promise.all([
            prisma.manifest.findMany({
                where,
                include: {
                    carrier: {
                        select: { id: true, name: true, code: true }
                    },
                    _count: {
                        select: { items: true }
                    }
                },
                orderBy: { createdAt: "desc" },
                skip,
                take: parseInt(limit)
            }),
            prisma.manifest.count({ where })
        ]);

        return res.json({
            success: true,
            manifests,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        return handleError(res, error, "Failed to get manifests");
    }
}

/**
 * Get single manifest by ID with items
 */
export async function getManifestById(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const manifest = await prisma.manifest.findFirst({
            where: { id, companyId },
            include: {
                carrier: {
                    select: {
                        id: true, name: true, code: true, type: true,
                        apiEndpoint: true, isActive: true
                    }
                },
                items: {
                    include: {
                        shipment: {
                            select: {
                                id: true,
                                shipmentNumber: true,
                                trackingNumber: true,
                                status: true,
                                destName: true,
                                destCity: true,
                                destPincode: true,
                                declaredWeight: true,
                                totalBoxes: true,
                                paymentMode: true,
                                codAmount: true
                            }
                        }
                    },
                    orderBy: { addedAt: "asc" }
                }
            }
        });

        if (!manifest) {
            return res.status(404).json({
                success: false,
                message: "Manifest not found"
            });
        }

        return res.json({
            success: true,
            manifest
        });
    } catch (error) {
        return handleError(res, error, "Failed to get manifest");
    }
}

/**
 * Add shipments to manifest
 */
export async function addShipmentsToManifest(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { shipmentIds } = req.body;

        if (!shipmentIds || !Array.isArray(shipmentIds) || shipmentIds.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Shipment IDs array is required"
            });
        }

        // Get manifest
        const manifest = await prisma.manifest.findFirst({
            where: { id, companyId }
        });

        if (!manifest) {
            return res.status(404).json({
                success: false,
                message: "Manifest not found"
            });
        }

        if (manifest.status !== "Open") {
            return res.status(400).json({
                success: false,
                message: "Cannot add shipments to a closed manifest"
            });
        }

        // Get shipments
        const shipments = await prisma.shipment.findMany({
            where: {
                id: { in: shipmentIds },
                companyId,
                carrierId: manifest.carrierId,
                status: { in: ["Pending", "AwaitingPickup"] }
            },
            select: {
                id: true,
                shipmentNumber: true,
                trackingNumber: true,
                declaredWeight: true,
                totalBoxes: true
            }
        });

        if (shipments.length === 0) {
            return res.status(400).json({
                success: false,
                message: "No valid shipments found to add"
            });
        }

        // Check which ones already exist
        const existingItems = await prisma.manifestItem.findMany({
            where: {
                manifestId: id,
                shipmentId: { in: shipments.map(s => s.id) }
            },
            select: { shipmentId: true }
        });

        const existingIds = new Set(existingItems.map(i => i.shipmentId));
        const newShipments = shipments.filter(s => !existingIds.has(s.id));

        if (newShipments.length === 0) {
            return res.status(400).json({
                success: false,
                message: "All selected shipments are already in this manifest"
            });
        }

        // Add shipments to manifest
        await prisma.manifestItem.createMany({
            data: newShipments.map(s => ({
                manifestId: id,
                shipmentId: s.id,
                shipmentNumber: s.shipmentNumber,
                trackingNumber: s.trackingNumber,
                weight: s.declaredWeight,
                pieces: s.totalBoxes || 1,
                addedBy: req.context?.userId || req.context?.employeeId
            }))
        });

        // Update manifest totals
        const totalWeight = newShipments.reduce((sum, s) => sum + (s.declaredWeight || 0), 0);
        const totalPieces = newShipments.reduce((sum, s) => sum + (s.totalBoxes || 1), 0);

        await prisma.manifest.update({
            where: { id },
            data: {
                totalShipments: { increment: newShipments.length },
                totalWeight: { increment: totalWeight },
                totalPieces: { increment: totalPieces }
            }
        });

        logger.info(`Added ${newShipments.length} shipments to manifest ${manifest.manifestNumber}`);

        return res.json({
            success: true,
            message: `Added ${newShipments.length} shipment(s) to manifest`,
            added: newShipments.length,
            skipped: shipments.length - newShipments.length
        });
    } catch (error) {
        return handleError(res, error, "Failed to add shipments to manifest");
    }
}

/**
 * Remove a shipment from manifest
 */
export async function removeShipmentFromManifest(req, res) {
    try {
        const { companyId } = req.context;
        const { id, shipmentId } = req.params;

        const manifest = await prisma.manifest.findFirst({
            where: { id, companyId }
        });

        if (!manifest) {
            return res.status(404).json({
                success: false,
                message: "Manifest not found"
            });
        }

        if (manifest.status !== "Open") {
            return res.status(400).json({
                success: false,
                message: "Cannot modify a closed manifest"
            });
        }

        const item = await prisma.manifestItem.findFirst({
            where: { manifestId: id, shipmentId }
        });

        if (!item) {
            return res.status(404).json({
                success: false,
                message: "Shipment not found in manifest"
            });
        }

        // Remove item
        await prisma.manifestItem.delete({
            where: { id: item.id }
        });

        // Update totals
        await prisma.manifest.update({
            where: { id },
            data: {
                totalShipments: { decrement: 1 },
                totalWeight: { decrement: item.weight || 0 },
                totalPieces: { decrement: item.pieces || 1 }
            }
        });

        return res.json({
            success: true,
            message: "Shipment removed from manifest"
        });
    } catch (error) {
        return handleError(res, error, "Failed to remove shipment from manifest");
    }
}

/**
 * Close manifest (lock it for handover)
 */
export async function closeManifest(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const manifest = await prisma.manifest.findFirst({
            where: { id, companyId },
            include: {
                carrier: true,
                items: {
                    include: {
                        shipment: {
                            select: { id: true, shipmentNumber: true, trackingNumber: true }
                        }
                    }
                }
            }
        });

        if (!manifest) {
            return res.status(404).json({
                success: false,
                message: "Manifest not found"
            });
        }

        if (manifest.status !== "Open") {
            return res.status(400).json({
                success: false,
                message: "Manifest is already closed"
            });
        }

        if (manifest.items.length === 0) {
            return res.status(400).json({
                success: false,
                message: "Cannot close an empty manifest"
            });
        }

        // Try to generate manifest with carrier API (if integrated)
        let carrierManifestData = null;
        if (manifest.carrier.apiKey || manifest.carrier.apiEndpoint) {
            try {
                const adapter = getCarrierAdapter(manifest.carrier);
                if (adapter.generateManifest) {
                    const shipmentIds = manifest.items
                        .filter(i => i.shipment?.trackingNumber)
                        .map(i => i.shipment.trackingNumber);

                    if (shipmentIds.length > 0) {
                        carrierManifestData = await adapter.generateManifest(shipmentIds);
                    }
                }
            } catch (err) {
                logger.warn(`Could not generate carrier manifest: ${err.message}`);
            }
        }

        // Update manifest status
        await prisma.manifest.update({
            where: { id },
            data: {
                status: "Closed",
                closedAt: new Date(),
                closedBy: req.context?.userId || req.context?.employeeId,
                carrierManifestUrl: carrierManifestData?.manifestUrl,
                carrierResponse: carrierManifestData
            }
        });

        // Update shipments status to AwaitingPickup
        await prisma.shipment.updateMany({
            where: {
                id: { in: manifest.items.map(i => i.shipmentId) }
            },
            data: {
                status: "AwaitingPickup"
            }
        });

        logger.info(`Manifest ${manifest.manifestNumber} closed with ${manifest.items.length} shipments`);

        return res.json({
            success: true,
            message: "Manifest closed successfully",
            carrierManifestUrl: carrierManifestData?.manifestUrl
        });
    } catch (error) {
        return handleError(res, error, "Failed to close manifest");
    }
}

/**
 * Schedule pickup for manifest
 */
export async function schedulePickup(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { scheduledDate, timeSlot } = req.body;

        const manifest = await prisma.manifest.findFirst({
            where: { id, companyId },
            include: {
                carrier: true,
                items: {
                    select: {
                        shipment: {
                            select: { trackingNumber: true }
                        }
                    }
                }
            }
        });

        if (!manifest) {
            return res.status(404).json({
                success: false,
                message: "Manifest not found"
            });
        }

        if (manifest.status === "Open") {
            return res.status(400).json({
                success: false,
                message: "Please close the manifest before scheduling pickup"
            });
        }

        // Try to schedule pickup via carrier API
        let pickupResult = null;
        if (manifest.carrier.apiKey || manifest.carrier.apiEndpoint) {
            try {
                const adapter = getCarrierAdapter(manifest.carrier);
                if (adapter.requestPickup) {
                    const awbs = manifest.items
                        .filter(i => i.shipment?.trackingNumber)
                        .map(i => i.shipment.trackingNumber);

                    if (awbs.length > 0) {
                        pickupResult = await adapter.requestPickup(awbs, scheduledDate);
                    }
                }
            } catch (err) {
                logger.warn(`Could not schedule carrier pickup: ${err.message}`);
            }
        }

        await prisma.manifest.update({
            where: { id },
            data: {
                status: "PickupScheduled",
                pickupScheduled: scheduledDate ? new Date(scheduledDate) : new Date(),
                estimatedPickup: timeSlot,
                carrierResponse: pickupResult ? {
                    ...manifest.carrierResponse,
                    pickup: pickupResult
                } : manifest.carrierResponse
            }
        });

        return res.json({
            success: true,
            message: pickupResult?.success
                ? "Pickup scheduled with carrier"
                : "Pickup scheduled (please arrange with carrier manually)",
            pickupResult
        });
    } catch (error) {
        return handleError(res, error, "Failed to schedule pickup");
    }
}

/**
 * Mark manifest as handed over
 */
export async function markHandover(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { handoverPerson, signatureUrl, notes } = req.body;

        const manifest = await prisma.manifest.findFirst({
            where: { id, companyId }
        });

        if (!manifest) {
            return res.status(404).json({
                success: false,
                message: "Manifest not found"
            });
        }

        if (!["Closed", "PickupScheduled"].includes(manifest.status)) {
            return res.status(400).json({
                success: false,
                message: "Manifest must be closed before handover"
            });
        }

        await prisma.manifest.update({
            where: { id },
            data: {
                status: "HandedOver",
                handedOverAt: new Date(),
                handoverPerson,
                handoverSignature: signatureUrl,
                handoverNotes: notes
            }
        });

        // Update shipments to PickedUp
        await prisma.shipment.updateMany({
            where: {
                manifestItems: {
                    some: { manifestId: id }
                }
            },
            data: {
                status: "PickedUp",
                actualPickup: new Date()
            }
        });

        logger.info(`Manifest ${manifest.manifestNumber} handed over`);

        return res.json({
            success: true,
            message: "Manifest marked as handed over"
        });
    } catch (error) {
        return handleError(res, error, "Failed to mark handover");
    }
}

/**
 * Get or create open manifest for carrier
 */
export async function getOrCreateOpenManifest(req, res) {
    try {
        const { companyId } = req.context;
        const { carrierId } = req.params;

        let manifest = await prisma.manifest.findFirst({
            where: {
                companyId,
                carrierId,
                status: "Open"
            },
            include: {
                carrier: {
                    select: { id: true, name: true, code: true }
                },
                _count: {
                    select: { items: true }
                }
            }
        });

        if (!manifest) {
            // Create new manifest
            const manifestNumber = await generateManifestNumber(companyId);
            manifest = await prisma.manifest.create({
                data: {
                    companyId,
                    carrierId,
                    manifestNumber,
                    status: "Open",
                    createdById: req.context?.userId || req.context?.employeeId
                },
                include: {
                    carrier: {
                        select: { id: true, name: true, code: true }
                    },
                    _count: {
                        select: { items: true }
                    }
                }
            });
        }

        return res.json({
            success: true,
            manifest
        });
    } catch (error) {
        return handleError(res, error, "Failed to get/create manifest");
    }
}

/**
 * Get manifest summary stats
 */
export async function getManifestStats(req, res) {
    try {
        const { companyId } = req.context;

        const [
            openCount,
            closedCount,
            pickupScheduledCount,
            todayHandovers
        ] = await Promise.all([
            prisma.manifest.count({ where: { companyId, status: "Open" } }),
            prisma.manifest.count({ where: { companyId, status: "Closed" } }),
            prisma.manifest.count({ where: { companyId, status: "PickupScheduled" } }),
            prisma.manifest.count({
                where: {
                    companyId,
                    status: "HandedOver",
                    handedOverAt: {
                        gte: new Date(new Date().setHours(0, 0, 0, 0))
                    }
                }
            })
        ]);

        return res.json({
            success: true,
            stats: {
                open: openCount,
                closed: closedCount,
                pickupScheduled: pickupScheduledCount,
                todayHandovers
            }
        });
    } catch (error) {
        return handleError(res, error, "Failed to get manifest stats");
    }
}

/**
 * Get manifest download URL
 */
export async function getManifestDownloadUrl(req, res) {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const manifest = await prisma.manifest.findFirst({
            where: { id, companyId }
        });

        if (!manifest) {
            return res.status(404).json({
                success: false,
                message: "Manifest not found"
            });
        }

        const urlToUse = manifest.carrierManifestUrl || manifest.manifestUrl;

        if (!urlToUse) {
            return res.status(400).json({
                success: false,
                message: "No manifest document available"
            });
        }

        // Generate presigned URL with attachment disposition
        const downloadUrl = await getPresignedUrl(urlToUse, 3600, {
            download: true,
            filename: `${manifest.manifestNumber}.pdf`
        });

        return res.json({
            success: true,
            data: { downloadUrl }
        });
    } catch (error) {
        return handleError(res, error, "Failed to generate manifest download URL");
    }
}

export default {
    createManifest,
    getManifests,
    getManifestById,
    addShipmentsToManifest,
    removeShipmentFromManifest,
    closeManifest,
    schedulePickup,
    markHandover,
    getOrCreateOpenManifest,
    getManifestStats,
    getManifestDownloadUrl
};
