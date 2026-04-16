// src/controllers/logistics/webhookController.js
// Controller for handling carrier webhook callbacks

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { broadcastStatusUpdate, broadcastLocationUpdate } from "../../services/logistics/logisticsSocketService.js";
import crypto from "crypto";

const logger = createLogger("webhookController");

/**
 * Generic webhook handler for carrier updates
 * POST /api/v1/webhooks/logistics/:carrierId
 */
export async function handleCarrierWebhook(req, res) {
    const { carrierId } = req.params;
    const payload = req.body;

    try {
        // Find the carrier
        const carrier = await prisma.carrier.findUnique({
            where: { id: carrierId },
            select: {
                id: true,
                code: true,
                name: true,
                webhookSecret: true,
                companyId: true,
            },
        });

        if (!carrier) {
            logger.warn(`Webhook received for unknown carrier: ${carrierId}`);
            return res.status(404).json({ success: false, message: "Carrier not found" });
        }

        // Verify webhook signature if secret is configured
        if (carrier.webhookSecret) {
            const signature = req.headers["x-webhook-signature"] || req.headers["x-signature"];
            if (!verifyWebhookSignature(payload, signature, carrier.webhookSecret)) {
                logger.warn(`Invalid webhook signature for carrier: ${carrier.code}`);
                return res.status(401).json({ success: false, message: "Invalid signature" });
            }
        }

        // Log the webhook
        await logWebhook(carrier.id, carrier.companyId, payload, "received");

        // Parse and process based on carrier type
        const result = await processWebhookPayload(carrier, payload);

        logger.info(`Webhook processed for carrier ${carrier.code}: ${result.shipmentsUpdated} shipments updated`);

        return res.json({
            success: true,
            message: "Webhook processed",
            shipmentsUpdated: result.shipmentsUpdated,
        });
    } catch (error) {
        logger.error("Error processing webhook:", error);
        return res.status(500).json({
            success: false,
            message: "Webhook processing failed",
            error: error.message,
        });
    }
}

/**
 * Verify webhook signature using HMAC-SHA256
 */
function verifyWebhookSignature(payload, signature, secret) {
    if (!signature) return false;

    const payloadString = typeof payload === "string" ? payload : JSON.stringify(payload);
    const expectedSignature = crypto
        .createHmac("sha256", secret)
        .update(payloadString)
        .digest("hex");

    return crypto.timingSafeEqual(
        Buffer.from(signature),
        Buffer.from(expectedSignature)
    );
}

/**
 * Log webhook for debugging and audit
 */
async function logWebhook(carrierId, companyId, payload, status) {
    // Store in a simple format - could be expanded to a dedicated table
    logger.info(`Webhook Log: carrier=${carrierId}, company=${companyId}, status=${status}`);
    // Could store in database: await prisma.webhookLog.create({...})
}

/**
 * Process webhook payload and update shipments
 */
async function processWebhookPayload(carrier, payload) {
    const updates = normalizeWebhookPayload(carrier.code, payload);
    let shipmentsUpdated = 0;

    for (const update of updates) {
        try {
            // Find shipment by tracking number
            const shipment = await prisma.shipment.findFirst({
                where: {
                    companyId: carrier.companyId,
                    carrierId: carrier.id,
                    trackingNumber: update.trackingNumber,
                },
                select: {
                    id: true,
                    shipmentNumber: true,
                    status: true,
                    companyId: true,
                },
            });

            if (!shipment) {
                logger.warn(`Shipment not found for tracking: ${update.trackingNumber}`);
                continue;
            }

            // Map carrier status to our status
            const mappedStatus = mapCarrierStatus(carrier.code, update.status);

            // Update shipment
            const updateData = {
                status: mappedStatus,
                substatus: update.substatus,
            };

            // Add location data if available
            if (update.latitude && update.longitude) {
                updateData.currentLat = update.latitude;
                updateData.currentLng = update.longitude;
                updateData.lastLocationAt = new Date();
            }

            // Add delivery data if delivered
            if (mappedStatus === "Delivered") {
                updateData.actualDelivery = update.timestamp || new Date();
                updateData.deliveredTo = update.deliveredTo;
                updateData.isLiveTracking = false;
            }

            await prisma.shipment.update({
                where: { id: shipment.id },
                data: updateData,
            });

            // Create event
            await prisma.shipmentEvent.create({
                data: {
                    shipmentId: shipment.id,
                    eventType: "CarrierSync",
                    status: mappedStatus,
                    description: update.description,
                    location: update.location,
                    city: update.city,
                    carrierStatus: update.originalStatus,
                    carrierCode: update.statusCode,
                    carrierMessage: update.message,
                    eventTime: update.timestamp || new Date(),
                    createdByType: "Carrier",
                    metadata: update.metadata,
                },
            });

            // Broadcast via Socket.IO
            broadcastStatusUpdate(shipment.id, {
                status: mappedStatus,
                previousStatus: shipment.status,
                shipmentNumber: shipment.shipmentNumber,
            });

            if (update.latitude && update.longitude) {
                broadcastLocationUpdate(shipment.id, {
                    latitude: update.latitude,
                    longitude: update.longitude,
                    shipmentNumber: shipment.shipmentNumber,
                    status: mappedStatus,
                });
            }

            shipmentsUpdated++;
        } catch (error) {
            logger.error(`Error processing update for ${update.trackingNumber}:`, error);
        }
    }

    return { shipmentsUpdated };
}

