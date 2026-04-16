// src/services/carriers/CarrierAdapterFactory.js
// Unified carrier adapter factory with standardized interface
// Implements factory pattern for carrier service instantiation

import ShiprocketService from './ShiprocketService.js';
import DelhiveryService from './DelhiveryService.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('CarrierAdapterFactory');

/**
 * Standard interface that all carrier adapters should implement:
 * 
 * interface CarrierAdapter {
 *   createShipment(shipment): Promise<{ awb, orderId, labelUrl, rawResponse }>
 *   trackShipment(awb): Promise<{ currentStatus, events[], rawResponse }>
 *   cancelShipment(awbOrOrderId): Promise<{ success, message }>
 *   generateLabel(awb): Promise<{ labelUrl, success }>
 *   checkServiceability(origin, dest): Promise<{ serviceable, ... }>
 *   requestPickup(awbs, date): Promise<{ success, pickupId }>
 *   createReturn(shipment): Promise<{ awb, orderId }>
 *   testConnection(): Promise<{ success, message }>
 * }
 */

/**
 * Manual Carrier Service - For carriers without API integration
 * Users manually enter tracking numbers and update statuses
 */
class ManualCarrierService {
    constructor(carrier) {
        this.carrier = carrier;
    }

    async createShipment(shipment) {
        // For manual carriers, no API call - just return acknowledgment
        return {
            awb: null, // User will enter manually
            orderId: shipment.shipmentNumber,
            shipmentId: null,
            courierName: this.carrier.name,
            labelUrl: null,
            message: 'Manual carrier - please enter tracking number manually',
            rawResponse: null
        };
    }

    async trackShipment(awb) {
        // For manual carriers, use carrier's tracking URL template
        if (this.carrier.trackingUrl && awb) {
            return {
                currentStatus: 'Unknown',
                trackingUrl: this.carrier.trackingUrl.replace('{awb}', awb),
                events: [],
                message: 'Please check carrier website for tracking details',
                rawResponse: null
            };
        }
        return {
            currentStatus: 'Unknown',
            events: [],
            message: 'Tracking not available - please update manually',
            rawResponse: null
        };
    }

    async cancelShipment(awb) {
        return {
            success: false,
            message: 'Please cancel directly with the carrier'
        };
    }

    async generateLabel(awb) {
        return {
            labelUrl: null,
            success: false,
            message: 'Labels not available - please arrange with carrier'
        };
    }

    async checkServiceability(originPincode, destPincode) {
        return {
            serviceable: true, // Assume serviceable for manual carriers
            message: 'Please verify serviceability directly with carrier'
        };
    }

    async requestPickup(awbs, date) {
        return {
            success: false,
            message: 'Please schedule pickup directly with carrier'
        };
    }

    async createReturn(shipment, reason) {
        return {
            awb: null,
            orderId: `RTN-${shipment.shipmentNumber}`,
            message: 'Please arrange return pickup with carrier'
        };
    }

    async testConnection() {
        return {
            success: true,
            message: 'Manual carrier - no API connection required'
        };
    }
}

/**
 * BlueDart Service Stub - To be implemented
 */
class BlueDartService {
    constructor(carrier) {
        this.carrier = carrier;
        logger.warn('BlueDart integration not yet implemented');
    }

    async createShipment(shipment) {
        throw new Error('BlueDart integration not yet implemented');
    }

    async trackShipment(awb) {
        throw new Error('BlueDart integration not yet implemented');
    }

    async cancelShipment(awb) {
        throw new Error('BlueDart integration not yet implemented');
    }

    async generateLabel(awb) {
        throw new Error('BlueDart integration not yet implemented');
    }

    async checkServiceability(originPincode, destPincode) {
        throw new Error('BlueDart integration not yet implemented');
    }

    async requestPickup(awbs, date) {
        throw new Error('BlueDart integration not yet implemented');
    }

    async createReturn(shipment) {
        throw new Error('BlueDart integration not yet implemented');
    }

    async testConnection() {
        return {
            success: false,
            message: 'BlueDart integration not yet implemented'
        };
    }
}

/**
 * DTDC Service Stub - To be implemented
 */
class DTDCService {
    constructor(carrier) {
        this.carrier = carrier;
        logger.warn('DTDC integration not yet implemented');
    }

    async testConnection() {
        return {
            success: false,
            message: 'DTDC integration not yet implemented'
        };
    }
}

/**
 * Factory to get appropriate carrier adapter based on carrier code
 */
export function getCarrierAdapter(carrier) {
    if (!carrier) {
        throw new Error('Carrier is required');
    }

    const code = (carrier.code || '').toUpperCase();

    switch (code) {
        case 'SHIPROCKET':
        case 'SR':
            return new ShiprocketService(carrier);

        case 'DELHIVERY':
        case 'DEL':
            return new DelhiveryService(carrier);

        case 'BLUEDART':
        case 'BD':
            return new BlueDartService(carrier);

        case 'DTDC':
            return new DTDCService(carrier);

        case 'MANUAL':
        case 'SELF':
        case 'SELFDELIVERY':
        case 'OWN':
            return new ManualCarrierService(carrier);

        default:
            // Check if carrier has API credentials configured
            if (carrier.apiKey || carrier.apiEndpoint) {
                logger.warn(`Unknown carrier code "${code}" but has API config - using manual fallback`);
            }
            return new ManualCarrierService(carrier);
    }
}

