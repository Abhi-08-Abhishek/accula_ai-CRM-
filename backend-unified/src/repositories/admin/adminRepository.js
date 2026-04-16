import prisma from '../../utils/prisma.js';

/**
 * Repository for Admin operations
 */
class AdminRepository {
    /**
     * Find admin by email
     */
    async findByEmail(email) {
        return await prisma.admin.findUnique({
            where: { email },
            include: {
                sessions: {
                    orderBy: {
                        createdAt: 'desc',
                    },
                    take: 5,
                },
            },
        });
    }

    /**
     * Find admin by ID
     */
    async findById(id) {
        return await prisma.admin.findUnique({
            where: { id },
        });
    }

    /**
     * Create a new admin
     */
    async create(data) {
        return await prisma.admin.create({
            data,
        });
    }

    /**
     * Update admin
     */
    async update(id, data) {
        return await prisma.admin.update({
            where: { id },
            data,
        });
    }

    /**
     * Create admin session
     */
    async createSession(adminId, token, expiresAt = null) {
        return await prisma.adminSession.create({
            data: {
                adminId,
                token,
                expiresAt,
            },
        });
    }

    /**
     * Find session by token
     */
    async findSession(token) {
        return await prisma.adminSession.findUnique({
            where: { token },
            include: {
                admin: true,
            },
        });
    }

    /**
     * Delete session by token
     */
    async deleteSession(token) {
        return await prisma.adminSession.deleteMany({
            where: { token },
        });
    }

    /**
     * Delete all sessions for an admin
     */
    async deleteAllSessions(adminId) {
        return await prisma.adminSession.deleteMany({
            where: { adminId },
        });
    }

    /**
     * Find all active admins
     */
    async findAllActive() {
        return await prisma.admin.findMany({
            where: { isActive: true },
            select: {
                id: true,
                email: true,
                name: true,
                role: true,
                createdAt: true,
            },
        });
    }

    /**
     * Count admins
     */
    async count(where = {}) {
        return await prisma.admin.count({ where });
    }
}

export default new AdminRepository();
