import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { notifyShipmentCreated, notifyShipmentUpdated } from "../../services/notification/notificationEventEmitter.js";

const logger = createLogger("vendorPortalShipments");

// ============================================
// INDUSTRIAL STANDARD CONSTANTS
// (Based on Shiprocket, Delhivery, BlueDart standards)
// ============================================

const ALLOWED_MODES = ["Surface", "Air", "Express", "Rail", "Sea"];
const ALLOWED_PRIORITIES = ["Critical", "Express", "Standard", "Economy"];
const ALLOWED_STATUSES_FOR_VENDOR = ["Draft", "PickedUp", "InTransit"];

// Weight limits (in kg)
const WEIGHT_LIMITS = {
    MIN: 0.01,
    MAX_SURFACE: 500,    // 500 kg for surface
    MAX_AIR: 100,        // 100 kg for air
    MAX_EXPRESS: 50,     // 50 kg for express
    DEFAULT: 0.5,        // Default weight if not provided
};

// Box limits
const BOX_LIMITS = {
    MIN: 1,
    MAX: 100,
    DEFAULT: 1,
};

// Pincode validation (Indian pincode: 6 digits, starts with 1-9)
const isValidPincode = (pincode) => {
    if (!pincode) return true; // Optional field
    return /^[1-9][0-9]{5}$/.test(pincode.toString().trim());
};

// Phone validation (Indian phone: 10 digits)
const isValidPhone = (phone) => {
    if (!phone) return true; // Optional field
    const cleaned = phone.toString().replace(/[\s\-\+]/g, '');
    return /^(\+91)?[6-9]\d{9}$/.test(cleaned) || /^[6-9]\d{9}$/.test(cleaned);
};

// Calculate volumetric weight (L x W x H) / 5000
const calculateVolumetricWeight = (length, width, height) => {
    if (!length || !width || !height) return 0;
    return (length * width * height) / 5000;
};

// Calculate chargeable weight (max of actual and volumetric)
const calculateChargeableWeight = (actualWeight, volumetricWeight) => {
    return Math.max(actualWeight || 0, volumetricWeight || 0);
};


/**
 * Get all shipments for the logged-in vendor (inbound shipments to company from vendor)
 */
export const getVendorShipments = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const {
            page = 1,
            limit = 10,
            status,
            search,
            sortBy = "createdAt",
            sortOrder = "desc",
        } = req.query;

        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Build filter - inbound shipments from this vendor
        const where = { vendorId, companyId, type: "Inbound" };

        if (status && status !== "all") {
            where.status = status;
        }

        if (search) {
            where.OR = [
                { shipmentNumber: { contains: search, mode: "insensitive" } },
                { trackingNumber: { contains: search, mode: "insensitive" } },
            ];
        }

        // Validate sort field
        const validSortFields = ["createdAt", "shipmentNumber", "status", "estimatedDelivery"];
        const orderByField = validSortFields.includes(sortBy) ? sortBy : "createdAt";

        const [shipments, total] = await Promise.all([
            prisma.shipment.findMany({
                where,
                skip,
                take: parseInt(limit),
                orderBy: { [orderByField]: sortOrder === "asc" ? "asc" : "desc" },
                select: {
                    id: true,
                    shipmentNumber: true,
                    trackingNumber: true,
                    type: true,
                    priority: true,
                    status: true,
                    mode: true,
                    destCity: true,
                    destState: true,
                    estimatedDelivery: true,
                    actualDelivery: true,
                    totalBoxes: true,
                    createdAt: true,
                    carrier: {
                        select: { id: true, name: true, code: true, trackingUrl: true },
                    },
                    purchaseOrder: {
                        select: { id: true, poNumber: true },
                    },
                    _count: {
                        select: { items: true, events: true },
                    },
                },
            }),
            prisma.shipment.count({ where }),
        ]);

        return res.json({
            success: true,
            data: shipments,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    } catch (err) {
        logger.error("Failed to fetch vendor shipments", { error: err.message });
        return res.status(500).json({
            success: false,
            message: "Failed to fetch shipments",
            error: err.message,
        });
    }
};

