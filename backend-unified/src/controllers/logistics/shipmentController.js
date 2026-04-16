import prisma from "../../utils/prisma.js";
import { notifyShipmentStatusChange } from "../../services/logistics/shipmentNotificationService.js";

// ============================================
// UTILITY FUNCTIONS
// ============================================

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(message, err);
    return res.status(status).json({ success: false, message, error: err.message });
};

/**
 * Generate auto-incremented shipment number
 */
const generateShipmentNumber = async (companyId) => {
    const lastShipment = await prisma.shipment.findFirst({
        where: { companyId },
        orderBy: { createdAt: "desc" },
        select: { shipmentNumber: true },
    });

    let nextNumber = 1;
    if (lastShipment) {
        const match = lastShipment.shipmentNumber.match(/SHP-(\d+)/);
        if (match) {
            nextNumber = parseInt(match[1], 10) + 1;
        }
    }

    return `SHP-${String(nextNumber).padStart(5, "0")}`;
};

/**
 * Calculate volumetric weight (standard: 5000 cubic cm = 1 kg)
 */
const calculateVolumetricWeight = (length, width, height) => {
    if (!length || !width || !height) return null;
    return (length * width * height) / 5000;
};

/**
 * Determine chargeable weight (max of actual and volumetric)
 */
const getChargeableWeight = (actualWeight, volumetricWeight) => {
    const actual = actualWeight || 0;
    const volumetric = volumetricWeight || 0;
    return Math.max(actual, volumetric);
};

// ============================================
// SHIPMENT CRUD OPERATIONS
// ============================================

/**
 * Create a new shipment
 */
export const createShipment = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const {
            type = "Outbound",
            priority = "Standard",
            mode = "Surface",
            salesOrderId,
            invoiceId,
            purchaseOrderId,
            customerId,
            vendorId,
            carrierId,
            paymentMode = "Prepaid",
            items = [],
            packages = [],
            // Origin address
            originName,
            originCompany,
            originPhone,
            originEmail,
            originAddressLine1,
            originAddressLine2,
            originCity,
            originState,
            originPincode,
            originCountry = "India",
            // Destination address
            destName,
            destCompany,
            destPhone,
            destEmail,
            destAddressLine1,
            destAddressLine2,
            destCity,
            destState,
            destPincode,
            destCountry = "India",
            // Scheduling
            scheduledPickup,
            estimatedDelivery,
            promisedDelivery,
            // Weight & dimensions
            declaredWeight,
            totalBoxes = 1,
            // COD
            codAmount = 0,
            // Insurance
            isInsured = false,
            insuredValue,
            // Costs
            freightCharge = 0,
            fuelSurcharge = 0,
            handlingCharge = 0,
            packagingCharge = 0,
            insuranceCharge = 0,
            codCharge = 0,
            otherCharges = 0,
            // Notes
            notes,
            internalNotes,
            specialInstructions,
            // Flags
            isHighValue = false,
            requiresSignature = false,
        } = req.body;

        // Generate shipment number
        const shipmentNumber = await generateShipmentNumber(companyId);

        // Calculate total shipping cost
        const totalShippingCost =
            freightCharge + fuelSurcharge + handlingCharge + packagingCharge +
            insuranceCharge + codCharge + otherCharges;

        // Calculate chargeable weight if we have package dimensions
        let volumetricWeight = null;
        if (packages.length > 0) {
            volumetricWeight = packages.reduce((total, pkg) => {
                const vWeight = calculateVolumetricWeight(pkg.length, pkg.width, pkg.height);
                return total + (vWeight || 0);
            }, 0);
        }

        const chargeableWeight = getChargeableWeight(declaredWeight, volumetricWeight);

        // Create shipment with items, packages, and initial event
        const shipment = await prisma.shipment.create({
            data: {
                companyId,
                shipmentNumber,
                type,
                priority,
                mode,
                status: "Draft",
                salesOrderId: salesOrderId || null,
                invoiceId: invoiceId || null,
                purchaseOrderId: purchaseOrderId || null,
                customerId: customerId || null,
                vendorId: vendorId || null,
                carrierId: carrierId || null,
                paymentMode,
                // Origin
                originName,
                originCompany,
                originPhone,
                originEmail,
                originAddressLine1,
                originAddressLine2,
                originCity,
                originState,
                originPincode,
                originCountry,
                // Destination
                destName,
                destCompany,
                destPhone,
                destEmail,
                destAddressLine1,
                destAddressLine2,
                destCity,
                destState,
                destPincode,
                destCountry,
                // Scheduling
                scheduledPickup: scheduledPickup ? new Date(scheduledPickup) : null,
                estimatedDelivery: estimatedDelivery ? new Date(estimatedDelivery) : null,
                promisedDelivery: promisedDelivery ? new Date(promisedDelivery) : null,
                // Weight
                declaredWeight,
                volumetricWeight,
                chargeableWeight,
                totalBoxes,
                // COD
                codAmount,
                // Insurance
                isInsured,
                insuredValue,
                // Costs
                freightCharge,
                fuelSurcharge,
                handlingCharge,
                packagingCharge,
                insuranceCharge,
                codCharge,
                otherCharges,
                totalShippingCost,
                // Notes
                notes,
                internalNotes,
                specialInstructions,
                // Flags
                isHighValue,
                requiresSignature,
                createdById: req.context.userId || req.context.employeeId,
                // Create items
                items: {
                    create: items.map(item => ({
                        itemId: item.itemId || null,
                        sku: item.sku,
                        title: item.title,
                        description: item.description,
                        quantity: item.quantity,
                        unitPrice: item.unitPrice || 0,
                        totalValue: (item.quantity || 0) * (item.unitPrice || 0),
                        weight: item.weight,
                        length: item.length,
                        width: item.width,
                        height: item.height,
                        hsnCode: item.hsnCode,
                        salesOrderItemId: item.salesOrderItemId,
                        purchaseOrderItemId: item.purchaseOrderItemId,
                        invoiceItemId: item.invoiceItemId,
                        batchNumber: item.batchNumber,
                        serialNumbers: item.serialNumbers || [],
                        expiryDate: item.expiryDate ? new Date(item.expiryDate) : null,
                    })),
                },
                // Create packages
                packages: {
                    create: packages.map((pkg, idx) => ({
                        packageNumber: pkg.packageNumber || `Box ${idx + 1}`,
                        length: pkg.length,
                        width: pkg.width,
                        height: pkg.height,
                        weight: pkg.weight,
                        packageType: pkg.packageType || "Box",
                        declaredValue: pkg.declaredValue || 0,
                        status: "Created",
                    })),
                },
                // Create initial event
                events: {
                    create: {
                        eventType: "StatusUpdate",
                        status: "Created",
                        description: "Shipment created",
                        createdByType: "User",
                        createdBy: req.context.userId || req.context.employeeId,
                    },
                },
            },
            include: {
                items: true,
                packages: true,
                events: { orderBy: { eventTime: "desc" } },
                carrier: true,
                customer: { select: { id: true, name: true, email: true, phone: true } },
                vendor: { select: { id: true, name: true, email: true, phone: true } },
                salesOrder: { select: { id: true, orderNumber: true } },
                purchaseOrder: { select: { id: true, poNumber: true } },
                invoice: { select: { id: true, invoiceNumber: true } },
            },
        });

        return res.status(201).json({
            success: true,
            message: "Shipment created successfully",
            data: shipment,
        });
    } catch (err) {
        return handleError(res, err, "Failed to create shipment");
    }
};

