import prisma from "../../utils/prisma.js";
import { successResponse, errorResponse } from "../../utils/response.js";

/**
 * Driver App POD Controller
 * Handles proof of delivery capture from mobile app
 */

// Request OTP for delivery
export const requestOtp = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { shipmentId } = req.params;

        const shipment = await prisma.shipment.findFirst({
            where: { id: shipmentId, driverId },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        if (!["OutForDelivery", "InTransit"].includes(shipment.status)) {
            return errorResponse(res, "Shipment is not out for delivery", 400);
        }

        // Generate 6-digit OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();

        await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                deliveryOtp: otp,
                deliveryOtpVerified: false,
            },
        });

        // Log event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId,
                eventType: "system",
                status: "OtpGenerated",
                description: "Delivery OTP generated",
                createdByType: "Driver",
            },
        });

        // In production, send via SMS
        return successResponse(
            res,
            {
                message: "OTP sent to customer",
                // Show full OTP in dev
                ...(process.env.NODE_ENV === "development" && { otp }),
            },
            "OTP generated"
        );
    } catch (error) {
        console.error("Request OTP error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Verify OTP
export const verifyOtp = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { shipmentId } = req.params;
        const { otp } = req.body;

        if (!otp) {
            return errorResponse(res, "OTP is required", 400);
        }

        const shipment = await prisma.shipment.findFirst({
            where: { id: shipmentId, driverId },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        if (shipment.deliveryOtp !== otp) {
            await prisma.shipment.update({
                where: { id: shipmentId },
                data: { deliveryAttempts: { increment: 1 } },
            });
            return errorResponse(res, "Invalid OTP", 400);
        }

        await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                deliveryOtpVerified: true,
            },
        });

        return successResponse(res, { verified: true }, "OTP verified");
    } catch (error) {
        console.error("Verify OTP error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Upload POD (photo + signature)
export const uploadPod = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { shipmentId } = req.params;
        const { photoUrl, signatureUrl, deliveredTo, latitude, longitude } = req.body;

        const shipment = await prisma.shipment.findFirst({
            where: { id: shipmentId, driverId },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        // Check signature requirement
        if (shipment.requiresSignature && !signatureUrl) {
            return errorResponse(res, "Signature is required for this delivery", 400);
        }

        await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                deliveryPhoto: photoUrl,
                deliverySignature: signatureUrl,
                deliveredTo,
                ...(latitude && longitude && {
                    currentLat: latitude,
                    currentLng: longitude,
                }),
            },
        });

        // Log event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId,
                eventType: "system",
                status: "PodCaptured",
                description: `POD captured${deliveredTo ? ` - ${deliveredTo}` : ""}`,
                createdByType: "Driver",
                ...(latitude && longitude && { location: `${latitude}, ${longitude}` }),
            },
        });

        return successResponse(res, null, "POD uploaded");
    } catch (error) {
        console.error("Upload POD error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Complete delivery
export const completeDelivery = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { shipmentId } = req.params;
        const {
            otp,
            photoUrl,
            signatureUrl,
            deliveredTo,
            notes,
            latitude,
            longitude,
            codCollected,
        } = req.body;

        const shipment = await prisma.shipment.findFirst({
            where: { id: shipmentId, driverId },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        // Verify OTP if not already verified
        if (!shipment.deliveryOtpVerified) {
            if (!otp || shipment.deliveryOtp !== otp) {
                return errorResponse(res, "Valid OTP is required", 400);
            }
        }

        // Complete the delivery
        const updated = await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                status: "Delivered",
                actualDelivery: new Date(),
                deliveryOtpVerified: true,
                deliveryOtp: null,
                deliveryPhoto: photoUrl || shipment.deliveryPhoto,
                deliverySignature: signatureUrl || shipment.deliverySignature,
                deliveredTo: deliveredTo || shipment.deliveredTo,
                notes: notes || shipment.notes,
                isLiveTracking: false,
                ...(latitude && longitude && {
                    currentLat: latitude,
                    currentLng: longitude,
                    lastLocationAt: new Date(),
                    arrivedAtDest: true,
                }),
            },
        });

        // Update driver stats
        await prisma.driver.update({
            where: { id: driverId },
            data: {
                totalDeliveries: { increment: 1 },
                currentLoad: { decrement: shipment.chargeableWeight || 0 },
            },
        });

        // Log event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId,
                eventType: "delivery",
                status: "Delivered",
                description: `Delivered to ${deliveredTo || "customer"}${codCollected ? ` - COD ₹${codCollected}` : ""}`,
                createdByType: "Driver",
                ...(latitude && longitude && { location: `${latitude}, ${longitude}` }),
            },
        });

        return successResponse(res, updated, "Delivery completed");
    } catch (error) {
        console.error("Complete delivery error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Report failed delivery
export const reportFailed = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { shipmentId } = req.params;
        const { reason, photoUrl, latitude, longitude, canReschedule } = req.body;

        if (!reason) {
            return errorResponse(res, "Failure reason is required", 400);
        }

        const shipment = await prisma.shipment.findFirst({
            where: { id: shipmentId, driverId },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        const updated = await prisma.shipment.update({
            where: { id: shipmentId },
            data: {
                status: "Failed",
                substatus: reason,
                deliveryAttempts: { increment: 1 },
                isLiveTracking: false,
                ...(photoUrl && { deliveryPhoto: photoUrl }),
                ...(latitude && longitude && {
                    currentLat: latitude,
                    currentLng: longitude,
                }),
            },
        });

        // Update driver to available
        await prisma.driver.update({
            where: { id: driverId },
            data: { status: "Available" },
        });

        // Log event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId,
                eventType: "delivery",
                status: "DeliveryFailed",
                description: `Failed: ${reason}`,
                remarks: canReschedule ? "Reschedule requested" : null,
                createdByType: "Driver",
                ...(latitude && longitude && { location: `${latitude}, ${longitude}` }),
            },
        });

        return successResponse(res, updated, "Delivery marked as failed");
    } catch (error) {
        console.error("Report failed error:", error);
        return errorResponse(res, error.message, 500);
    }
};

export default {
    requestOtp,
    verifyOtp,
    uploadPod,
    completeDelivery,
    reportFailed,
};