/**
 * Get list of supported carrier integrations
 */
export function getSupportedCarriers() {
    return [
        {
            code: 'SHIPROCKET',
            name: 'Shiprocket',
            integrated: true,
            description: 'Full integration with Shiprocket aggregator',
            requiredFields: ['apiKey', 'apiSecret'], // email/password
            features: ['createShipment', 'tracking', 'labels', 'pickup', 'returns']
        },
        {
            code: 'DELHIVERY',
            name: 'Delhivery',
            integrated: true,
            description: 'Direct Delhivery API integration',
            requiredFields: ['apiKey'],
            features: ['createShipment', 'tracking', 'labels', 'pickup', 'returns']
        },
        {
            code: 'BLUEDART',
            name: 'Blue Dart',
            integrated: false,
            description: 'Coming soon',
            requiredFields: ['apiKey', 'apiSecret'],
            features: []
        },
        {
            code: 'DTDC',
            name: 'DTDC',
            integrated: false,
            description: 'Coming soon',
            requiredFields: ['apiKey'],
            features: []
        },
        {
            code: 'MANUAL',
            name: 'Manual / Own Fleet',
            integrated: true,
            description: 'Manual tracking updates without API',
            requiredFields: [],
            features: []
        }
    ];
}

/**
 * Validate carrier configuration
 */
export function validateCarrierConfig(carrier) {
    const code = (carrier.code || '').toUpperCase();
    const supported = getSupportedCarriers().find(c => c.code === code);

    if (!supported) {
        return {
            valid: true,
            warnings: ['Unknown carrier code - will use manual tracking']
        };
    }

    const errors = [];
    const warnings = [];

    if (supported.integrated && supported.requiredFields.length > 0) {
        for (const field of supported.requiredFields) {
            if (!carrier[field]) {
                errors.push(`Missing required field: ${field}`);
            }
        }
    }

    if (!supported.integrated) {
        warnings.push(`${supported.name} integration is not yet available`);
    }

    return {
        valid: errors.length === 0,
        errors,
        warnings,
        features: supported.features
    };
}

/**
 * Map carrier status codes to internal ShipmentStatus
 */
export const STATUS_MAPPING = {
    // Shiprocket statuses
    'NEW': 'Draft',
    'AWB_ASSIGNED': 'Pending',
    'LABEL_GENERATED': 'Pending',
    'PICKUP_SCHEDULED': 'AwaitingPickup',
    'PICKUP_QUEUED': 'AwaitingPickup',
    'MANIFESTED': 'AwaitingPickup',
    'SHIPPED': 'PickedUp',
    'IN_TRANSIT': 'InTransit',
    'IN TRANSIT': 'InTransit',
    'REACHED_DESTINATION_HUB': 'AtHub',
    'OUT_FOR_DELIVERY': 'OutForDelivery',
    'OUT FOR DELIVERY': 'OutForDelivery',
    'DELIVERED': 'Delivered',
    'RTO_INITIATED': 'RtoInitiated',
    'RTO_IN_TRANSIT': 'RtoInTransit',
    'RTO_DELIVERED': 'RtoDelivered',
    'CANCELLED': 'Cancelled',
    'UNDELIVERED': 'Failed',
    'NDR': 'Failed',

    // Delhivery specific
    'Manifested': 'Pending',
    'Dispatched': 'InTransit',
    'In Transit': 'InTransit',
    'Reached Destination Hub': 'AtHub',
    'Out for Delivery': 'OutForDelivery',
    'Pending': 'Pending',
    'RTO': 'RtoInitiated',
    'RTO In-transit': 'RtoInTransit',
    'RTO Delivered': 'RtoDelivered'
};

export function mapCarrierStatus(carrierStatus, carrierCode) {
    const normalized = (carrierStatus || '').replace(/[-_]/g, '_').toUpperCase();

    // Try exact match first
    if (STATUS_MAPPING[carrierStatus]) {
        return STATUS_MAPPING[carrierStatus];
    }

    // Try normalized match
    if (STATUS_MAPPING[normalized]) {
        return STATUS_MAPPING[normalized];
    }

    // Fallback based on keywords
    const status = (carrierStatus || '').toLowerCase();

    if (status.includes('deliver')) return 'Delivered';
    if (status.includes('transit')) return 'InTransit';
    if (status.includes('pickup')) return 'PickedUp';
    if (status.includes('out for')) return 'OutForDelivery';
    if (status.includes('hub')) return 'AtHub';
    if (status.includes('rto')) return 'RtoInitiated';
    if (status.includes('cancel')) return 'Cancelled';
    if (status.includes('fail') || status.includes('undeliver')) return 'Failed';

    return 'InTransit'; // Safe default
}

export default {
    getCarrierAdapter,
    getSupportedCarriers,
    validateCarrierConfig,
    mapCarrierStatus,
    STATUS_MAPPING
};