/**
 * Get all shipments with filters
 */
export const getAllShipments = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const {
            page = 1,
            limit = 20,
            status,
            type,
            priority,
            carrierId,
            customerId,
            vendorId,
            search,
            startDate,
            endDate,
            sortBy = "createdAt",
            sortOrder = "desc",
        } = req.query;

        const skip = (parseInt(page) - 1) * parseInt(limit);

        // Build filter
        const where = { companyId };

        if (status) where.status = status;
        if (type) where.type = type;
        if (priority) where.priority = priority;
        if (carrierId) where.carrierId = carrierId;
        if (customerId) where.customerId = customerId;
        if (vendorId) where.vendorId = vendorId;

        if (search) {
            where.OR = [
                { shipmentNumber: { contains: search, mode: "insensitive" } },
                { trackingNumber: { contains: search, mode: "insensitive" } },
                { destName: { contains: search, mode: "insensitive" } },
                { destCity: { contains: search, mode: "insensitive" } },
            ];
        }

        if (startDate || endDate) {
            where.createdAt = {};
            if (startDate) where.createdAt.gte = new Date(startDate);
            if (endDate) where.createdAt.lte = new Date(endDate);
        }

        // Validate sort field
        const validSortFields = ["createdAt", "shipmentNumber", "status", "estimatedDelivery", "totalShippingCost"];
        const orderByField = validSortFields.includes(sortBy) ? sortBy : "createdAt";

        const [shipments, total] = await Promise.all([
            prisma.shipment.findMany({
                where,
                skip,
                take: parseInt(limit),
                orderBy: { [orderByField]: sortOrder === "asc" ? "asc" : "desc" },
                include: {
                    carrier: { select: { id: true, name: true, code: true } },
                    customer: { select: { id: true, name: true } },
                    vendor: { select: { id: true, name: true } },
                    salesOrder: { select: { id: true, orderNumber: true } },
                    purchaseOrder: { select: { id: true, poNumber: true } },
                    invoice: { select: { id: true, invoiceNumber: true } },
                    _count: { select: { items: true, packages: true, events: true } },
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
        return handleError(res, err, "Failed to fetch shipments");
    }
};

/**
 * Get single shipment by ID
 */
export const getShipmentById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            include: {
                items: {
                    include: {
                        item: { select: { id: true, title: true, sku: true } },
                    },
                },
                packages: { orderBy: { packageNumber: "asc" } },
                events: { orderBy: { eventTime: "desc" } },
                carrier: true,
                customer: true,
                vendor: true,
                salesOrder: {
                    include: {
                        items: true,
                    },
                },
                purchaseOrder: {
                    include: {
                        items: true,
                    },
                },
                invoice: true,
            },
        });

        if (!shipment) {
            return res.status(404).json({ success: false, message: "Shipment not found" });
        }

        return res.json({ success: true, data: shipment });
    } catch (err) {
        return handleError(res, err, "Failed to fetch shipment");
    }
};