/**
 * Get single shipment by ID with full details and timeline
 */
export const getShipmentById = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { id } = req.params;

        const shipment = await prisma.shipment.findFirst({
            where: { id, vendorId, companyId },
            include: {
                items: {
                    select: {
                        id: true,
                        title: true,
                        description: true,
                        quantity: true,
                        sku: true,
                        weight: true,
                    },
                },
                packages: {
                    orderBy: { packageNumber: "asc" },
                    select: {
                        id: true,
                        packageNumber: true,
                        length: true,
                        width: true,
                        height: true,
                        weight: true,
                        packageType: true,
                        status: true,
                    },
                },
                events: {
                    orderBy: { eventTime: "desc" },
                    select: {
                        id: true,
                        eventType: true,
                        status: true,
                        location: true,
                        city: true,
                        state: true,
                        description: true,
                        remarks: true,
                        eventTime: true,
                    },
                },
                carrier: {
                    select: {
                        id: true,
                        name: true,
                        code: true,
                        trackingUrl: true,
                    },
                },
                purchaseOrder: {
                    select: { id: true, poNumber: true },
                },
            },
        });

        if (!shipment) {
            return res.status(404).json({
                success: false,
                message: "Shipment not found",
            });
        }

        // Format response for vendor view
        const vendorShipment = {
            id: shipment.id,
            shipmentNumber: shipment.shipmentNumber,
            trackingNumber: shipment.trackingNumber,
            type: shipment.type,
            priority: shipment.priority,
            mode: shipment.mode,
            status: shipment.status,
            // Origin (vendor's warehouse)
            originName: shipment.originName,
            originCompany: shipment.originCompany,
            originPhone: shipment.originPhone,
            originAddressLine1: shipment.originAddressLine1,
            originAddressLine2: shipment.originAddressLine2,
            originCity: shipment.originCity,
            originState: shipment.originState,
            originPincode: shipment.originPincode,
            // Destination (company warehouse)
            destCity: shipment.destCity,
            destState: shipment.destState,
            destPincode: shipment.destPincode,
            // Dates
            scheduledPickup: shipment.scheduledPickup,
            actualPickup: shipment.actualPickup,
            estimatedDelivery: shipment.estimatedDelivery,
            actualDelivery: shipment.actualDelivery,
            // Weight & packages
            declaredWeight: shipment.declaredWeight,
            chargeableWeight: shipment.chargeableWeight,
            totalBoxes: shipment.totalBoxes,
            // Relations
            carrier: shipment.carrier,
            purchaseOrder: shipment.purchaseOrder,
            items: shipment.items,
            packages: shipment.packages,
            events: shipment.events,
            // Timestamps
            createdAt: shipment.createdAt,
            updatedAt: shipment.updatedAt,
        };

        return res.json({
            success: true,
            data: vendorShipment,
        });
    } catch (err) {
        logger.error("Failed to fetch shipment details", { error: err.message });
        return res.status(500).json({
            success: false,
            message: "Failed to fetch shipment details",
            error: err.message,
        });
    }
};

/**
 * Get shipment summary/stats for vendor dashboard
 */
