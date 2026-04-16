import jwt from 'jsonwebtoken';
import config from '../../config/admin/index.js';
import prisma from '../../utils/prisma.js';

/**
 * Tenant Authentication Middleware
 * Extracts user and company info from JWT token or fetches from DB
 */
export const tenantAuth = async (req, res, next) => {
    try {
        // Get token from header
        const authHeader = req.headers.authorization;

        if (!authHeader || !authHeader.startsWith('Bearer ')) {
            return res.status(401).json({
                success: false,
                error: 'No token provided',
            });
        }

        const token = authHeader.split(' ')[1];

        // Verify token
        const decoded = jwt.verify(token, config.jwtSecret);

        // Get companyId from token first
        let companyId = decoded.companyId || decoded.activeCompanyId;

        // If no companyId in token but we have userId, fetch from database
        if (!companyId && decoded.userId) {
            const user = await prisma.user.findUnique({
                where: { id: decoded.userId },
                select: { activeCompanyId: true }
            });
            companyId = user?.activeCompanyId || null;
        }

        // Attach to request
        req.userId = decoded.userId;
        req.employeeId = decoded.employeeId;
        req.companyId = companyId;
        req.tokenType = decoded.tokenType;

        // For convenience
        req.user = {
            id: decoded.userId || decoded.employeeId,
            email: decoded.email,
            name: decoded.name,
        };

        req.company = {
            id: companyId,
            name: decoded.companyName,
        };

        next();
    } catch (error) {
        console.error('Auth error:', error);
        return res.status(401).json({
            success: false,
            error: 'Invalid or expired token',
        });
    }
};

export default tenantAuth;
