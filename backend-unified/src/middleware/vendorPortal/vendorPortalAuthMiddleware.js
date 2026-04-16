import jwt from "jsonwebtoken";
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("vendorPortalAuth");

// Require JWT_SECRET - no fallback to insecure default
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    throw new Error("FATAL: JWT_SECRET environment variable is not set");
}

/**
 * Middleware to authenticate vendor portal requests
 */
export const vendorPortalAuth = async (req, res, next) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({ success: false, message: "No token provided" });
        }

        const token = authHeader.replace('Bearer ', '');

        // Verify JWT
        let decoded;
        try {
            decoded = jwt.verify(token, JWT_SECRET);
        } catch (err) {
            return res.status(401).json({ success: false, message: "Invalid or expired token" });
        }

        // Check token type
        if (decoded.tokenType !== 'vendor_portal') {
            return res.status(401).json({ success: false, message: "Invalid token type" });
        }

        // Verify session exists and not expired
        const session = await prisma.vendorPortalSession.findFirst({
            where: {
                token,
                expiresAt: { gte: new Date() }
            },
            include: {
                portalAccess: {
                    include: {
                        vendor: { select: { id: true, name: true, vendorCode: true } }
                    }
                }
            }
        });

        if (!session) {
            return res.status(401).json({ success: false, message: "Session expired or invalid" });
        }

        // Check if portal access is still active
        if (!session.portalAccess.isActive) {
            return res.status(403).json({ success: false, message: "Portal access has been disabled" });
        }

        // Attach vendor portal auth info to request
        req.vendorPortalAuth = {
            sessionId: session.id,
            portalAccessId: session.portalAccessId,
            vendorId: session.portalAccess.vendorId,
            companyId: session.portalAccess.companyId,
            vendorName: session.portalAccess.vendor.name,
            vendorCode: session.portalAccess.vendor.vendorCode,
            email: session.portalAccess.email
        };

        // Add compatibility aliases for different controller conventions
        req.vendorPortalAccess = req.vendorPortalAuth;
        req.vendor = req.vendorPortalAuth;

        next();
    } catch (err) {
        logger.error("Vendor portal auth error:", err);
        res.status(500).json({ success: false, message: "Authentication error" });
    }
};


/**
 * Optional: Verify company ID from request matches vendor portal auth
 */
export const verifyVendorPortalCompany = (req, res, next) => {
    const requestCompanyId = req.params.companyId || req.query.companyId || req.body.companyId;

    if (requestCompanyId && requestCompanyId !== req.vendorPortalAuth.companyId) {
        return res.status(403).json({ success: false, message: "Unauthorized access" });
    }

    next();
};
