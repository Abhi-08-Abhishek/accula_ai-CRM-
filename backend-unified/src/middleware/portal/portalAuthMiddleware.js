import jwt from "jsonwebtoken";
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("portalAuth");

// Require JWT_SECRET - no fallback to insecure default
const JWT_SECRET = process.env.JWT_SECRET;
if (!JWT_SECRET) {
    throw new Error("FATAL: JWT_SECRET environment variable is not set");
}

/**
 * Middleware to authenticate customer portal requests
 */
export const portalAuth = async (req, res, next) => {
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
        if (decoded.tokenType !== 'customer_portal') {
            return res.status(401).json({ success: false, message: "Invalid token type" });
        }

        // Verify session exists and not expired
        const session = await prisma.customerPortalSession.findFirst({
            where: {
                token,
                expiresAt: { gte: new Date() }
            },
            include: {
                portalAccess: {
                    include: {
                        customer: { select: { id: true, name: true } }
                    }
                }
            }
        });

        if (!session) {
            return res.status(401).json({ success: false, message: "Session expired or invalid" });
        }


        // Check if portal access is still active
        if (!session.portalAccess.isActive) {
            logger.warn(`Portal access disabled for user ${decoded.id}`);
            return res.status(403).json({ success: false, message: "Portal access has been disabled" });
        }

        // Attach portal auth info to request
        req.portalAuth = {
            sessionId: session.id,
            portalAccessId: session.portalAccessId,
            customerId: session.portalAccess.customerId,
            companyId: session.portalAccess.companyId,
            customerName: session.portalAccess.customer.name,
            email: session.portalAccess.email
        };

        // logger.info(`Portal access granted for customer ${session.portalAccess.customerId}`);

        next();
    } catch (err) {
        logger.error("Portal auth error:", err);
        res.status(500).json({ success: false, message: "Authentication error" });
    }
};


/**
 * Optional: Verify company ID from request matches portal auth
 */
export const verifyPortalCompany = (req, res, next) => {
    const requestCompanyId = req.params.companyId || req.query.companyId || req.body.companyId;

    if (requestCompanyId && requestCompanyId !== req.portalAuth.companyId) {
        return res.status(403).json({ success: false, message: "Unauthorized access" });
    }

    next();
};
