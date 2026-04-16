

export function adminServiceAuth(req, res, next) {
    try {
        // Check if req.auth exists first
        if (!req.auth) {
            return res.status(401).json({
                success: false,
                message: "Authentication required",
            });
        }

        const tokenType = req.auth.tokenType;
        const adminId = req.auth.adminId;
        const email = req.auth.email;
        const role = req.auth.role;

        // Validate incoming headers
        if (!tokenType || tokenType !== "admin") {
            return res.status(403).json({
                success: false,
                message: "Admin token required",
            });
        }

        if (!adminId || !email) {
            return res.status(403).json({
                success: false,
                message: "Missing admin identity headers",
            });
        }

        // Attach admin identity
        req.admin = {
            adminId,
            email,
            role,
            isSuperAdmin: role === "SuperAdmin",
            isAdmin: true,
        };

        return next();
    } catch (err) {
        console.error("adminServiceAuth error:", err);
        return res.status(500).json({
            success: false,
            message: "Admin auth failed",
        });
    }
}

export function requireSuperAdmin(req, res, next) {
    if (!req.admin?.isSuperAdmin) {
        return res.status(403).json({
            success: false,
            error: "SuperAdmin access required",
        });
    }
    next();
}

export default adminServiceAuth;
