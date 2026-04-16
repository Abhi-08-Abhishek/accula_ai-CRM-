// src/routes/logistics/carrierWebhooks.js
// Public webhook routes for carrier status updates
// These routes are NOT authenticated - they use carrier-specific webhook secrets

import express from "express";
import crypto from "crypto";
import prisma from "../../utils/prisma.js";
import { mapCarrierStatus } from "../../services/carriers/CarrierAdapterFactory.js";
import { notifyShipmentStatusChange } from "../../services/logistics/shipmentNotificationService.js";
import { createLogger } from "../../common/middleware/logger.js";

const router = express.Router();
const logger = createLogger("carrierWebhooks");

// ============================================
// HELPER FUNCTIONS
// ============================================

/**
 * Verify webhook signature
 */
function verifyWebhookSignature(payload, signature, secret, algorithm = "sha256") {
    if (!secret || !signature) return false;

    const expectedSignature = crypto
        .createHmac(algorithm, secret)
        .update(JSON.stringify(payload))
        .digest("hex");

    return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
    );
}

/**
 * Find shipment by tracking number or order reference
 */
async function findShipment(trackingNumber, orderReference) {
    if (trackingNumber) {
        const shipment = await prisma.shipment.findFirst({
            where: { trackingNumber },
            include: { carrier: true, customer: true },
        });
        if (shipment) return shipment;
    }

    if (orderReference) {
        const shipment = await prisma.shipment.findFirst({
            where: { shipmentNumber: orderReference },
            include: { carrier: true, customer: true },
        });
        if (shipment) return shipment;
    }

    return null;
}

/**
 * Process status update for shipment
 */
async function processStatusUpdate(shipment, carrierStatus, eventData) {
    const mappedStatus = mapCarrierStatus(carrierStatus, shipment.carrier?.code);

    // Prepare update data
    const updateData = {
        carrierResponse: eventData,
    };

    // Only update status if it has changed
    if (mappedStatus && mappedStatus !== shipment.status) {
        updateData.status = mappedStatus;

        // Handle specific statuses
        if (mappedStatus === "Delivered") {
            updateData.actualDelivery = new Date();
        } else if (mappedStatus === "PickedUp") {
            updateData.actualPickup = new Date();
        } else if (mappedStatus === "RtoInitiated") {
            updateData.isReturn = true;
            updateData.rtoInitiatedAt = new Date();
        } else if (mappedStatus === "RtoDelivered") {
            updateData.rtoDeliveredAt = new Date();
        }
    }

    // Update shipment
    await prisma.shipment.update({
        where: { id: shipment.id },
        data: updateData,
    });

    // Create event
    await prisma.shipmentEvent.create({
        data: {
            shipmentId: shipment.id,
            eventType: "CarrierSync",
            status: mappedStatus || "InTransit",
            location: eventData.location || eventData.city,
            city: eventData.city,
            state: eventData.state,
            description: eventData.description || carrierStatus,
            carrierStatus,
            carrierCode: eventData.statusCode,
            carrierMessage: eventData.remarks || eventData.reason,
            eventTime: eventData.timestamp ? new Date(eventData.timestamp) : new Date(),
            createdByType: "Carrier",
        },
    });

    // Send notification if status changed
    if (mappedStatus && mappedStatus !== shipment.status) {
        await notifyShipmentStatusChange(shipment, mappedStatus, eventData.description);
    }

    return mappedStatus;
}

// ============================================
// SHIPROCKET WEBHOOKS
// ============================================

/**
 * Shiprocket webhook handler
 * POST /api/webhooks/carriers/shiprocket
 */
router.post("/shiprocket", async (req, res) => {
    try {
        const payload = req.body;
        logger.info("Shiprocket webhook received:", JSON.stringify(payload).substring(0, 200));

        // Extract data from Shiprocket webhook
        const {
            awb,
            order_id,
            current_status,
            current_status_id,
            scans,
            etd,
            shipment_status,
            courier_name,
        } = payload;

        // Find shipment
        const shipment = await findShipment(awb, order_id);

        if (!shipment) {
            logger.warn(`Shiprocket webhook: Shipment not found for AWB ${awb} / Order ${order_id}`);
            return res.status(200).json({
                success: true,
                message: "Webhook received (shipment not found in our system)"
            });
        }

        // Verify webhook secret if configured
        const signature = req.headers["x-shiprocket-signature"];
        if (shipment.carrier?.webhookSecret && signature) {
            const isValid = verifyWebhookSignature(payload, signature, shipment.carrier.webhookSecret);
            if (!isValid) {
                logger.warn("Shiprocket webhook: Invalid signature");
                return res.status(401).json({ success: false, message: "Invalid signature" });
            }
        }

        // Process the status update
        const carrierStatus = current_status || shipment_status;
        const eventData = {
            statusCode: current_status_id,
            description: carrierStatus,
            courier: courier_name,
            etd,
            scans,
            timestamp: new Date().toISOString(),
        };

        const newStatus = await processStatusUpdate(shipment, carrierStatus, eventData);

        logger.info(`Shiprocket webhook processed: AWB ${awb} → ${newStatus}`);

        return res.json({
            success: true,
            message: "Webhook processed successfully",
            status: newStatus,
        });
    } catch (error) {
        logger.error("Shiprocket webhook error:", error);
        // Return 200 to acknowledge receipt even on error
        return res.status(200).json({ success: false, message: error.message });
    }
});