export const getShipmentsSummary = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;

        const where = { vendorId, companyId, type: "Inbound" };

        // Get counts by status
        const statusCounts = await prisma.shipment.groupBy({
            by: ["status"],
            where,
            _count: { id: true },
        });

        // Calculate summary stats
        const byStatus = {};
        let totalCount = 0;
        statusCounts.forEach((item) => {
            byStatus[item.status] = item._count.id;
            totalCount += item._count.id;
        });

        // Get recent shipments for widget
        const recentShipments = await prisma.shipment.findMany({
            where,
            orderBy: { createdAt: "desc" },
            take: 3,
            select: {
                id: true,
                shipmentNumber: true,
                status: true,
                destCity: true,
                estimatedDelivery: true,
                carrier: { select: { name: true } },
            },
        });

        // Calculate category counts
        const inTransit = (byStatus.InTransit || 0) + (byStatus.OutForDelivery || 0) + (byStatus.AtHub || 0);
        const pending = (byStatus.Draft || 0) + (byStatus.Pending || 0) + (byStatus.AwaitingPickup || 0) + (byStatus.PickedUp || 0);
        const delivered = byStatus.Delivered || 0;
        const issues = (byStatus.Failed || 0) + (byStatus.Exception || 0);

        return res.json({
            success: true,
            data: {
                total: totalCount,
                inTransit,
                pending,
                delivered,
                issues,
                byStatus,
                recentShipments,
            },
        });
    } catch (err) {
        logger.error("Failed to fetch shipments summary", { error: err.message });
        return res.status(500).json({
            success: false,
            message: "Failed to fetch shipments summary",
            error: err.message,
        });
    }
};

/**
 * Generate a shipment number for vendor-created shipments
 */
const generateShipmentNumber = async (companyId) => {
    const today = new Date();
    const prefix = `SHP${today.getFullYear().toString().slice(-2)}${String(today.getMonth() + 1).padStart(2, "0")}`;

    const lastShipment = await prisma.shipment.findFirst({
        where: { companyId, shipmentNumber: { startsWith: prefix } },
        orderBy: { shipmentNumber: "desc" },
    });

    const lastNum = lastShipment ? parseInt(lastShipment.shipmentNumber.slice(-5)) : 0;
    return `${prefix}${String(lastNum + 1).padStart(5, "0")}`;
};

/**
 * Create an inbound shipment from vendor to company
 * Vendor uses this to notify company about incoming shipment for a PO
 */
