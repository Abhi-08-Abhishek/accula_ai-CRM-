import jwt from "jsonwebtoken";
import prisma from "../utils/prisma.js";
import { errorResponse } from "../utils/response.js";

const JWT_SECRET = process.env.JWT_SECRET || "driver-app-secret-key";

/**
 * Middleware to authenticate driver JWT token
 */
export const authenticateDriver = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith("Bearer ")) {
            return errorResponse(res, "Authorization token required", 401);
        }

        const token = authHeader.split(" ")[1];

        try {
            const decoded = jwt.verify(token, JWT_SECRET);

            if (decoded.type !== "driver") {
                return errorResponse(res, "Invalid token type", 401);
            }

            // Get driver from database
            const driver = await prisma.driver.findUnique({
                where: { id: decoded.driverId },
                select: {
                    id: true,
                    name: true,
                    phone: true,
                    companyId: true,
                    status: true,
                    isActive: true,
                },
            });

            if (!driver) {
                return errorResponse(res, "Driver not found", 401);
            }

            if (!driver.isActive) {
                return errorResponse(res, "Account is deactivated", 403);
            }

            // Attach driver to request
            req.driver = driver;
            req.user = {
                id: driver.id,
                companyId: driver.companyId,
                role: "driver"
            };

            next();
        } catch (jwtError) {
            if (jwtError.name === "TokenExpiredError") {
                return errorResponse(res, "Token expired", 401);
            }
            return errorResponse(res, "Invalid token", 401);
        }
    } catch (error) {
        console.error("Driver auth error:", error);
        return errorResponse(res, "Authentication failed", 500);
    }
};

export default authenticateDriver;
