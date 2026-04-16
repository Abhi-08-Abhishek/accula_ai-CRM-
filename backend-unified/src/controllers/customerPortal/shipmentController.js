import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("customerPortalShipments");

/**
 * Get all shipments for the logged-in customer
 */
export const getCustomerShipments = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const {
            page = 1,
            limit = 10,
            status,
            search,
            sortBy = "createdAt",
            sortOrder = "desc",
        } = req.query;

        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Build filter
        const where = { customerId, companyId };

        if (status && status !== "all") {
            where.status = status;
        }

        if (search) {
            where.OR = [
                { shipmentNumber: { contains: search, mode: "insensitive" } },
                { trackingNumber: { contains: search, mode: "insensitive" } },
                { destCity: { contains: search, mode: "insensitive" } },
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
                    salesOrder: {
                        select: { id: true, orderNumber: true },
                    },
                    invoice: {
                        select: { id: true, invoiceNumber: true },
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
        logger.error("Failed to fetch customer shipments", { error: err.message });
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
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const shipment = await prisma.shipment.findFirst({
            where: { id, customerId, companyId },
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
                        contactPhone: true,
                    },
                },
                salesOrder: {
                    select: { id: true, orderNumber: true },
                },
                invoice: {
                    select: { id: true, invoiceNumber: true },
                },
            },
        });

        if (!shipment) {
            return res.status(404).json({
                success: false,
                message: "Shipment not found",
            });
        }

        // Format response for customer view (hide internal notes)
        const customerShipment = {
            id: shipment.id,
            shipmentNumber: shipment.shipmentNumber,
            trackingNumber: shipment.trackingNumber,
            type: shipment.type,
            priority: shipment.priority,
            mode: shipment.mode,
            status: shipment.status,
            paymentMode: shipment.paymentMode,
            // Origin (sender) - simplified for customer
            originCity: shipment.originCity,
            originState: shipment.originState,
            originLat: shipment.originLat,
            originLng: shipment.originLng,
            // Destination (customer address)
            destName: shipment.destName,
            destCompany: shipment.destCompany,
            destPhone: shipment.destPhone,
            destAddressLine1: shipment.destAddressLine1,
            destAddressLine2: shipment.destAddressLine2,
            destCity: shipment.destCity,
            destState: shipment.destState,
            destPincode: shipment.destPincode,
            destCountry: shipment.destCountry,
            destLat: shipment.destLat,
            destLng: shipment.destLng,
            // Live GPS Tracking
            currentLat: shipment.currentLat,
            currentLng: shipment.currentLng,
            currentHeading: shipment.currentHeading,
            currentSpeed: shipment.currentSpeed,
            lastLocationAt: shipment.lastLocationAt,
            distanceRemaining: shipment.distanceRemaining,
            isLiveTracking: shipment.isLiveTracking,
            // Dates
            scheduledPickup: shipment.scheduledPickup,
            actualPickup: shipment.actualPickup,
            estimatedDelivery: shipment.estimatedDelivery,
            promisedDelivery: shipment.promisedDelivery,
            actualDelivery: shipment.actualDelivery,
            // Weight & packages
            declaredWeight: shipment.declaredWeight,
            chargeableWeight: shipment.chargeableWeight,
            totalBoxes: shipment.totalBoxes,
            // COD
            codAmount: shipment.codAmount,
            // Relations
            carrier: shipment.carrier,
            salesOrder: shipment.salesOrder,
            invoice: shipment.invoice,
            items: shipment.items,
            packages: shipment.packages,
            events: shipment.events,
            // Timestamps
            createdAt: shipment.createdAt,
            updatedAt: shipment.updatedAt,
        };

        return res.json({
            success: true,
            data: customerShipment,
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
 * Get shipment summary/stats for customer dashboard
 */
export const getShipmentsSummary = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        const where = { customerId, companyId };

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
        const issues = (byStatus.Failed || 0) + (byStatus.Exception || 0) + (byStatus.RtoInitiated || 0) + (byStatus.RtoInTransit || 0);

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

export default {
    getCustomerShipments,
    getShipmentById,
    getShipmentsSummary,
};