/**
 * Normalize different carrier webhook formats to a common structure
 */
function normalizeWebhookPayload(carrierCode, payload) {
    const updates = [];

    // Handle different carrier formats
    switch (carrierCode?.toLowerCase()) {
        case "delhivery":
            // Delhivery format
            if (payload.Shipment) {
                const s = payload.Shipment;
                updates.push({
                    trackingNumber: s.AWB,
                    status: s.Status?.Status,
                    statusCode: s.Status?.StatusCode,
                    description: s.Status?.Instructions,
                    location: s.Status?.StatusLocation,
                    city: s.Status?.StatusCity,
                    timestamp: s.Status?.StatusDateTime ? new Date(s.Status.StatusDateTime) : null,
                    originalStatus: s.Status?.Status,
                    metadata: s,
                });
            }
            break;

        case "bluedart":
            // BlueDart format
            if (payload.ShipmentData) {
                for (const scan of payload.ShipmentData.Scans || []) {
                    updates.push({
                        trackingNumber: payload.ShipmentData.WaybillNo,
                        status: scan.ScanType,
                        description: scan.Scan,
                        location: scan.ScannedLocation,
                        timestamp: scan.ScanDateTime ? new Date(scan.ScanDateTime) : null,
                        originalStatus: scan.ScanType,
                    });
                }
            }
            break;

        case "shiprocket":
            // Shiprocket format
            if (payload.awb) {
                updates.push({
                    trackingNumber: payload.awb,
                    status: payload.current_status,
                    description: payload.current_status_description,
                    location: payload.scans?.[0]?.location,
                    city: payload.scans?.[0]?.city,
                    latitude: payload.scans?.[0]?.latitude,
                    longitude: payload.scans?.[0]?.longitude,
                    timestamp: payload.etd ? new Date(payload.etd) : null,
                    originalStatus: payload.sr_status,
                    deliveredTo: payload.pod_name,
                });
            }
            break;

        default:
            // Generic format - try to extract common fields
            if (payload.tracking_number || payload.awb || payload.waybill) {
                updates.push({
                    trackingNumber: payload.tracking_number || payload.awb || payload.waybill,
                    status: payload.status || payload.current_status,
                    description: payload.description || payload.message,
                    location: payload.location,
                    city: payload.city,
                    latitude: payload.lat || payload.latitude,
                    longitude: payload.lng || payload.longitude,
                    timestamp: payload.timestamp ? new Date(payload.timestamp) : null,
                    originalStatus: payload.carrier_status,
                });
            }
    }

    return updates;
}

/**
 * Map carrier-specific status to our ShipmentStatus enum
 */
function mapCarrierStatus(carrierCode, carrierStatus) {
    const statusLower = (carrierStatus || "").toLowerCase();

    // Common status mappings
    if (statusLower.includes("delivered") || statusLower.includes("pod")) {
        return "Delivered";
    }
    if (statusLower.includes("out for delivery") || statusLower.includes("ofd")) {
        return "OutForDelivery";
    }
    if (statusLower.includes("in transit") || statusLower.includes("intransit")) {
        return "InTransit";
    }
    if (statusLower.includes("picked") || statusLower.includes("pickup")) {
        return "PickedUp";
    }
    if (statusLower.includes("rto") || statusLower.includes("return")) {
        return "RtoInitiated";
    }
    if (statusLower.includes("failed") || statusLower.includes("undelivered")) {
        return "Failed";
    }
    if (statusLower.includes("hub") || statusLower.includes("reached")) {
        return "AtHub";
    }
    if (statusLower.includes("pending") || statusLower.includes("manifested")) {
        return "Pending";
    }

    // Default to InTransit for unknown statuses
    return "InTransit";
}

export default {
    handleCarrierWebhook,
};
