// src/services/logistics/shipmentNotificationService.js
// Shipment notification helper service - uses single SHIPMENT_UPDATE type
import { createNotification } from '../notification/notificationService.js';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import { aiInsightsService } from '../gst-ai/aiInsightsService.js';

const logger = createLogger('shipmentNotificationService');

// Human-readable status messages
const STATUS_MESSAGES = {
    Pending: 'A new shipment has been created',
    AwaitingPickup: 'Your shipment is awaiting pickup',
    PickedUp: 'Your shipment has been picked up by the carrier',
    InTransit: 'Your shipment is in transit',
    AtHub: 'Your shipment has arrived at a sorting hub',
    OutForDelivery: 'Your shipment is out for delivery',
    Delivered: 'Your shipment has been delivered',
    Failed: 'Delivery attempt failed for your shipment',
    Exception: 'There is an issue with your shipment',
    Returned: 'Your shipment is being returned',
    RtoInitiated: 'Return to origin has been initiated',
    RtoInTransit: 'Your return shipment is in transit',
    RtoDelivered: 'Return shipment has been delivered',
    Cancelled: 'Your shipment has been cancelled',
};

/**
 * Send notification for shipment status change
 * Uses single SHIPMENT_UPDATE type for all status changes
 * @param {Object} shipment - The shipment object with relations
 * @param {string} newStatus - The new status
 * @param {string} description - Optional event description
 */
export async function notifyShipmentStatusChange(shipment, newStatus, description = null) {
    try {
        const companyId = shipment.companyId;
        const statusLabel = newStatus.replace(/([A-Z])/g, ' $1').trim();

        // Use AI Narration for a professional, per-shipment message
        const aiNarration = await aiInsightsService.narrateEvent(
            companyId,
            'SHIPMENT_STATUS_UPDATE',
            {
                shipmentNumber: shipment.shipmentNumber,
                carrier: shipment.carrier?.name,
                newStatus: statusLabel,
                description: description || STATUS_MESSAGES[newStatus]
            },
            "You are a helpful logistics assistant."
        );

        // Build notification title and message (fallback to hardcoded if AI fails)
        const title = aiNarration?.title || `Shipment ${shipment.shipmentNumber} - ${statusLabel}`;
        const message = aiNarration?.message || description || STATUS_MESSAGES[newStatus] || `Shipment status changed to ${newStatus}`;

        // Determine priority based on status
        let priority = 'NORMAL';
        if (['Failed', 'Exception', 'RtoInitiated'].includes(newStatus)) {
            priority = 'HIGH';
        } else if (['Delivered', 'RtoDelivered'].includes(newStatus)) {
            priority = 'LOW';
        }

        // Common notification data
        const notificationData = {
            shipmentId: shipment.id,
            shipmentNumber: shipment.shipmentNumber,
            trackingNumber: shipment.trackingNumber,
            status: newStatus,
            statusLabel,
            carrier: shipment.carrier?.name,
        };

        const notifications = [];

        // For Outbound shipments (to customer) - notify customer
        if (shipment.type === 'Outbound' && shipment.customerId) {
            const customer = await prisma.customer.findUnique({
                where: { id: shipment.customerId },
                select: { id: true, name: true, email: true, userId: true }
            });

            if (customer?.userId) {
                const notification = await createNotification({
                    companyId,
                    userId: customer.userId,
                    type: 'SHIPMENT_UPDATE',
                    title,
                    message,
                    priority,
                    actionUrl: `/portal/shipments/${shipment.id}`,
                    actionLabel: 'Track Shipment',
                    data: notificationData,
                    referenceType: 'Shipment',
                    referenceId: shipment.id,
                    sendEmail: ['Delivered', 'Failed', 'OutForDelivery'].includes(newStatus),
                    iconType: 'truck',
                });
                notifications.push(notification);
            }
        }

        // For Inbound shipments (from vendor) - notify internal users
        if (shipment.type === 'Inbound' && shipment.vendorId) {
            const companyUsers = await prisma.companyUser.findMany({
                where: { companyId },
                select: { userId: true },
                take: 3
            });

            for (const { userId } of companyUsers) {
                const notification = await createNotification({
                    companyId,
                    userId,
                    type: 'SHIPMENT_UPDATE',
                    title: `Vendor Shipment: ${shipment.shipmentNumber}`,
                    message: `${message} from ${shipment.vendor?.name || 'vendor'}`,
                    priority,
                    actionUrl: `/logistics/${shipment.id}`,
                    actionLabel: 'View Details',
                    data: notificationData,
                    referenceType: 'Shipment',
                    referenceId: shipment.id,
                    iconType: 'truck',
                });
                notifications.push(notification);
            }
        }

        logger.info(`Sent ${notifications.length} notifications for shipment ${shipment.shipmentNumber} status: ${newStatus}`);
        return notifications;
    } catch (error) {
        logger.error('Error sending shipment notification:', error);
        return null;
    }
}

export default {
    notifyShipmentStatusChange,
    STATUS_MESSAGES,
};
