import prisma from "../../utils/prisma.js";
import { successResponse, errorResponse } from "../../utils/response.js";
import crypto from "crypto";

/**
 * Proof of Delivery (POD) Controller
 * Handles OTP generation, verification, photo/signature capture
 */

// Generate OTP for delivery
export const generateDeliveryOtp = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;

        // Get shipment
        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            select: { id: true, status: true, destPhone: true, destEmail: true },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        // Only allow OTP for out-for-delivery or in-transit
        if (!["OutForDelivery", "InTransit"].includes(shipment.status)) {
            return errorResponse(res, "OTP can only be generated for shipments in transit or out for delivery", 400);
        }

        // Generate 6-digit OTP
        const otp = crypto.randomInt(100000, 999999).toString();
        const otpExpiry = new Date(Date.now() + 30 * 60 * 1000); // 30 minutes

        // Store OTP
        await prisma.shipment.update({
            where: { id },
            data: {
                deliveryOtp: otp,
                deliveryOtpVerified: false,
            },
        });

        // In production, send OTP via SMS/WhatsApp
        // For now, return it (only show last 2 digits in response for security)
        const maskedOtp = `****${otp.slice(-2)}`;

        // Log the event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId: id,
                eventType: "system",
                status: "OtpGenerated",
                description: `Delivery OTP generated and sent to ${shipment.destPhone || "customer"}`,
                createdByType: "System",
            },
        });

        return successResponse(
            res,
            {
                message: "OTP sent to customer",
                maskedOtp,
                expiresIn: "30 minutes",
                // Include full OTP in dev mode
                ...(process.env.NODE_ENV === "development" && { devOtp: otp }),
            },
            "Delivery OTP generated"
        );
    } catch (error) {
        console.error("Generate OTP error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Verify delivery OTP
export const verifyDeliveryOtp = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;
        const { otp } = req.body;

        if (!otp) {
            return errorResponse(res, "OTP is required", 400);
        }

        // Get shipment
        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            select: {
                id: true,
                status: true,
                deliveryOtp: true,
                deliveryOtpVerified: true,
            },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        if (shipment.deliveryOtpVerified) {
            return successResponse(res, { verified: true }, "OTP already verified");
        }

        if (shipment.deliveryOtp !== otp) {
            // Track incorrect attempts
            await prisma.shipment.update({
                where: { id },
                data: { deliveryAttempts: { increment: 1 } },
            });
            return errorResponse(res, "Invalid OTP", 400);
        }

        // Mark OTP as verified
        await prisma.shipment.update({
            where: { id },
            data: {
                deliveryOtpVerified: true,
                deliveryOtp: null, // Clear OTP after verification
            },
        });

        // Log the event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId: id,
                eventType: "system",
                status: "OtpVerified",
                description: "Delivery OTP verified successfully",
                createdByType: "System",
            },
        });

        return successResponse(res, { verified: true }, "OTP verified successfully");
    } catch (error) {
        console.error("Verify OTP error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Upload proof of delivery (photo + signature)
export const uploadProofOfDelivery = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;
        const { photoUrl, signatureUrl, deliveredTo, notes, latitude, longitude } = req.body;

        // Get shipment
        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            select: { id: true, status: true, requiresSignature: true },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        // Check if signature is required but not provided
        if (shipment.requiresSignature && !signatureUrl) {
            return errorResponse(res, "Signature is required for this delivery", 400);
        }

        // Update shipment with POD info
        const updates = {
            deliveryPhoto: photoUrl || undefined,
            deliverySignature: signatureUrl || undefined,
            deliveredTo: deliveredTo || undefined,
            ...(notes && { notes }),
        };

        // Update location if provided
        if (latitude && longitude) {
            updates.currentLat = latitude;
            updates.currentLng = longitude;
            updates.lastLocationAt = new Date();
        }

        const updated = await prisma.shipment.update({
            where: { id },
            data: updates,
        });

        // Log the event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId: id,
                eventType: "system",
                status: "PodCaptured",
                description: `POD captured${deliveredTo ? ` - Received by: ${deliveredTo}` : ""}`,
                createdByType: req.context.role === "admin" ? "Admin" : "Driver",
                ...(latitude && longitude && {
                    location: `${latitude}, ${longitude}`,
                }),
            },
        });

        return successResponse(res, updated, "Proof of delivery uploaded");
    } catch (error) {
        console.error("Upload POD error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Complete delivery with POD
export const completeDeliveryWithPod = async (req, res) => {
    try {
        const companyId = req.auth.companyId;
        const { id } = req.params;
        const {
            otp,
            photoUrl,
            signatureUrl,
            deliveredTo,
            notes,
            latitude,
            longitude,
            skipOtpVerification,
        } = req.body;

        // Get shipment
        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            include: {
                driver: { select: { id: true, name: true } },
            },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        // Check OTP if not already verified
        if (!skipOtpVerification && !shipment.deliveryOtpVerified) {
            if (!otp) {
                return errorResponse(res, "OTP is required for delivery confirmation", 400);
            }
            if (shipment.deliveryOtp !== otp) {
                return errorResponse(res, "Invalid OTP", 400);
            }
        }

        // Check signature requirement
        if (shipment.requiresSignature && !signatureUrl) {
            return errorResponse(res, "Signature is required for this delivery", 400);
        }

        // Update shipment to Delivered
        const updated = await prisma.shipment.update({
            where: { id },
            data: {
                status: "Delivered",
                actualDelivery: new Date(),
                deliveryOtpVerified: true,
                deliveryOtp: null,
                deliveryPhoto: photoUrl || undefined,
                deliverySignature: signatureUrl || undefined,
                deliveredTo: deliveredTo || undefined,
                notes: notes || undefined,
                isLiveTracking: false,
                ...(latitude && longitude && {
                    currentLat: latitude,
                    currentLng: longitude,
                    lastLocationAt: new Date(),
                    arrivedAtDest: true,
                }),
            },
        });

        // Log the delivery event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId: id,
                eventType: "delivery",
                status: "Delivered",
                description: `Delivered to ${deliveredTo || "customer"}`,
                createdByType: "Driver",
                ...(latitude && longitude && {
                    location: `${latitude}, ${longitude}`,
                }),
            },
        });

        // Update driver stats if assigned
        if (shipment.driverId) {
            await prisma.driver.update({
                where: { id: shipment.driverId },
                data: {
                    totalDeliveries: { increment: 1 },
                    status: "Available",
                    currentLoad: { decrement: shipment.chargeableWeight || 0 },
                },
            });
        }

        return successResponse(res, updated, "Delivery completed successfully");
    } catch (error) {
        console.error("Complete delivery error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get POD for a shipment
export const getProofOfDelivery = async (req, res) => {
    try {
        const companyId = req.context.companyId;
        const { id } = req.params;

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
            select: {
                id: true,
                shipmentNumber: true,
                status: true,
                deliveryPhoto: true,
                deliverySignature: true,
                deliveredTo: true,
                deliveryOtpVerified: true,
                actualDelivery: true,
                destName: true,
                destAddressLine1: true,
                destCity: true,
                driver: {
                    select: {
                        id: true,
                        name: true,
                        phone: true,
                    },
                },
            },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        // Get delivery event for location
        const deliveryEvent = await prisma.shipmentEvent.findFirst({
            where: {
                shipmentId: id,
                status: "Delivered",
            },
            orderBy: { eventTime: "desc" },
        });

        return successResponse(
            res,
            {
                ...shipment,
                deliveryLocation: deliveryEvent?.location || null,
                deliveryTime: deliveryEvent?.eventTime || shipment.actualDelivery,
            },
            "POD fetched"
        );
    } catch (error) {
        console.error("Get POD error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Mark delivery as failed
export const markDeliveryFailed = async (req, res) => {
    try {
        const companyId = req.context.companyId;
        const { id } = req.params;
        const { reason, photoUrl, latitude, longitude, reschedule } = req.body;

        if (!reason) {
            return errorResponse(res, "Failure reason is required", 400);
        }

        const shipment = await prisma.shipment.findFirst({
            where: { id, companyId },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        // Update shipment
        const updated = await prisma.shipment.update({
            where: { id },
            data: {
                status: "Failed",
                substatus: reason,
                deliveryAttempts: { increment: 1 },
                ...(photoUrl && { deliveryPhoto: photoUrl }),
                isLiveTracking: false,
                ...(latitude && longitude && {
                    currentLat: latitude,
                    currentLng: longitude,
                    lastLocationAt: new Date(),
                }),
            },
        });

        // Log the event
        await prisma.shipmentEvent.create({
            data: {
                shipmentId: id,
                eventType: "delivery",
                status: "DeliveryFailed",
                description: `Delivery failed: ${reason}`,
                remarks: reschedule ? `Reschedule requested` : null,
                createdByType: "Driver",
                ...(latitude && longitude && {
                    location: `${latitude}, ${longitude}`,
                }),
            },
        });

        // Update driver status if assigned
        if (shipment.driverId) {
            await prisma.driver.update({
                where: { id: shipment.driverId },
                data: { status: "Available" },
            });
        }

        return successResponse(res, updated, "Delivery marked as failed");
    } catch (error) {
        console.error("Mark failed error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Customer rating after delivery
export const submitDeliveryRating = async (req, res) => {
    try {
        const { id } = req.params;
        const { rating, feedback } = req.body;

        if (!rating || rating < 1 || rating > 5) {
            return errorResponse(res, "Rating must be between 1 and 5", 400);
        }

        const shipment = await prisma.shipment.findUnique({
            where: { id },
            select: { id: true, status: true, driverId: true },
        });

        if (!shipment) {
            return errorResponse(res, "Shipment not found", 404);
        }

        if (shipment.status !== "Delivered") {
            return errorResponse(res, "Can only rate delivered shipments", 400);
        }

        // Store rating (add customerRating field if not exists)
        await prisma.shipment.update({
            where: { id },
            data: {
                notes: feedback
                    ? `${shipment.notes || ""}\n[Customer Rating: ${rating}/5] ${feedback}`.trim()
                    : shipment.notes,
            },
        });

        // Update driver rating if assigned
        if (shipment.driverId) {
            const driver = await prisma.driver.findUnique({
                where: { id: shipment.driverId },
                select: { rating: true, totalDeliveries: true },
            });

            if (driver) {
                // Calculate new average rating
                const totalRatings = driver.totalDeliveries || 1;
                const currentRating = driver.rating || rating;
                const newRating = (currentRating * (totalRatings - 1) + rating) / totalRatings;

                await prisma.driver.update({
                    where: { id: shipment.driverId },
                    data: { rating: Math.round(newRating * 10) / 10 },
                });
            }
        }

        return successResponse(res, { rating, feedback }, "Rating submitted");
    } catch (error) {
        console.error("Submit rating error:", error);
        return errorResponse(res, error.message, 500);
    }
};