export const createInboundShipment = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const {
            purchaseOrderId,
            carrierId,
            trackingNumber,
            mode = "Surface",
            priority = "Standard",
            // Origin (vendor's address)
            originName,
            originCompany,
            originPhone,
            originAddressLine1,
            originAddressLine2,
            originCity,
            originState,
            originPincode,
            // Shipment details
            declaredWeight,
            totalBoxes = 1,
            scheduledPickup,
            estimatedDelivery,
            items,
            notes,
        } = req.body;

        // ============================================
        // INDUSTRIAL STANDARD VALIDATION
        // ============================================

        // Sanitize and validate numeric inputs
        const sanitizedWeight = parseFloat(declaredWeight);
        const sanitizedBoxes = parseInt(totalBoxes);
        let safeWeight = isNaN(sanitizedWeight) || sanitizedWeight < 0 ? WEIGHT_LIMITS.DEFAULT : sanitizedWeight;
        let safeBoxes = isNaN(sanitizedBoxes) || sanitizedBoxes < 1 ? BOX_LIMITS.DEFAULT : sanitizedBoxes;

        // Validate mode (enum check)
        const safeMode = ALLOWED_MODES.includes(mode) ? mode : "Surface";

        // Validate priority
        const safePriority = ALLOWED_PRIORITIES.includes(priority) ? priority : "Standard";

        // Apply weight limits based on mode
        const maxWeight = safeMode === "Air" ? WEIGHT_LIMITS.MAX_AIR
            : safeMode === "Express" ? WEIGHT_LIMITS.MAX_EXPRESS
                : WEIGHT_LIMITS.MAX_SURFACE;

        if (safeWeight > maxWeight) {
            return res.status(400).json({
                success: false,
                message: `Weight exceeds maximum limit of ${maxWeight}kg for ${safeMode} mode`,
                code: "WEIGHT_LIMIT_EXCEEDED",
            });
        }

        // Validate box count
        if (safeBoxes > BOX_LIMITS.MAX) {
            return res.status(400).json({
                success: false,
                message: `Box count exceeds maximum limit of ${BOX_LIMITS.MAX}`,
                code: "BOX_LIMIT_EXCEEDED",
            });
        }

        // Validate pincode format (Indian standard: 6 digits)
        if (originPincode && !isValidPincode(originPincode)) {
            return res.status(400).json({
                success: false,
                message: "Invalid origin pincode format. Must be 6 digits.",
                code: "INVALID_PINCODE",
            });
        }

        // Validate phone format (Indian standard)
        if (originPhone && !isValidPhone(originPhone)) {
            return res.status(400).json({
                success: false,
                message: "Invalid phone format. Must be a valid Indian mobile number.",
                code: "INVALID_PHONE",
            });
        }

        logger.info("Creating inbound shipment", {
            vendorId,
            purchaseOrderId,
            mode: safeMode,
            priority: safePriority,
            weight: safeWeight,
            boxes: safeBoxes,
        });

        // Validate required fields
        if (!purchaseOrderId) {
            return res.status(400).json({
                success: false,
                message: "Purchase Order ID is required",
                code: "MISSING_PO_ID",
            });
        }

        // Verify PO belongs to this vendor
        const purchaseOrder = await prisma.purchaseOrder.findFirst({
            where: { id: purchaseOrderId, vendorId, companyId },
            include: { vendor: true, items: true },
        });

        if (!purchaseOrder) {
            return res.status(404).json({
                success: false,
                message: "Purchase order not found or doesn't belong to this vendor",
            });
        }

        // Get company details for destination
        const company = await prisma.company.findUnique({
            where: { id: companyId },
        });

        // Generate shipment number
        const shipmentNumber = await generateShipmentNumber(companyId);

        // Create shipment
        const shipment = await prisma.shipment.create({
            data: {
                companyId,
                vendorId,
                purchaseOrderId,
                carrierId: carrierId || null,
                shipmentNumber,
                trackingNumber: trackingNumber || null,
                type: "Inbound",
                mode: safeMode,
                priority: safePriority,
                status: trackingNumber ? "PickedUp" : "Pending",
                // Origin (vendor)
                originName: originName || purchaseOrder.vendor.contactName,
                originCompany: originCompany || purchaseOrder.vendor.name,
                originPhone: originPhone || purchaseOrder.vendor.phone,
                originAddressLine1: originAddressLine1 || purchaseOrder.vendor.addressLine1,
                originAddressLine2: originAddressLine2 || purchaseOrder.vendor.addressLine2,
                originCity: originCity || purchaseOrder.vendor.city,
                originState: originState || purchaseOrder.vendor.state,
                originPincode: originPincode || purchaseOrder.vendor.pincode,
                originCountry: "India",
                // Destination (company warehouse)
                destName: company?.name || "Warehouse",
                destCompany: company?.legalName || company?.name,
                destPhone: company?.phone || "",
                destAddressLine1: company?.addressLine1 || "",
                destCity: company?.city || "",
                destState: company?.state || "",
                destPincode: company?.zipcode || "",
                destCountry: "India",
                // Details - use sanitized values
                declaredWeight: safeWeight,
                chargeableWeight: safeWeight,
                totalBoxes: safeBoxes,
                scheduledPickup: scheduledPickup ? new Date(scheduledPickup) : null,
                estimatedDelivery: estimatedDelivery ? new Date(estimatedDelivery) : null,
                remarks: notes,
                // Create shipment items from PO items or provided items
                items: {
                    create: items && items.length > 0
                        ? items.map(item => ({
                            title: item.title || item.description,
                            description: item.description,
                            quantity: item.quantity,
                            sku: item.sku || null,
                            weight: item.weight || 0,
                            unitPrice: item.unitPrice || item.rate || 0,
                            totalValue: (item.quantity || 0) * (item.unitPrice || item.rate || 0),
                            purchaseOrderItemId: item.purchaseOrderItemId || null,
                        }))
                        : purchaseOrder.items.map(item => ({
                            title: item.description,
                            description: item.description,
                            quantity: item.quantity,
                            unitPrice: item.unitPrice || 0,
                            totalValue: item.amount || 0,
                            purchaseOrderItemId: item.id,
                        })),
                },
                // Create initial event
                events: {
                    create: {
                        eventType: "StatusUpdate",
                        status: trackingNumber ? "PickupCompleted" : "Created",
                        description: `Inbound shipment created by vendor for PO ${purchaseOrder.poNumber}`,
                        eventTime: new Date(),
                        createdByType: "Vendor",
                    },
                },
            },
            include: {
                items: true,
                carrier: { select: { id: true, name: true, code: true } },
                purchaseOrder: { select: { id: true, poNumber: true } },
            },
        });

        logger.info("Vendor created inbound shipment", {
            vendorId,
            shipmentId: shipment.id,
            poNumber: purchaseOrder.poNumber,
        });

        // Trigger Internal Notification (Async)
        notifyShipmentCreated({
            companyId,
            shipment: shipment,
            vendorName: purchaseOrder.vendor.name
        }).catch(err => logger.error("Shipment creation notification failed:", err));

        return res.status(201).json({
            success: true,
            message: "Inbound shipment created successfully",
            data: shipment,
        });
    } catch (err) {
        logger.error("Failed to create inbound shipment", { error: err.message });
        return res.status(500).json({
            success: false,
            message: "Failed to create shipment",
            error: err.message,
        });
    }
};