/**
 * Update shipment
 */
export const updateShipment = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const updateData = req.body;

        // Verify shipment exists
        const existing = await prisma.shipment.findFirst({
            where: { id, companyId },
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Shipment not found" });
        }

        // Prevent updates to delivered/cancelled shipments
        if (["Delivered", "Cancelled", "RtoDelivered"].includes(existing.status)) {
            return res.status(400).json({
                success: false,
                message: "Cannot update a completed or cancelled shipment",
            });
        }

        // Remove fields that shouldn't be updated directly
        const {
            id: _id,
            companyId: _companyId,
            shipmentNumber: _shipmentNumber,
            items: _items,
            packages: _packages,
            events: _events,
            ...cleanUpdateData
        } = updateData;

        // Calculate total shipping cost if costs are updated
        if (
            updateData.freightCharge !== undefined ||
            updateData.fuelSurcharge !== undefined ||
            updateData.handlingCharge !== undefined ||
            updateData.packagingCharge !== undefined ||
            updateData.insuranceCharge !== undefined ||
            updateData.codCharge !== undefined ||
            updateData.otherCharges !== undefined
        ) {
            const freightCharge = updateData.freightCharge ?? existing.freightCharge;
            const fuelSurcharge = updateData.fuelSurcharge ?? existing.fuelSurcharge;
            const handlingCharge = updateData.handlingCharge ?? existing.handlingCharge;
            const packagingCharge = updateData.packagingCharge ?? existing.packagingCharge;
            const insuranceCharge = updateData.insuranceCharge ?? existing.insuranceCharge;
            const codCharge = updateData.codCharge ?? existing.codCharge;
            const otherCharges = updateData.otherCharges ?? existing.otherCharges;

            cleanUpdateData.totalShippingCost =
                freightCharge + fuelSurcharge + handlingCharge + packagingCharge +
                insuranceCharge + codCharge + otherCharges;
        }

        // Update dates if provided
        if (cleanUpdateData.scheduledPickup) {
            cleanUpdateData.scheduledPickup = new Date(cleanUpdateData.scheduledPickup);
        }
        if (cleanUpdateData.estimatedDelivery) {
            cleanUpdateData.estimatedDelivery = new Date(cleanUpdateData.estimatedDelivery);
        }
        if (cleanUpdateData.promisedDelivery) {
            cleanUpdateData.promisedDelivery = new Date(cleanUpdateData.promisedDelivery);
        }

        const shipment = await prisma.shipment.update({
            where: { id },
            data: cleanUpdateData,
            include: {
                items: true,
                packages: true,
                events: { orderBy: { eventTime: "desc" }, take: 5 },
                carrier: true,
                customer: { select: { id: true, name: true } },
                vendor: { select: { id: true, name: true } },
            },
        });

        return res.json({
            success: true,
            message: "Shipment updated successfully",
            data: shipment,
        });
    } catch (err) {
        return handleError(res, err, "Failed to update shipment");
    }
};

/**
 * Delete shipment (only draft status)
 */
export const deleteShipment = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
        });

        if (!shipment) {
            return res.status(404).json({ success: false, message: "Shipment not found" });
        }

        if (shipment.status !== "Draft") {
            return res.status(400).json({
                success: false,
                message: "Only draft shipments can be deleted. Cancel the shipment instead.",
            });
        }

        await prisma.shipment.delete({ where: { id } });

        return res.json({ success: true, message: "Shipment deleted successfully" });
    } catch (err) {
        return handleError(res, err, "Failed to delete shipment");
    }
};

// ============================================
// STATUS & WORKFLOW OPERATIONS
// ============================================

/**
 * Valid status transitions for shipments
 */
const VALID_TRANSITIONS = {
    Draft: ["Pending", "Cancelled"],
    Pending: ["AwaitingPickup", "PickedUp", "Cancelled"],
    AwaitingPickup: ["PickedUp", "Cancelled"],
    PickedUp: ["InTransit", "Exception"],
    InTransit: ["AtHub", "OutForDelivery", "Delivered", "Exception"],
    AtHub: ["InTransit", "OutForDelivery", "Exception"],
    OutForDelivery: ["Delivered", "PartialDelivered", "Failed", "Exception"],
    Delivered: [],
    PartialDelivered: ["OutForDelivery", "Delivered", "Failed", "RtoInitiated"],
    Failed: ["OutForDelivery", "RtoInitiated", "Exception"],
    RtoInitiated: ["RtoInTransit"],
    RtoInTransit: ["RtoDelivered", "Exception"],
    RtoDelivered: [],
    Cancelled: [],
    OnHold: ["Pending", "Cancelled"],
    Exception: ["Pending", "InTransit", "OutForDelivery", "Cancelled", "RtoInitiated"],
};

/**
 * Update shipment status with event logging
 */
