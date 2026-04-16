import adminRepo from '../../repositories/admin/adminRepository.js';
import { comparePassword } from '../../common/utils/hashUtils.js';
import { AdminToken } from '../../common/utils/jwtUtils.js';
import { asyncHandler } from '../../utils/admin/helpers.js';

/**
 * Admin Authentication Controller
 */
class AdminController {
    /**
     * Admin login
     * POST /api/auth/login
     */
    login = asyncHandler(async (req, res) => {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: 'Email and password are required',
            });
        }

        // Find admin by email
        const admin = await adminRepo.findByEmail(email);

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: 'Admin not found',
            });
        }

        // Check if admin is active
        if (!admin.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Admin account is deactivated',
            });
        }

        // Verify password
        const isMatch = await comparePassword(password, admin.password);

        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: 'Invalid credentials',
            });
        }

        // Generate tokens
        const { accessToken, refreshToken } = AdminToken({
            adminId: admin.id,
            email: admin.email,
            role: admin.role,
        });

        // Create session
        await adminRepo.createSession(admin.id, refreshToken);

        // Remove password from response
        const safeAdmin = { ...admin };
        delete safeAdmin.password;
        delete safeAdmin.sessions;

        return res.json({
            success: true,
            message: 'Login successful',
            data: {
                admin: safeAdmin,
                accessToken,
                refreshToken,
            },
        });
    });

    /**
     * Get admin profile
     * GET /api/auth/profile
     */
    getProfile = asyncHandler(async (req, res) => {
        const { adminId } = req.admin;

        const admin = await adminRepo.findById(adminId);

        if (!admin) {
            return res.status(404).json({
                success: false,
                message: 'Admin not found',
            });
        }

        // Remove password from response
        const safeAdmin = { ...admin };
        delete safeAdmin.password;

        return res.json({
            success: true,
            message: 'Profile retrieved',
            data: safeAdmin,
        });
    });

    /**
     * Refresh admin token
     * POST /api/auth/refresh
     */
    refreshToken = asyncHandler(async (req, res) => {
        const { refreshToken } = req.body;

        if (!refreshToken) {
            return res.status(400).json({
                success: false,
                message: 'Refresh token is required',
            });
        }

        // Find session
        const session = await adminRepo.findSession(refreshToken);

        if (!session) {
            return res.status(401).json({
                success: false,
                message: 'Invalid refresh token',
            });
        }

        // Check if admin is active
        if (!session.admin.isActive) {
            return res.status(403).json({
                success: false,
                message: 'Admin account is deactivated',
            });
        }

        // Generate new tokens
        const newTokens = AdminToken({
            adminId: session.admin.id,
            email: session.admin.email,
            role: session.admin.role,
        });

        // Update session with new refresh token
        await adminRepo.deleteSession(refreshToken);
        await adminRepo.createSession(session.admin.id, newTokens.refreshToken);

        return res.json({
            success: true,
            message: 'Token refreshed successfully',
            data: newTokens,
        });
    });

    /**
     * Admin logout
     * POST /api/auth/logout
     */
    logout = asyncHandler(async (req, res) => {
        const { refreshToken } = req.body;

        if (refreshToken) {
            await adminRepo.deleteSession(refreshToken);
        }

        return res.json({
            success: true,
            message: 'Logged out successfully',
        });
    });

    /**
     * Get all admins (SuperAdmin only)
     * GET /api/admins
     */
    getAllAdmins = asyncHandler(async (req, res) => {
        // Check if requester is SuperAdmin
        if (!req.admin?.isSuperAdmin) {
            return res.status(403).json({
                success: false,
                message: 'Only SuperAdmin can view all admins',
            });
        }

        const admins = await adminRepo.findAllActive();

        return res.json({
            success: true,
            data: admins,
        });
    });

    /**
     * Get admin statistics
     * GET /api/stats
     */
    getStats = asyncHandler(async (req, res) => {
        const total = await adminRepo.count();
        const active = await adminRepo.count({ isActive: true });
        const inactive = await adminRepo.count({ isActive: false });

        return res.json({
            success: true,
            data: {
                total,
                active,
                inactive,
            },
        });
    });
}

export default new AdminController();