/**
 * Update shipment status (vendor can mark as shipped, update tracking)
 */
export const updateShipmentStatus = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendorPortalAuth;
        const { id } = req.params;
        const {
            trackingNumber,
            status,
            carrierId,
            actualPickup,
            estimatedDelivery,
            notes,
        } = req.body;

        // Find shipment belonging to vendor
        const shipment = await prisma.shipment.findFirst({
            where: { id, vendorId, companyId, type: "Inbound" },
        });

        if (!shipment) {
            return res.status(404).json({
                success: false,
                message: "Shipment not found",
            });
        }

        // Vendors can only update certain statuses
        const allowedStatuses = ["Draft", "PickedUp", "InTransit"];
        if (status && !allowedStatuses.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Vendor can only set status to: ${allowedStatuses.join(", ")}`,
            });
        }

        // Build update data
        const updateData = {};
        if (trackingNumber) updateData.trackingNumber = trackingNumber;
        if (status) updateData.status = status;
        if (carrierId) updateData.carrierId = carrierId;
        if (actualPickup) updateData.actualPickup = new Date(actualPickup);
        if (estimatedDelivery) updateData.estimatedDelivery = new Date(estimatedDelivery);

        // Update shipment
        const updated = await prisma.shipment.update({
            where: { id },
            data: updateData,
            include: {
                carrier: { select: { id: true, name: true, code: true } },
                purchaseOrder: { select: { id: true, poNumber: true } },
            },
        });

        // Create event for status change
        if (status || trackingNumber) {
            // ... (keep event creation logic)
            // ...
        }

        logger.info("Vendor updated shipment", { vendorId, shipmentId: id, status });

        // Trigger Internal Notification (Async)
        notifyShipmentUpdated({
            companyId,
            shipment: updated,
            vendorName: updated.vendor?.name || "Vendor",
            status: status || updated.status
        }).catch(err => logger.error("Shipment update notification failed:", err));

        return res.json({
            success: true,
            message: "Shipment updated successfully",
            data: updated,
        });
    } catch (err) {
        logger.error("Failed to update shipment", { error: err.message });
        return res.status(500).json({
            success: false,
            message: "Failed to update shipment",
            error: err.message,
        });
    }
};

export default {
    getVendorShipments,
    getShipmentById,
    getShipmentsSummary,
    createInboundShipment,
    updateShipmentStatus,
};