export const updateShipmentStatus = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const {
            status,
            location,
            city,
            state,
            pincode,
            description,
            remarks,
            carrierStatus,
            carrierCode,
            carrierMessage,
            eventTime,
            // For delivery
            deliveredTo,
            deliveryOtp,
            // For failure/exception
            failureReason,
        } = req.body;

        if (!status) {
            return res.status(400).json({ success: false, message: "Status is required" });
        }

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
        });

        if (!shipment) {
            return res.status(404).json({ success: false, message: "Shipment not found" });
        }

        // Validate status transition
        const allowedTransitions = VALID_TRANSITIONS[shipment.status] || [];
        if (!allowedTransitions.includes(status)) {
            return res.status(400).json({
                success: false,
                message: `Invalid status transition from ${shipment.status} to ${status}`,
                allowedTransitions,
            });
        }

        // Prepare update data
        const updateData = { status };

        // Handle specific status updates
        if (status === "PickedUp") {
            updateData.actualPickup = new Date();
        } else if (status === "Delivered") {
            updateData.actualDelivery = new Date();
            if (deliveredTo) updateData.deliveredTo = deliveredTo;
        } else if (status === "Failed") {
            updateData.deliveryAttempts = { increment: 1 };
            if (failureReason) updateData.substatus = failureReason;
        } else if (status === "RtoInitiated") {
            updateData.rtoInitiatedAt = new Date();
            updateData.isReturn = true;
        } else if (status === "RtoDelivered") {
            updateData.rtoDeliveredAt = new Date();
        }

        // Verify OTP if required
        if (shipment.deliveryOtp && deliveryOtp && status === "Delivered") {
            if (shipment.deliveryOtp !== deliveryOtp) {
                return res.status(400).json({
                    success: false,
                    message: "Invalid delivery OTP",
                });
            }
            updateData.deliveryOtpVerified = true;
        }

        // Map status to event status
        const statusToEventStatus = {
            Pending: "Confirmed",
            AwaitingPickup: "PickupScheduled",
            PickedUp: "PickupCompleted",
            InTransit: "InTransit",
            AtHub: "ReachedHub",
            OutForDelivery: "OutForDelivery",
            Delivered: "Delivered",
            PartialDelivered: "PartialDelivered",
            Failed: "DeliveryFailed",
            RtoInitiated: "ReturnInitiated",
            RtoInTransit: "ReturnInTransit",
            RtoDelivered: "ReturnDelivered",
            Cancelled: "Cancelled",
            OnHold: "OnHold",
            Exception: "DeliveryFailed",
        };

        // Update shipment and create event
        const [updated] = await prisma.$transaction([
            prisma.shipment.update({
                where: { id },
                data: updateData,
            }),
            prisma.shipmentEvent.create({
                data: {
                    shipmentId: id,
                    eventType: carrierStatus ? "CarrierSync" : "StatusUpdate",
                    status: statusToEventStatus[status] || "InTransit",
                    location,
                    city,
                    state,
                    pincode,
                    description: description || `Status changed to ${status}`,
                    remarks,
                    carrierStatus,
                    carrierCode,
                    carrierMessage,
                    eventTime: eventTime ? new Date(eventTime) : new Date(),
                    createdBy: req.context.userId || req.context.employeeId,
                    createdByType: carrierStatus ? "Carrier" : "User",
                },
            }),
        ]);

        // Fetch updated shipment with events
        const result = await prisma.shipment.findUnique({
            where: { id },
            include: {
                events: { orderBy: { eventTime: "desc" }, take: 10 },
                carrier: { select: { name: true, trackingUrl: true } },
                customer: { select: { id: true, name: true, userId: true } },
                vendor: { select: { id: true, name: true } },
            },
        });

        // Send notification for status change (async, don't block response)
        notifyShipmentStatusChange(result, status, description).catch(err => {
            console.error('Failed to send shipment notification:', err);
        });

        return res.json({
            success: true,
            message: "Shipment status updated successfully",
            data: result,
        });
    } catch (err) {
        return handleError(res, err, "Failed to update shipment status");
    }
};

/**
 * Add a tracking event (manual or carrier sync)
 */
export const addShipmentEvent = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const {
            eventType = "ManualUpdate",
            status,
            location,
            city,
            state,
            pincode,
            description,
            remarks,
            carrierStatus,
            carrierCode,
            carrierMessage,
            eventTime,
            metadata,
        } = req.body;

        // Verify shipment exists
        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
        });

        if (!shipment) {
            return res.status(404).json({ success: false, message: "Shipment not found" });
        }

        const event = await prisma.shipmentEvent.create({
            data: {
                shipmentId: id,
                eventType,
                status: status || "InTransit",
                location,
                city,
                state,
                pincode,
                description,
                remarks,
                carrierStatus,
                carrierCode,
                carrierMessage,
                eventTime: eventTime ? new Date(eventTime) : new Date(),
                createdBy: req.context.userId || req.context.employeeId,
                createdByType: carrierStatus ? "Carrier" : "User",
                metadata,
            },
        });

        return res.status(201).json({
            success: true,
            message: "Event added successfully",
            data: event,
        });
    } catch (err) {
        return handleError(res, err, "Failed to add shipment event");
    }
};

/**
 * Get shipment timeline/events
 */
