// src/services/logistics/logisticsSocketService.js
// Real-time Socket.IO service for logistics tracking

import { getSocketIO } from "../notification/socketService.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("logisticsSocketService");

// Track subscriptions: shipmentId -> Set of socketIds
const shipmentSubscriptions = new Map();

/**
 * Initialize logistics socket handlers
 * Should be called after main socketService is initialized
 */
export function initializeLogisticsSocket() {
    const io = getSocketIO();
    if (!io) {
        logger.warn("Socket.IO not initialized, cannot setup logistics handlers");
        return;
    }

    io.on("connection", (socket) => {
        // Subscribe to shipment updates
        socket.on("subscribe:shipment", (shipmentId) => {
            if (!shipmentId) return;

            const room = `shipment:${shipmentId}`;
            socket.join(room);

            // Track subscription
            if (!shipmentSubscriptions.has(shipmentId)) {
                shipmentSubscriptions.set(shipmentId, new Set());
            }
            shipmentSubscriptions.get(shipmentId).add(socket.id);

            logger.info(`Socket ${socket.id} subscribed to shipment: ${shipmentId}`);
            socket.emit("subscribed:shipment", { shipmentId });
        });

        // Unsubscribe from shipment
        socket.on("unsubscribe:shipment", (shipmentId) => {
            if (!shipmentId) return;

            const room = `shipment:${shipmentId}`;
            socket.leave(room);

            // Remove from tracking
            if (shipmentSubscriptions.has(shipmentId)) {
                shipmentSubscriptions.get(shipmentId).delete(socket.id);
                if (shipmentSubscriptions.get(shipmentId).size === 0) {
                    shipmentSubscriptions.delete(shipmentId);
                }
            }

            logger.info(`Socket ${socket.id} unsubscribed from shipment: ${shipmentId}`);
        });

        // Subscribe to all active shipments (for map view)
        socket.on("subscribe:logistics", () => {
            const { companyId } = socket;
            if (!companyId) return;

            const room = `logistics:${companyId}`;
            socket.join(room);
            logger.info(`Socket ${socket.id} subscribed to logistics room: ${room}`);
        });

        socket.on("unsubscribe:logistics", () => {
            const { companyId } = socket;
            if (!companyId) return;

            const room = `logistics:${companyId}`;
            socket.leave(room);
            logger.info(`Socket ${socket.id} left logistics room: ${room}`);
        });

        // Clean up on disconnect
        socket.on("disconnect", () => {
            // Remove from all shipment subscriptions
            shipmentSubscriptions.forEach((sockets, shipmentId) => {
                sockets.delete(socket.id);
                if (sockets.size === 0) {
                    shipmentSubscriptions.delete(shipmentId);
                }
            });
        });
    });

    logger.info("Logistics socket handlers initialized");
}

/**
 * Broadcast location update for a shipment
 */
export function broadcastLocationUpdate(shipmentId, locationData) {
    const io = getSocketIO();
    if (!io) return;

    const room = `shipment:${shipmentId}`;
    io.to(room).emit("shipment:location", {
        shipmentId,
        ...locationData,
        timestamp: new Date().toISOString(),
    });

    logger.debug(`Broadcast location update to shipment room: ${room}`);
}

/**
 * Broadcast status update for a shipment
 */
export function broadcastStatusUpdate(shipmentId, statusData) {
    const io = getSocketIO();
    if (!io) return;

    const room = `shipment:${shipmentId}`;
    io.to(room).emit("shipment:status", {
        shipmentId,
        ...statusData,
        timestamp: new Date().toISOString(),
    });

    logger.info(`Broadcast status update to shipment room: ${room} - Status: ${statusData.status}`);
}

/**
 * Broadcast to company's logistics room (for map updates)
 */
export function broadcastToLogisticsRoom(companyId, event, data) {
    const io = getSocketIO();
    if (!io) return;

    const room = `logistics:${companyId}`;
    io.to(room).emit(event, {
        ...data,
        timestamp: new Date().toISOString(),
    });

    logger.debug(`Broadcast ${event} to logistics room: ${room}`);
}

/**
 * Notify about new shipment
 */
export function notifyNewShipment(companyId, shipment) {
    broadcastToLogisticsRoom(companyId, "shipment:created", {
        shipment: {
            id: shipment.id,
            shipmentNumber: shipment.shipmentNumber,
            status: shipment.status,
            type: shipment.type,
            destCity: shipment.destCity,
            customer: shipment.customer?.name,
        },
    });
}

/**
 * Notify about shipment delivery
 */
export function notifyShipmentDelivered(companyId, shipment) {
    broadcastToLogisticsRoom(companyId, "shipment:delivered", {
        shipmentId: shipment.id,
        shipmentNumber: shipment.shipmentNumber,
        deliveredAt: shipment.actualDelivery,
    });
}

/**
 * Get count of active subscribers for a shipment
 */
export function getShipmentSubscriberCount(shipmentId) {
    return shipmentSubscriptions.get(shipmentId)?.size || 0;
}

/**
 * Get all actively tracked shipment IDs
 */
export function getActivelyTrackedShipments() {
    return Array.from(shipmentSubscriptions.keys());
}

export default {
    initializeLogisticsSocket,
    broadcastLocationUpdate,
    broadcastStatusUpdate,
    broadcastToLogisticsRoom,
    notifyNewShipment,
    notifyShipmentDelivered,
    getShipmentSubscriberCount,
    getActivelyTrackedShipments,
};
