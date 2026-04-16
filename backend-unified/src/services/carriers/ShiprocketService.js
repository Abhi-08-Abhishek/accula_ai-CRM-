// src/services/carriers/ShiprocketService.js
// Complete Shiprocket API Integration Service
// Docs: https://apidocs.shiprocket.in/

import axios from 'axios';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('ShiprocketService');

// Default API URL (can be overridden per-company)
const DEFAULT_API_URL = process.env.SHIPROCKET_API_URL || 'https://apiv2.shiprocket.in';

// Token cache (per company)
const tokenCache = new Map();

/**
 * Shiprocket Integration Service
 * Handles all Shiprocket API operations
 */
class ShiprocketService {
    constructor(carrier) {
        this.carrier = carrier;
        this.apiUrl = carrier.apiEndpoint || DEFAULT_API_URL;
        this.email = carrier.apiKey; // Using apiKey field for email
        this.password = carrier.apiSecret; // Using apiSecret for password
    }

    /**
     * Get or refresh authentication token
     */
    async authenticate() {
        const cacheKey = `shiprocket_${this.carrier.id}`;
        const cached = tokenCache.get(cacheKey);

        // Return cached token if valid (tokens expire in 10 days, we refresh at 9 days)
        if (cached && cached.expiresAt > Date.now()) {
            return cached.token;
        }

        try {
            const response = await axios.post(`${this.apiUrl}/v1/external/auth/login`, {
                email: this.email,
                password: this.password
            });

            const token = response.data.token;
            const expiresAt = Date.now() + (9 * 24 * 60 * 60 * 1000); // 9 days

            tokenCache.set(cacheKey, { token, expiresAt });
            logger.info(`Shiprocket auth successful for carrier ${this.carrier.id}`);

            return token;
        } catch (error) {
            logger.error('Shiprocket authentication failed:', error.response?.data || error.message);
            throw new Error(`Shiprocket authentication failed: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Get axios instance with auth header
     */
    async getClient() {
        const token = await this.authenticate();
        return axios.create({
            baseURL: this.apiUrl,
            headers: {
                'Authorization': `Bearer ${token}`,
                'Content-Type': 'application/json'
            }
        });
    }

    /**
     * Create a forward order/shipment on Shiprocket
     * @param {Object} shipment - Internal shipment object
     * @returns {Object} { orderId, shipmentId, awb, courierName }
     */
    async createShipment(shipment) {
        const client = await this.getClient();

        // Build order payload
        const orderData = {
            order_id: shipment.shipmentNumber,
            order_date: new Date(shipment.createdAt).toISOString().split('T')[0],
            pickup_location: shipment.originCompany || 'Primary',
            channel_id: '', // Optional: sales channel
            comment: shipment.notes || '',
            billing_customer_name: shipment.destName || '',
            billing_last_name: '',
            billing_address: shipment.destAddressLine1 || '',
            billing_address_2: shipment.destAddressLine2 || '',
            billing_city: shipment.destCity || '',
            billing_pincode: shipment.destPincode || '',
            billing_state: shipment.destState || '',
            billing_country: shipment.destCountry || 'India',
            billing_email: shipment.destEmail || '',
            billing_phone: shipment.destPhone || '',
            shipping_is_billing: true,
            shipping_customer_name: shipment.destName || '',
            shipping_last_name: '',
            shipping_address: shipment.destAddressLine1 || '',
            shipping_address_2: shipment.destAddressLine2 || '',
            shipping_city: shipment.destCity || '',
            shipping_pincode: shipment.destPincode || '',
            shipping_country: shipment.destCountry || 'India',
            shipping_state: shipment.destState || '',
            shipping_email: shipment.destEmail || '',
            shipping_phone: shipment.destPhone || '',
            order_items: [],
            payment_method: shipment.paymentMode === 'COD' ? 'COD' : 'Prepaid',
            shipping_charges: shipment.freightCharge || 0,
            giftwrap_charges: 0,
            transaction_charges: 0,
            total_discount: 0,
            sub_total: 0,
            length: 10, // Default dimensions
            breadth: 10,
            height: 10,
            weight: shipment.declaredWeight || 0.5
        };

        // Add items
        if (shipment.items && shipment.items.length > 0) {
            orderData.order_items = shipment.items.map(item => ({
                name: item.title || item.description || 'Product',
                sku: item.sku || item.id,
                units: Math.floor(item.quantity) || 1,
                selling_price: item.unitPrice || 0,
                discount: 0,
                tax: 0,
                hsn: item.hsnCode || ''
            }));
            orderData.sub_total = shipment.items.reduce((sum, item) =>
                sum + (item.totalValue || item.unitPrice * item.quantity || 0), 0);
        } else {
            // Default item if no items
            orderData.order_items = [{
                name: 'Package',
                sku: shipment.shipmentNumber,
                units: 1,
                selling_price: 0
            }];
        }

        try {
            // Create the order
            const createResponse = await client.post('/v1/external/orders/create/adhoc', orderData);

            const orderId = createResponse.data.order_id;
            const srShipmentId = createResponse.data.shipment_id;

            logger.info(`Shiprocket order created: ${orderId}, shipment: ${srShipmentId}`);

            // Auto-assign AWB if shipment is ready
            let awbResponse = null;
            if (srShipmentId) {
                try {
                    awbResponse = await client.post('/v1/external/courier/assign/awb', {
                        shipment_id: srShipmentId
                    });
                } catch (awbError) {
                    logger.warn('Could not auto-assign AWB:', awbError.response?.data);
                }
            }

            return {
                orderId: orderId,
                shipmentId: srShipmentId,
                awb: awbResponse?.data?.response?.data?.awb_code || null,
                courierName: awbResponse?.data?.response?.data?.courier_name || null,
                labelUrl: null, // Will be generated separately
                rawResponse: createResponse.data
            };
        } catch (error) {
            logger.error('Shiprocket create order failed:', error.response?.data || error.message);
            throw new Error(`Failed to create Shiprocket order: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Generate AWB for a shipment
     * @param {string} shipmentId - Shiprocket shipment ID
     * @param {string} courierId - Optional courier ID to assign
     */
    async generateAWB(shipmentId, courierId = null) {
        const client = await this.getClient();

        try {
            const payload = { shipment_id: shipmentId };
            if (courierId) {
                payload.courier_id = courierId;
            }

            const response = await client.post('/v1/external/courier/assign/awb', payload);

            return {
                awb: response.data.response?.data?.awb_code,
                courierName: response.data.response?.data?.courier_name,
                courierId: response.data.response?.data?.courier_company_id
            };
        } catch (error) {
            logger.error('Shiprocket AWB generation failed:', error.response?.data);
            throw new Error(`AWB generation failed: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Generate shipping label
     * @param {string[]} shipmentIds - Array of Shiprocket shipment IDs
     */
    async generateLabel(shipmentIds) {
        const client = await this.getClient();

        try {
            const response = await client.post('/v1/external/courier/generate/label', {
                shipment_id: Array.isArray(shipmentIds) ? shipmentIds : [shipmentIds]
            });

            return {
                labelUrl: response.data.label_url,
                success: response.data.label_created === 1
            };
        } catch (error) {
            logger.error('Shiprocket label generation failed:', error.response?.data);
            throw new Error(`Label generation failed: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Track shipment by AWB
     * @param {string} awb - AWB number
     */
    async trackShipment(awb) {
        const client = await this.getClient();

        try {
            const response = await client.get(`/v1/external/courier/track/awb/${awb}`);
            const data = response.data.tracking_data;

            return {
                currentStatus: data.shipment_status,
                currentStatusCode: data.shipment_status_id,
                origin: data.origin,
                destination: data.destination,
                estimatedDelivery: data.etd,
                events: data.shipment_track_activities?.map(activity => ({
                    status: activity.activity,
                    location: activity.location,
                    date: activity.date,
                    time: activity.time,
                    srStatus: activity['sr-status'],
                    srStatusLabel: activity['sr-status-label']
                })) || [],
                rawResponse: data
            };
        } catch (error) {
            logger.error('Shiprocket tracking failed:', error.response?.data);
            throw new Error(`Tracking failed: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Cancel order/shipment
     * @param {string[]} orderIds - Array of order IDs to cancel
     */
    async cancelShipment(orderIds) {
        const client = await this.getClient();

        try {
            const response = await client.post('/v1/external/orders/cancel', {
                ids: Array.isArray(orderIds) ? orderIds : [orderIds]
            });

            return {
                success: response.data.status === 200,
                message: response.data.message
            };
        } catch (error) {
            logger.error('Shiprocket cancel failed:', error.response?.data);
            throw new Error(`Cancel failed: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Check pincode serviceability
     * @param {string} pickupPincode - Origin pincode
     * @param {string} deliveryPincode - Destination pincode
     * @param {number} weight - Weight in kg
     * @param {boolean} cod - Is COD?
     */
    async checkServiceability(pickupPincode, deliveryPincode, weight = 0.5, cod = false) {
        const client = await this.getClient();

        try {
            const response = await client.get('/v1/external/courier/serviceability/', {
                params: {
                    pickup_postcode: pickupPincode,
                    delivery_postcode: deliveryPincode,
                    weight: weight,
                    cod: cod ? 1 : 0
                }
            });

            const couriers = response.data.data?.available_courier_companies || [];

            return {
                serviceable: couriers.length > 0,
                availableCouriers: couriers.map(c => ({
                    id: c.courier_company_id,
                    name: c.courier_name,
                    rate: c.rate,
                    etd: c.etd,
                    cod: c.cod === 1,
                    minWeight: c.min_weight,
                    rating: c.rating
                })),
                cheapest: couriers[0] ? {
                    name: couriers[0].courier_name,
                    rate: couriers[0].rate
                } : null
            };
        } catch (error) {
            logger.error('Shiprocket serviceability check failed:', error.response?.data);
            throw new Error(`Serviceability check failed: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Get pickup locations/channels
     */
    async getPickupLocations() {
        const client = await this.getClient();

        try {
            const response = await client.get('/v1/external/settings/company/pickup');

            return response.data.data?.shipping_address || [];
        } catch (error) {
            logger.error('Failed to get pickup locations:', error.response?.data);
            throw new Error(`Failed to get pickup locations: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Request pickup for shipments
     * @param {string[]} shipmentIds - Shiprocket shipment IDs
     * @param {string} pickupDate - Date in YYYY-MM-DD format
     */
    async requestPickup(shipmentIds, pickupDate = null) {
        const client = await this.getClient();

        try {
            const payload = {
                shipment_id: Array.isArray(shipmentIds) ? shipmentIds : [shipmentIds]
            };
            if (pickupDate) {
                payload.pickup_date = pickupDate;
            }

            const response = await client.post('/v1/external/courier/generate/pickup', payload);

            return {
                success: response.data.pickup_status === 1,
                pickupTokenNumber: response.data.pickup_token_number,
                pickupScheduledDate: response.data.pickup_scheduled_date
            };
        } catch (error) {
            logger.error('Shiprocket pickup request failed:', error.response?.data);
            throw new Error(`Pickup request failed: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Generate manifest
     * @param {string[]} shipmentIds - Array of shipment IDs
     */
    async generateManifest(shipmentIds) {
        const client = await this.getClient();

        try {
            const response = await client.post('/v1/external/manifests/generate', {
                shipment_id: Array.isArray(shipmentIds) ? shipmentIds : [shipmentIds]
            });

            return {
                manifestUrl: response.data.manifest_url,
                success: true
            };
        } catch (error) {
            logger.error('Shiprocket manifest generation failed:', error.response?.data);
            throw new Error(`Manifest generation failed: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Get available couriers for a shipment
     * @param {string} shipmentId - Shiprocket shipment ID
     */
    async getAvailableCouriers(shipmentId) {
        const client = await this.getClient();

        try {
            const response = await client.get(`/v1/external/courier/courierListWithCounts`, {
                params: { shipment_id: shipmentId }
            });

            return response.data.data?.available_courier_companies || [];
        } catch (error) {
            logger.error('Failed to get couriers:', error.response?.data);
            throw new Error(`Failed to get couriers: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Create return/RTO order
     * @param {Object} shipment - Original shipment
     * @param {string} reason - Return reason
     */
    async createReturn(shipment, reason = '') {
        const client = await this.getClient();

        try {
            const response = await client.post('/v1/external/orders/create/return', {
                order_id: `RTN-${shipment.shipmentNumber}`,
                order_date: new Date().toISOString().split('T')[0],
                channel_id: '',
                pickup_customer_name: shipment.destName,
                pickup_address: shipment.destAddressLine1,
                pickup_address_2: shipment.destAddressLine2 || '',
                pickup_city: shipment.destCity,
                pickup_state: shipment.destState,
                pickup_country: shipment.destCountry || 'India',
                pickup_pincode: shipment.destPincode,
                pickup_email: shipment.destEmail || '',
                pickup_phone: shipment.destPhone,
                shipping_customer_name: shipment.originName || shipment.originCompany,
                shipping_address: shipment.originAddressLine1,
                shipping_address_2: shipment.originAddressLine2 || '',
                shipping_city: shipment.originCity,
                shipping_state: shipment.originState,
                shipping_country: shipment.originCountry || 'India',
                shipping_pincode: shipment.originPincode,
                shipping_email: shipment.originEmail || '',
                shipping_phone: shipment.originPhone || '',
                order_items: shipment.items?.map(item => ({
                    sku: item.sku || item.id,
                    name: item.title || 'Product',
                    units: Math.floor(item.quantity) || 1,
                    selling_price: item.unitPrice || 0,
                    qc_enable: false
                })) || [],
                payment_method: 'Prepaid',
                sub_total: shipment.items?.reduce((sum, item) => sum + (item.totalValue || 0), 0) || 0,
                length: 10,
                breadth: 10,
                height: 10,
                weight: shipment.declaredWeight || 0.5
            });

            return {
                orderId: response.data.order_id,
                shipmentId: response.data.shipment_id,
                success: true
            };
        } catch (error) {
            logger.error('Shiprocket return creation failed:', error.response?.data);
            throw new Error(`Return creation failed: ${error.response?.data?.message || error.message}`);
        }
    }

    /**
     * Test connection to Shiprocket API
     */
    async testConnection() {
        try {
            await this.authenticate();
            const locations = await this.getPickupLocations();
            return {
                success: true,
                message: 'Connected successfully',
                pickupLocations: locations.length
            };
        } catch (error) {
            return {
                success: false,
                message: error.message
            };
        }
    }
}

export default ShiprocketService;