export const getShipmentTimeline = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            select: { id: true, shipmentNumber: true },
        });

        if (!shipment) {
            return res.status(404).json({ success: false, message: "Shipment not found" });
        }

        const events = await prisma.shipmentEvent.findMany({
            where: { shipmentId: id },
            orderBy: { eventTime: "desc" },
        });

        return res.json({
            success: true,
            data: {
                shipmentId: id,
                shipmentNumber: shipment.shipmentNumber,
                events,
            },
        });
    } catch (err) {
        return handleError(res, err, "Failed to fetch shipment timeline");
    }
};

// ============================================
// DASHBOARD & REPORTS
// ============================================

/**
 * Get shipment summary/stats for dashboard
 */
export const getShipmentSummary = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { startDate, endDate } = req.query;

        const dateFilter = {};
        if (startDate) dateFilter.gte = new Date(startDate);
        if (endDate) dateFilter.lte = new Date(endDate);

        const where = { companyId };
        if (Object.keys(dateFilter).length > 0) {
            where.createdAt = dateFilter;
        }

        // Get counts by status
        const statusCounts = await prisma.shipment.groupBy({
            by: ["status"],
            where,
            _count: { id: true },
        });

        // Get counts by type
        const typeCounts = await prisma.shipment.groupBy({
            by: ["type"],
            where,
            _count: { id: true },
        });

        // Calculate totals
        const totals = await prisma.shipment.aggregate({
            where,
            _count: { id: true },
            _sum: {
                totalShippingCost: true,
                codAmount: true,
                codCollected: true,
            },
        });

        // Get recent shipments
        const recentShipments = await prisma.shipment.findMany({
            where,
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
                id: true,
                shipmentNumber: true,
                status: true,
                type: true,
                destCity: true,
                estimatedDelivery: true,
                customer: { select: { name: true } },
                vendor: { select: { name: true } },
            },
        });

        // Get delivery performance (last 30 days)
        const thirtyDaysAgo = new Date();
        thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

        const deliveredShipments = await prisma.shipment.findMany({
            where: {
                companyId,
                status: "Delivered",
                actualDelivery: { gte: thirtyDaysAgo },
            },
            select: {
                estimatedDelivery: true,
                actualDelivery: true,
            },
        });

        // Calculate on-time delivery rate
        let onTimeCount = 0;
        deliveredShipments.forEach((shipment) => {
            if (shipment.estimatedDelivery && shipment.actualDelivery) {
                if (shipment.actualDelivery <= shipment.estimatedDelivery) {
                    onTimeCount++;
                }
            }
        });

        const onTimeDeliveryRate =
            deliveredShipments.length > 0
                ? Math.round((onTimeCount / deliveredShipments.length) * 100)
                : 0;

        // Transform status counts to object
        const byStatus = {};
        statusCounts.forEach((item) => {
            byStatus[item.status] = item._count.id;
        });

        // Transform type counts to object
        const byType = {};
        typeCounts.forEach((item) => {
            byType[item.type] = item._count.id;
        });

        return res.json({
            success: true,
            data: {
                totals: {
                    count: totals._count.id || 0,
                    shippingCost: totals._sum.totalShippingCost || 0,
                    codAmount: totals._sum.codAmount || 0,
                    codCollected: totals._sum.codCollected || 0,
                },
                byStatus,
                byType,
                inTransit: (byStatus.InTransit || 0) + (byStatus.OutForDelivery || 0),
                pending: (byStatus.Pending || 0) + (byStatus.AwaitingPickup || 0),
                delivered: byStatus.Delivered || 0,
                failed: (byStatus.Failed || 0) + (byStatus.Exception || 0),
                rto: (byStatus.RtoInitiated || 0) + (byStatus.RtoInTransit || 0) + (byStatus.RtoDelivered || 0),
                onTimeDeliveryRate,
                recentShipments,
            },
        });
    } catch (err) {
        return handleError(res, err, "Failed to fetch shipment summary");
    }
};

/**
 * Create shipment from sales order
 */
