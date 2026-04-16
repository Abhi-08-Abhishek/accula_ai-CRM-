import prisma from "../../utils/prisma.js";
import { successResponse, errorResponse } from "../../utils/response.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";

/**
 * Driver App Authentication Controller
 * Handles driver login, registration, and session management
 */

const JWT_SECRET = process.env.JWT_SECRET || "driver-app-secret-key";
const JWT_EXPIRES_IN = "30d";

// Driver login with phone + PIN
export const login = async (req, res) => {
    try {
        const { phone, pin, deviceId, fcmToken } = req.body;

        if (!phone || !pin) {
            return errorResponse(res, "Phone and PIN are required", 400);
        }

        // Find driver by phone
        const driver = await prisma.driver.findFirst({
            where: { phone },
            include: {
                company: { select: { id: true, name: true } },
            },
        });

        if (!driver) {
            return errorResponse(res, "Driver not found", 404);
        }

        if (!driver.isActive) {
            return errorResponse(res, "Account is deactivated", 403);
        }

        // Verify PIN (stored in notes or dedicated field)
        const storedPin = driver.licenseNumber?.slice(-4) || "1234"; // Default PIN
        if (pin !== storedPin) {
            return errorResponse(res, "Invalid PIN", 401);
        }

        // Generate JWT token
        const token = jwt.sign(
            {
                driverId: driver.id,
                companyId: driver.companyId,
                phone: driver.phone,
                type: "driver",
            },
            JWT_SECRET,
            { expiresIn: JWT_EXPIRES_IN }
        );

        // Update driver with device info
        await prisma.driver.update({
            where: { id: driver.id },
            data: {
                status: "Available",
                lastLoginAt: new Date(),
            },
        });

        return successResponse(
            res,
            {
                token,
                driver: {
                    id: driver.id,
                    name: driver.name,
                    phone: driver.phone,
                    email: driver.email,
                    vehicleType: driver.vehicleType,
                    vehicleNumber: driver.vehicleNumber,
                    rating: driver.rating,
                    totalDeliveries: driver.totalDeliveries,
                    status: "Available",
                },
                company: driver.company,
            },
            "Login successful"
        );
    } catch (error) {
        console.error("Driver login error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Register new driver (by admin)
export const register = async (req, res) => {
    try {
        const {
            name,
            phone,
            email,
            vehicleType,
            vehicleNumber,
            licenseNumber,
            companyId,
        } = req.body;

        if (!name || !phone || !companyId) {
            return errorResponse(res, "Name, phone, and company are required", 400);
        }

        // Check if driver exists
        const existing = await prisma.driver.findFirst({
            where: { phone },
        });

        if (existing) {
            return errorResponse(res, "Driver with this phone already exists", 409);
        }

        // Create driver
        const driver = await prisma.driver.create({
            data: {
                companyId,
                name,
                phone,
                email,
                vehicleType: vehicleType || "Bike",
                vehicleNumber,
                licenseNumber,
                status: "Offline",
                isActive: true,
            },
        });

        // Default PIN is last 4 digits of license or phone
        const defaultPin = (licenseNumber || phone).slice(-4);

        return successResponse(
            res,
            {
                driver,
                credentials: {
                    phone,
                    defaultPin,
                    message: "Driver should change PIN on first login",
                },
            },
            "Driver registered",
            201
        );
    } catch (error) {
        console.error("Driver register error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Logout
export const logout = async (req, res) => {
    try {
        const driverId = req.driver?.id || req.body.driverId;

        if (driverId) {
            await prisma.driver.update({
                where: { id: driverId },
                data: {
                    status: "Offline",
                    isLiveSharing: false,
                },
            });
        }

        return successResponse(res, null, "Logged out successfully");
    } catch (error) {
        console.error("Driver logout error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Get current driver profile
export const getProfile = async (req, res) => {
    try {
        const driverId = req.driver.id;

        const driver = await prisma.driver.findUnique({
            where: { id: driverId },
            include: {
                company: { select: { id: true, name: true, logo: true } },
                _count: {
                    select: {
                        shipments: {
                            where: { status: { in: ["AwaitingPickup", "InTransit", "OutForDelivery"] } },
                        },
                    },
                },
            },
        });

        if (!driver) {
            return errorResponse(res, "Driver not found", 404);
        }

        return successResponse(
            res,
            {
                ...driver,
                activeDeliveries: driver._count.shipments,
            },
            "Profile fetched"
        );
    } catch (error) {
        console.error("Get profile error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Update profile
export const updateProfile = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { name, email, photoUrl, emergencyContact, emergencyPhone } = req.body;

        const driver = await prisma.driver.update({
            where: { id: driverId },
            data: {
                name: name || undefined,
                email: email || undefined,
                photoUrl: photoUrl || undefined,
                emergencyContact: emergencyContact || undefined,
                emergencyPhone: emergencyPhone || undefined,
            },
        });

        return successResponse(res, driver, "Profile updated");
    } catch (error) {
        console.error("Update profile error:", error);
        return errorResponse(res, error.message, 500);
    }
};

// Change PIN
export const changePin = async (req, res) => {
    try {
        const driverId = req.driver.id;
        const { currentPin, newPin } = req.body;

        if (!currentPin || !newPin) {
            return errorResponse(res, "Current and new PIN are required", 400);
        }

        if (newPin.length !== 4 || !/^\d+$/.test(newPin)) {
            return errorResponse(res, "PIN must be 4 digits", 400);
        }

        const driver = await prisma.driver.findUnique({
            where: { id: driverId },
        });

        // Verify current PIN
        const storedPin = driver.licenseNumber?.slice(-4) || "1234";
        if (currentPin !== storedPin) {
            return errorResponse(res, "Current PIN is incorrect", 401);
        }

        // Update license number to store new PIN (last 4 digits)
        // In production, use a proper PIN field with hashing
        await prisma.driver.update({
            where: { id: driverId },
            data: {
                licenseNumber: (driver.licenseNumber?.slice(0, -4) || "DL") + newPin,
            },
        });

        return successResponse(res, null, "PIN changed successfully");
    } catch (error) {
        console.error("Change PIN error:", error);
        return errorResponse(res, error.message, 500);
    }
};

export default {
    login,
    register,
    logout,
    getProfile,
    updateProfile,
    changePin,
};
