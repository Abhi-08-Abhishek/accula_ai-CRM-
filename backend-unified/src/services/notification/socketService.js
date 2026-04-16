// src/services/notification/socketService.js
import { Server } from "socket.io";
import jwt from "jsonwebtoken";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("socketService");

let io = null;

/**
 * Initialize Socket.IO server
 * @param {Object} httpServer - HTTP server instance
 * @returns {Object} Socket.IO instance
 */
export function initializeSocketIO(httpServer) {
    io = new Server(httpServer, {
        cors: {
            origin: process.env.FRONTEND_URL,
            methods: ["GET", "POST"],
            credentials: true
        },
        transports: ["websocket", "polling"]
    });

    // Authentication middleware
    io.use(async (socket, next) => {
        try {
            const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace("Bearer ", "");

            if (!token) {
                return next(new Error("Authentication error: No token provided"));
            }

            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            socket.user = decoded;
            socket.companyId = decoded.companyId || decoded.activeCompanyId;
            socket.vendorId = decoded.vendorId; // Support for vendor portal
            socket.customerId = decoded.customerId; // Support for customer portal

            logger.info(`Socket authentication successful for: ${decoded.userId || decoded.employeeId || decoded.vendorId || decoded.customerId}`);
            next();
        } catch (error) {
            logger.error("Socket authentication error:", error.message);
            next(new Error("Authentication error: Invalid token"));
        }
    });

    // Connection handler
    io.on("connection", (socket) => {
        const { user, companyId, vendorId, customerId } = socket;
        const userId = user.userId;
        const employeeId = user.employeeId;

        logger.info(`Socket connected: ${socket.id} | User: ${userId || employeeId || vendorId || customerId} | Company: ${companyId || 'not-set'}`);

        // Helper to join company rooms
        const joinCompanyRooms = (cId) => {
            if (!cId) return;

            // Join user-specific room for targeted notifications
            if (userId) {
                const userRoom = `user:${userId}:company:${cId}`;
                socket.join(userRoom);
                logger.info(`User ${userId} joined room: ${userRoom}`);
            }

            if (employeeId) {
                const employeeRoom = `employee:${employeeId}:company:${cId}`;
                socket.join(employeeRoom);
                logger.info(`Employee ${employeeId} joined room: ${employeeRoom}`);
            }

            if (vendorId) {
                const vendorRoom = `vendor:${vendorId}:company:${cId}`;
                socket.join(vendorRoom);
                logger.info(`Vendor ${vendorId} joined room: ${vendorRoom}`);
            }

            if (customerId) {
                const customerRoom = `customer:${customerId}:company:${cId}`;
                socket.join(customerRoom);
                logger.info(`Customer ${customerId} joined room: ${customerRoom}`);
            }

            // Join company-wide room for broadcast notifications
            const companyRoom = `company:${cId}`;
            socket.join(companyRoom);
            logger.info(`Socket ${socket.id} joined company room: ${companyRoom}`);
        };

        // Only join rooms if companyId is defined from JWT
        if (companyId) {
            joinCompanyRooms(companyId);
        }

        // Allow client to join company room dynamically (after company selection)
        socket.on("join_company", (newCompanyId) => {
            if (!newCompanyId) {
                logger.warn(`Invalid companyId received for join_company from socket ${socket.id}`);
                return;
            }

            // Leave previous company rooms if any
            socket.rooms.forEach(room => {
                if (room.startsWith('company:') || room.includes(':company:')) {
                    socket.leave(room);
                    logger.info(`Socket ${socket.id} left room: ${room}`);
                }
            });

            // Update socket's companyId
            socket.companyId = newCompanyId;

            // Join new company rooms
            joinCompanyRooms(newCompanyId);

            socket.emit("company_joined", { companyId: newCompanyId });
        });

        // Handle client requesting to mark notification as read
        socket.on("mark_read", async (notificationId) => {
            try {
                // Import dynamically to avoid circular dependency
                const { markAsRead } = await import("./notificationService.js");
                await markAsRead({ notificationId, companyId });
                socket.emit("notification_read", { notificationId });
            } catch (error) {
                logger.error("Error marking notification as read:", error);
                socket.emit("error", { message: "Failed to mark notification as read" });
            }
        });

        // Handle ping for connection health check
        socket.on("ping", () => {
            socket.emit("pong");
        });

        // Handle disconnect
        socket.on("disconnect", (reason) => {
            logger.info(`Socket disconnected: ${socket.id} | Reason: ${reason}`);
        });

        // Handle errors
        socket.on("error", (error) => {
            logger.error(`Socket error for ${socket.id}:`, error);
        });
    });

    logger.info("Socket.IO server initialized");
    return io;
}

/**
 * Get Socket.IO instance
 * @returns {Object|null}
 */
export function getSocketIO() {
    return io;
}

/**
 * Emit notification to a specific user (including vendors)
 * @param {Object} params
 */
export function emitToUser({ companyId, userId, employeeId, vendorId, event, data }) {
    if (!io) {
        logger.warn("Socket.IO not initialized, cannot emit");
        return;
    }

    let roomId;
    if (userId) {
        roomId = `user:${userId}:company:${companyId}`;
    } else if (employeeId) {
        roomId = `employee:${employeeId}:company:${companyId}`;
    } else if (vendorId) {
        roomId = `vendor:${vendorId}:company:${companyId}`;
    } else if (data.customerId) {
        roomId = `customer:${data.customerId}:company:${companyId}`;
    }

    if (!roomId) return;

    io.to(roomId).emit(event, data);
    logger.info(`Emitted ${event} to room: ${roomId}`);
}

/**
 * Broadcast notification to entire company
 * @param {Object} params
 */
export function broadcastToCompany({ companyId, event, data }) {
    if (!io) {
        logger.warn("Socket.IO not initialized, cannot broadcast");
        return;
    }

    const companyRoom = `company:${companyId}`;
    io.to(companyRoom).emit(event, data);
    logger.info(`Broadcast ${event} to company room: ${companyRoom}`);
}

/**
 * Get connected sockets count for a company
 * @param {string} companyId
 * @returns {number}
 */
export async function getCompanySocketCount(companyId) {
    if (!io) return 0;

    const companyRoom = `company:${companyId}`;
    const sockets = await io.in(companyRoom).fetchSockets();
    return sockets.length;
}

export default {
    initializeSocketIO,
    getSocketIO,
    emitToUser,
    broadcastToCompany,
    getCompanySocketCount
};