export const createFromSalesOrder = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { salesOrderId } = req.params;
        const { carrierId, scheduledPickup, estimatedDelivery, ...additionalData } = req.body;

        // Fetch sales order with items and customer
        const salesOrder = await prisma.salesOrder.findFirst({
            where: { id: salesOrderId, companyId },
            include: {
                customer: true,
                items: {
                    include: {
                        item: true,
                    },
                },
            },
        });

        if (!salesOrder) {
            return res.status(404).json({ success: false, message: "Sales order not found" });
        }

        // Check if shipment already exists
        const existingShipment = await prisma.shipment.findFirst({
            where: { salesOrderId, companyId },
        });

        if (existingShipment) {
            return res.status(400).json({
                success: false,
                message: "Shipment already exists for this sales order",
                data: existingShipment,
            });
        }

        // Generate shipment number
        const shipmentNumber = await generateShipmentNumber(companyId);

        // Get company details for origin
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: {
                name: true,
                phone: true,
                email: true,
                addressLine1: true,
                addressLine2: true,
                city: true,
                state: true,
                zipcode: true,
                country: true,
            },
        });

        // Create shipment
        const shipment = await prisma.shipment.create({
            data: {
                companyId,
                shipmentNumber,
                type: "Outbound",
                salesOrderId,
                customerId: salesOrder.customerId,
                carrierId,
                status: "Draft",
                // Origin from company
                originName: company?.name,
                originCompany: company?.name,
                originPhone: company?.phone,
                originEmail: company?.email,
                originAddressLine1: company?.addressLine1,
                originAddressLine2: company?.addressLine2,
                originCity: company?.city,
                originState: company?.state,
                originPincode: company?.zipcode,
                originCountry: company?.country || "India",
                // Destination from customer
                destName: salesOrder.customer?.name,
                destPhone: salesOrder.customer?.phone,
                destEmail: salesOrder.customer?.email,
                destAddressLine1: salesOrder.customer?.address,
                destCity: salesOrder.customer?.city,
                destState: salesOrder.customer?.state,
                destPincode: salesOrder.customer?.pincode,
                destCountry: salesOrder.customer?.country || "India",
                // Scheduling
                scheduledPickup: scheduledPickup ? new Date(scheduledPickup) : null,
                estimatedDelivery: estimatedDelivery ? new Date(estimatedDelivery) : null,
                // From sales order
                freightCharge: salesOrder.shippingCost || 0,
                totalShippingCost: salesOrder.shippingCost || 0,
                createdById: req.context.userId || req.context.employeeId,
                ...additionalData,
                // Create items from sales order
                items: {
                    create: salesOrder.items.map((item) => ({
                        itemId: item.itemId,
                        sku: item.item?.sku,
                        title: item.title,
                        description: item.description,
                        quantity: item.quantity,
                        unitPrice: item.rate,
                        totalValue: item.total,
                        salesOrderItemId: item.id,
                    })),
                },
                // Create initial event
                events: {
                    create: {
                        eventType: "StatusUpdate",
                        status: "Created",
                        description: `Shipment created from Sales Order ${salesOrder.orderNumber}`,
                        createdByType: "User",
                        createdBy: req.context.userId || req.context.employeeId,
                    },
                },
            },
            include: {
                items: true,
                events: true,
                carrier: true,
                customer: { select: { id: true, name: true } },
                salesOrder: { select: { id: true, orderNumber: true } },
            },
        });

        return res.status(201).json({
            success: true,
            message: "Shipment created from sales order",
            data: shipment,
        });
    } catch (err) {
        return handleError(res, err, "Failed to create shipment from sales order");
    }
};

/**
 * Create shipment from purchase order (inbound)
 */
export const createFromPurchaseOrder = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { purchaseOrderId } = req.params;
        const { carrierId, estimatedDelivery, ...additionalData } = req.body;

        // Fetch purchase order with items and vendor
        const purchaseOrder = await prisma.purchaseOrder.findFirst({
            where: { id: purchaseOrderId, companyId },
            include: {
                vendor: true,
                items: true,
            },
        });

        if (!purchaseOrder) {
            return res.status(404).json({ success: false, message: "Purchase order not found" });
        }

        // Generate shipment number
        const shipmentNumber = await generateShipmentNumber(companyId);

        // Get company details for destination
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: {
                name: true,
                phone: true,
                email: true,
                addressLine1: true,
                addressLine2: true,
                city: true,
                state: true,
                zipcode: true,
                country: true,
            },
        });

        // Create shipment
        const shipment = await prisma.shipment.create({
            data: {
                companyId,
                shipmentNumber,
                type: "Inbound",
                purchaseOrderId,
                vendorId: purchaseOrder.vendorId,
                carrierId,
                status: "Draft",
                // Origin from vendor
                originName: purchaseOrder.vendor?.name,
                originCompany: purchaseOrder.vendor?.businessName,
                originPhone: purchaseOrder.vendor?.phone,
                originEmail: purchaseOrder.vendor?.email,
                originAddressLine1: purchaseOrder.vendor?.address,
                originCity: purchaseOrder.vendor?.city,
                originState: purchaseOrder.vendor?.state,
                originPincode: purchaseOrder.vendor?.zipcode,
                originCountry: purchaseOrder.vendor?.country || "India",
                // Destination to company
                destName: company?.name,
                destCompany: company?.name,
                destPhone: company?.phone,
                destEmail: company?.email,
                destAddressLine1: company?.addressLine1,
                destAddressLine2: company?.addressLine2,
                destCity: company?.city,
                destState: company?.state,
                destPincode: company?.zipcode,
                destCountry: company?.country || "India",
                // Scheduling
                estimatedDelivery: estimatedDelivery
                    ? new Date(estimatedDelivery)
                    : purchaseOrder.expectedDate
                        ? new Date(purchaseOrder.expectedDate)
                        : null,
                createdById: req.context.userId || req.context.employeeId,
                ...additionalData,
                // Create items from purchase order
                items: {
                    create: purchaseOrder.items.map((item) => ({
                        itemId: item.itemId,
                        title: item.description,
                        quantity: item.quantity,
                        unitPrice: item.rate,
                        totalValue: item.amount,
                        purchaseOrderItemId: item.id,
                    })),
                },
                // Create initial event
                events: {
                    create: {
                        eventType: "StatusUpdate",
                        status: "Created",
                        description: `Shipment created from Purchase Order ${purchaseOrder.poNumber}`,
                        createdByType: "User",
                        createdBy: req.context.userId || req.context.employeeId,
                    },
                },
            },
            include: {
                items: true,
                events: true,
                carrier: true,
                vendor: { select: { id: true, name: true } },
                purchaseOrder: { select: { id: true, poNumber: true } },
            },
        });

        return res.status(201).json({
            success: true,
            message: "Shipment created from purchase order",
            data: shipment,
        });
    } catch (err) {
        return handleError(res, err, "Failed to create shipment from purchase order");
    }
};