// ============================================
// DELHIVERY WEBHOOKS
// ============================================

/**
 * Delhivery webhook handler
 * POST /api/webhooks/carriers/delhivery
 */
router.post("/delhivery", async (req, res) => {
    try {
        const payload = req.body;
        logger.info("Delhivery webhook received:", JSON.stringify(payload).substring(0, 200));

        // Delhivery can send multiple shipments in one webhook
        const shipments = payload.ShipmentData || [payload];

        for (const shipmentData of shipments) {
            const waybill = shipmentData.Shipment?.AWB || shipmentData.waybill || shipmentData.awb;
            const orderRef = shipmentData.Shipment?.ReferenceNo || shipmentData.reference;

            const shipment = await findShipment(waybill, orderRef);

            if (!shipment) {
                logger.warn(`Delhivery webhook: Shipment not found for waybill ${waybill}`);
                continue;
            }

            const status = shipmentData.Shipment?.Status?.Status ||
                shipmentData.status ||
                shipmentData.current_status;

            const scans = shipmentData.Shipment?.Scans || [];
            const latestScan = scans[0]?.ScanDetail || {};

            const eventData = {
                statusCode: shipmentData.Shipment?.Status?.StatusCode,
                description: status,
                location: latestScan.ScannedLocation,
                city: latestScan.ScanNSLCity,
                remarks: latestScan.Instructions,
                timestamp: latestScan.ScanDateTime || new Date().toISOString(),
            };

            await processStatusUpdate(shipment, status, eventData);
            logger.info(`Delhivery webhook processed: Waybill ${waybill} → ${status}`);
        }

        return res.json({
            success: true,
            message: "Webhook processed successfully",
        });
    } catch (error) {
        logger.error("Delhivery webhook error:", error);
        return res.status(200).json({ success: false, message: error.message });
    }
});

// ============================================
// GENERIC WEBHOOK HANDLER
// ============================================

/**
 * Generic carrier webhook handler
 * POST /api/webhooks/carriers/:carrierCode
 */
router.post("/:carrierCode", async (req, res) => {
    try {
        const { carrierCode } = req.params;
        const payload = req.body;

        logger.info(`Generic webhook received for ${carrierCode}:`, JSON.stringify(payload).substring(0, 200));

        // Try to find shipment from common fields
        const trackingNumber = payload.awb || payload.waybill || payload.tracking_number || payload.trackingNumber;
        const orderRef = payload.order_id || payload.orderId || payload.reference || payload.order_number;

        const shipment = await findShipment(trackingNumber, orderRef);

        if (!shipment) {
            logger.warn(`Generic webhook: Shipment not found for ${carrierCode}`);
            return res.status(200).json({
                success: true,
                message: "Webhook acknowledged (shipment not found)"
            });
        }

        // Get status from common fields
        const carrierStatus = payload.status ||
            payload.current_status ||
            payload.shipment_status ||
            payload.event ||
            "Unknown";

        const eventData = {
            description: carrierStatus,
            location: payload.location || payload.city,
            city: payload.city,
            state: payload.state,
            remarks: payload.remarks || payload.reason || payload.message,
            timestamp: payload.timestamp || payload.event_time || new Date().toISOString(),
            rawPayload: payload,
        };

        await processStatusUpdate(shipment, carrierStatus, eventData);

        logger.info(`Generic webhook processed for ${carrierCode}: ${trackingNumber} → ${carrierStatus}`);

        return res.json({
            success: true,
            message: "Webhook processed successfully",
        });
    } catch (error) {
        logger.error(`Generic webhook error for ${req.params.carrierCode}:`, error);
        return res.status(200).json({ success: false, message: error.message });
    }
});

// ============================================
// WEBHOOK TESTING
// ============================================

/**
 * Test webhook endpoint
 * POST /api/webhooks/carriers/test
 */
router.post("/test", async (req, res) => {
    logger.info("Test webhook received:", req.body);
    return res.json({
        success: true,
        message: "Test webhook received",
        receivedAt: new Date().toISOString(),
        payload: req.body,
    });
});

export default router;