/**
 * Bulk update shipment statuses (for manifest processing)
 */
export const bulkUpdateStatus = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { shipmentIds, status, description } = req.body;

        if (!shipmentIds || !Array.isArray(shipmentIds) || shipmentIds.length === 0) {
            return res.status(400).json({ success: false, message: "Shipment IDs are required" });
        }

        if (!status) {
            return res.status(400).json({ success: false, message: "Status is required" });
        }

        // Verify all shipments belong to company
        const shipments = await prisma.shipment.findMany({
            where: {
                id: { in: shipmentIds },
                companyId,
            },
        });

        if (shipments.length !== shipmentIds.length) {
            return res.status(400).json({
                success: false,
                message: "Some shipments not found or don't belong to this company",
            });
        }

        // Update all shipments
        const updatePromises = shipments.map((shipment) => {
            const updateData = { status };

            if (status === "PickedUp") {
                updateData.actualPickup = new Date();
            } else if (status === "Delivered") {
                updateData.actualDelivery = new Date();
            }

            return prisma.shipment.update({
                where: { id: shipment.id },
                data: updateData,
            });
        });

        // Create events for all shipments
        const eventPromises = shipmentIds.map((shipmentId) =>
            prisma.shipmentEvent.create({
                data: {
                    shipmentId,
                    eventType: "StatusUpdate",
                    status: status,
                    description: description || `Bulk status update to ${status}`,
                    createdByType: "User",
                    createdBy: req.context.userId || req.context.employeeId,
                },
            })
        );

        await prisma.$transaction([...updatePromises, ...eventPromises]);

        return res.json({
            success: true,
            message: `${shipmentIds.length} shipments updated to ${status}`,
            data: { updatedCount: shipmentIds.length },
        });
    } catch (err) {
        return handleError(res, err, "Failed to bulk update shipments");
    }
};

/**
 * Generate shipping label data
 */
export const generateLabel = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            include: {
                items: true,
                packages: true,
                carrier: true,
                customer: true,
                vendor: true,
                salesOrder: true,
                purchaseOrder: true,
            },
        });

        if (!shipment) {
            return res.status(404).json({ success: false, message: "Shipment not found" });
        }

        // Get company for sender details
        const company = await prisma.company.findUnique({
            where: { id: companyId },
        });

        // Prepare label data
        const labelData = {
            shipmentNumber: shipment.shipmentNumber,
            trackingNumber: shipment.trackingNumber,
            carrier: shipment.carrier?.name,
            carrierCode: shipment.carrier?.code,
            // Sender
            sender: {
                name: shipment.originName || company?.name,
                company: shipment.originCompany,
                address: [shipment.originAddressLine1, shipment.originAddressLine2]
                    .filter(Boolean)
                    .join(", "),
                city: shipment.originCity,
                state: shipment.originState,
                pincode: shipment.originPincode,
                country: shipment.originCountry,
                phone: shipment.originPhone,
            },
            // Recipient
            recipient: {
                name: shipment.destName,
                company: shipment.destCompany,
                address: [shipment.destAddressLine1, shipment.destAddressLine2]
                    .filter(Boolean)
                    .join(", "),
                city: shipment.destCity,
                state: shipment.destState,
                pincode: shipment.destPincode,
                country: shipment.destCountry,
                phone: shipment.destPhone,
            },
            // Package info
            weight: shipment.chargeableWeight || shipment.declaredWeight,
            packages: shipment.totalBoxes,
            // COD
            isCOD: shipment.paymentMode === "COD",
            codAmount: shipment.codAmount,
            // Reference
            referenceNumber: shipment.salesOrder?.orderNumber || shipment.purchaseOrder?.poNumber,
        };

        // Add barcode-ready data
        labelData.barcode = shipment.trackingNumber || shipment.shipmentNumber;

        // Update shipment to mark label as generated
        await prisma.$transaction([
            prisma.shipment.update({
                where: { id },
                data: { status: shipment.status === "Draft" ? "Pending" : shipment.status },
            }),
            prisma.shipmentEvent.create({
                data: {
                    shipmentId: id,
                    eventType: "DocumentGenerated",
                    status: "LabelGenerated",
                    description: "Shipping label generated",
                    createdByType: "User",
                    createdBy: req.context.userId || req.context.employeeId,
                },
            }),
        ]);

        return res.json({
            success: true,
            message: "Label data generated",
            data: labelData,
        });
    } catch (err) {
        return handleError(res, err, "Failed to generate label");
    }
};


/**
 * Push shipment to carrier API and get AWB
 */
export const pushToCarrier = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        // Dynamic import to avoid circular dependencies
        const { getCarrierAdapter } = await import("../../services/carriers/CarrierAdapterFactory.js");

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            include: {
                carrier: true,
                items: true,
                customer: true,
                vendor: true,
            },
        });

        if (!shipment) {
            return res.status(404).json({ success: false, message: "Shipment not found" });
        }

        if (!shipment.carrier) {
            return res.status(400).json({
                success: false,
                message: "No carrier assigned to this shipment"
            });
        }

        if (shipment.trackingNumber) {
            return res.status(400).json({
                success: false,
                message: "Shipment already has a tracking number",
                trackingNumber: shipment.trackingNumber,
            });
        }

        // Get carrier adapter
        const adapter = getCarrierAdapter(shipment.carrier);

        // Push to carrier
        const result = await adapter.createShipment(shipment);

        // Update shipment with carrier response
        const updateData = {
            status: "Pending",
            carrierResponse: result.rawResponse,
        };

        if (result.awb) {
            updateData.trackingNumber = result.awb;
        }

        if (result.labelUrl) {
            updateData.labelUrl = result.labelUrl;
        }

        const updatedShipment = await prisma.shipment.update({
            where: { id },
            data: updateData,
        });

        // Create event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId: id,
                eventType: "CarrierSync",
                status: "Confirmed",
                description: `Shipment pushed to ${shipment.carrier.name}${result.awb ? ` - AWB: ${result.awb}` : ""}`,
                carrierStatus: "CREATED",
                createdByType: "System",
            },
        });

        return res.json({
            success: true,
            message: "Shipment pushed to carrier successfully",
            data: {
                trackingNumber: result.awb,
                orderId: result.orderId,
                shipmentId: result.shipmentId,
                courierName: result.courierName,
                labelUrl: result.labelUrl,
            },
        });
    } catch (err) {
        return handleError(res, err, "Failed to push shipment to carrier");
    }
};

/**
 * Sync tracking status from carrier
 */
export const syncTrackingFromCarrier = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const { getCarrierAdapter, mapCarrierStatus } = await import("../../services/carriers/CarrierAdapterFactory.js");

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            include: {
                carrier: true,
            },
        });

        if (!shipment) {
            return res.status(404).json({ success: false, message: "Shipment not found" });
        }

        if (!shipment.carrier) {
            return res.status(400).json({
                success: false,
                message: "No carrier assigned to this shipment"
            });
        }

        if (!shipment.trackingNumber) {
            return res.status(400).json({
                success: false,
                message: "Shipment has no tracking number to sync",
            });
        }

        // Get carrier adapter
        const adapter = getCarrierAdapter(shipment.carrier);

        // Get tracking info
        const tracking = await adapter.trackShipment(shipment.trackingNumber);

        // Map carrier status to internal status
        const mappedStatus = tracking.mappedStatus || mapCarrierStatus(tracking.currentStatus, shipment.carrier.code);

        // Update shipment status if changed
        const updateData = {
            carrierResponse: tracking.rawResponse,
        };

        if (mappedStatus && mappedStatus !== shipment.status) {
            updateData.status = mappedStatus;

            // Handle specific status updates
            if (mappedStatus === "Delivered") {
                updateData.actualDelivery = new Date();
            }

            if (tracking.estimatedDelivery) {
                updateData.estimatedDelivery = new Date(tracking.estimatedDelivery);
            }
        }

        await prisma.shipment.update({
            where: { id },
            data: updateData,
        });

        // Add new tracking events
        if (tracking.events && tracking.events.length > 0) {
            // Get existing events to avoid duplicates
            const existingEvents = await prisma.shipmentEvent.findMany({
                where: { shipmentId: id },
                select: { carrierStatus: true, eventTime: true },
            });

            const existingSet = new Set(
                existingEvents.map(e => `${e.carrierStatus}_${e.eventTime?.toISOString()}`)
            );

            const newEvents = tracking.events.filter(event => {
                const key = `${event.status}_${event.date}`;
                return !existingSet.has(key);
            });

            if (newEvents.length > 0) {
                await prisma.shipmentEvent.createMany({
                    data: newEvents.map(event => ({
                        shipmentId: id,
                        eventType: "CarrierSync",
                        status: mapCarrierStatus(event.status, shipment.carrier.code),
                        location: event.location,
                        city: event.city,
                        description: event.status,
                        carrierStatus: event.status,
                        carrierMessage: event.instructions || event.remarks,
                        eventTime: event.date ? new Date(event.date) : new Date(),
                        createdByType: "Carrier",
                    })),
                });
            }
        }

        return res.json({
            success: true,
            message: "Tracking synced from carrier",
            data: {
                currentStatus: tracking.currentStatus,
                mappedStatus,
                estimatedDelivery: tracking.estimatedDelivery,
                eventsCount: tracking.events?.length || 0,
                lastUpdate: new Date(),
            },
        });
    } catch (err) {
        return handleError(res, err, "Failed to sync tracking from carrier");
    }
};

export default {
    createShipment,
    getAllShipments,
    getShipmentById,
    updateShipment,
    deleteShipment,
    updateShipmentStatus,
    addShipmentEvent,
    getShipmentTimeline,
    getShipmentSummary,
    createFromSalesOrder,
    createFromPurchaseOrder,
    bulkUpdateStatus,
    generateLabel,
    pushToCarrier,
    syncTrackingFromCarrier,
};
