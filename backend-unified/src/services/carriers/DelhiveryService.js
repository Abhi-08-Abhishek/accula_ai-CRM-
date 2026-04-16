// src/services/carriers/DelhiveryService.js
// Complete Delhivery API Integration Service
// Docs: https://www.delhivery.com/developers/

import axios from 'axios';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('DelhiveryService');

const DEFAULT_API_URL = process.env.DELHIVERY_API_URL || 'https://track.delhivery.com';
const STAGING_API_URL = 'https://staging-express.delhivery.com';

/**
 * Delhivery Integration Service
 * Handles all Delhivery API operations
 */
class DelhiveryService {
    constructor(carrier) {
        this.carrier = carrier;
        this.apiUrl = carrier.apiEndpoint || DEFAULT_API_URL;
        this.apiToken = carrier.apiKey;
        this.pickupLocation = carrier.contactName || 'Primary Warehouse'; // Default pickup name
    }

    /**
     * Get axios instance with auth header
     */
    getClient() {
        return axios.create({
            baseURL: this.apiUrl,
            headers: {
                'Authorization': `Token ${this.apiToken}`,
                'Content-Type': 'application/json'
            }
        });
    }

    /**
     * Check pincode serviceability
     * @param {string} pincode - Pincode to check
     */
    async checkServiceability(pincode) {
        const client = this.getClient();

        try {
            const response = await client.get('/c/api/pin-codes/json/', {
                params: { filter_codes: pincode }
            });

            const data = response.data.delivery_codes || [];

            if (data.length === 0) {
                return { serviceable: false, pincode };
            }

            const pincodeInfo = data[0].postal_code;
            return {
                serviceable: true,
                pincode,
                city: pincodeInfo.city,
                state: pincodeInfo.state_code,
                district: pincodeInfo.district,
                cod: pincodeInfo.cod === 'Y',
                prepaid: pincodeInfo.pre_paid === 'Y',
                pickup: pincodeInfo.pickup === 'Y',
                remarks: pincodeInfo.remarks
            };
        } catch (error) {
            logger.error('Delhivery serviceability check failed:', error.response?.data || error.message);
            throw new Error(`Serviceability check failed: ${error.message}`);
        }
    }

    /**
     * Create waybill/shipment
     * @param {Object} shipment - Internal shipment object
     */
    async createShipment(shipment) {
        const client = this.getClient();

        // Build shipment payload
        const shipmentData = {
            shipments: [{
                name: shipment.destName || '',
                add: shipment.destAddressLine1 || '',
                address_type: 'home',
                pin: shipment.destPincode || '',
                city: shipment.destCity || '',
                state: shipment.destState || '',
                country: shipment.destCountry || 'India',
                phone: shipment.destPhone || '',
                order: shipment.shipmentNumber,
                payment_mode: shipment.paymentMode === 'COD' ? 'COD' : 'Pre-paid',
                return_pin: shipment.originPincode || '',
                return_city: shipment.originCity || '',
                return_phone: shipment.originPhone || '',
                return_add: shipment.originAddressLine1 || '',
                return_state: shipment.originState || '',
                return_country: shipment.originCountry || 'India',
                return_name: shipment.originName || shipment.originCompany || '',
                products_desc: shipment.items?.map(i => i.title).join(', ') || 'Package',
                hsn_code: shipment.items?.[0]?.hsnCode || '',
                cod_amount: shipment.paymentMode === 'COD' ? (shipment.codAmount || 0) : 0,
                order_date: new Date(shipment.createdAt).toISOString(),
                total_amount: shipment.items?.reduce((sum, i) => sum + (i.totalValue || 0), 0) || 0,
                seller_add: shipment.originAddressLine1 || '',
                seller_name: shipment.originCompany || '',
                seller_inv: shipment.invoice?.invoiceNumber || '',
                seller_inv_date: new Date().toISOString().split('T')[0],
                quantity: shipment.items?.length || 1,
                waybill: '', // Delhivery will generate
                shipment_width: 10,
                shipment_height: 10,
                weight: (shipment.declaredWeight || 0.5) * 1000, // Convert to grams
                seller_gst_tin: '',
                shipping_mode: 'Surface',
                address_type: 'home',
                fragile_shipment: false,
                gst_cess_amount: 0,
                client: this.pickupLocation
            }],
            pickup_location: {
                name: this.pickupLocation
            }
        };

        try {
            const formData = `format=json&data=${encodeURIComponent(JSON.stringify(shipmentData))}`;

            const response = await client.post('/api/cmu/create.json', formData, {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });

            const result = response.data;

            if (!result.success) {
                throw new Error(result.rmk || 'Failed to create waybill');
            }

            const packageInfo = result.packages?.[0] || {};

            return {
                awb: packageInfo.waybill,
                orderId: shipment.shipmentNumber,
                shipmentId: packageInfo.waybill,
                courierName: 'Delhivery',
                status: packageInfo.status,
                remarks: packageInfo.remarks,
                rawResponse: result
            };
        } catch (error) {
            logger.error('Delhivery create waybill failed:', error.response?.data || error.message);
            throw new Error(`Failed to create Delhivery waybill: ${error.response?.data?.rmk || error.message}`);
        }
    }

    /**
     * Track package by waybill number
     * @param {string} waybill - Waybill/AWB number
     */
    async trackShipment(waybill) {
        const client = this.getClient();

        try {
            const response = await client.get('/api/v1/packages/json/', {
                params: { waybill }
            });

            const data = response.data.ShipmentData?.[0]?.Shipment || {};
            const scans = data.Scans || [];

            // Map Delhivery status to our status
            const statusMapping = {
                'Manifested': 'Pending',
                'In Transit': 'InTransit',
                'Dispatched': 'InTransit',
                'Reached Destination Hub': 'AtHub',
                'Out for Delivery': 'OutForDelivery',
                'Delivered': 'Delivered',
                'Pending': 'Pending',
                'RTO': 'RtoInitiated',
                'RTO In-transit': 'RtoInTransit',
                'RTO Delivered': 'RtoDelivered',
                'Cancelled': 'Cancelled'
            };

            return {
                currentStatus: data.Status?.Status || 'Unknown',
                mappedStatus: statusMapping[data.Status?.Status] || 'InTransit',
                statusCode: data.Status?.StatusCode,
                origin: data.Origin,
                destination: data.Destination,
                estimatedDelivery: data.ExpectedDeliveryDate,
                chargedWeight: data.ChargedWeight,
                events: scans.map(scan => ({
                    status: scan.ScanDetail?.Scan,
                    statusType: scan.ScanDetail?.ScanType,
                    location: scan.ScanDetail?.ScannedLocation,
                    city: scan.ScanDetail?.ScanNSLCity,
                    date: scan.ScanDetail?.ScanDateTime,
                    instructions: scan.ScanDetail?.Instructions
                })).reverse(),
                rawResponse: data
            };
        } catch (error) {
            logger.error('Delhivery tracking failed:', error.response?.data || error.message);
            throw new Error(`Tracking failed: ${error.message}`);
        }
    }

    /**
     * Cancel waybill
     * @param {string} waybill - Waybill to cancel
     */
    async cancelShipment(waybill) {
        const client = this.getClient();

        try {
            const formData = `waybill=${waybill}&cancellation=true`;

            const response = await client.post('/api/p/edit', formData, {
                headers: {
                    'Content-Type': 'application/x-www-form-urlencoded'
                }
            });

            return {
                success: response.data.status === true,
                message: response.data.remarks || 'Cancellation requested'
            };
        } catch (error) {
            logger.error('Delhivery cancel failed:', error.response?.data || error.message);
            throw new Error(`Cancel failed: ${error.message}`);
        }
    }

    /**
     * Generate label URL
     * @param {string} waybill - Waybill number
     */
    async generateLabel(waybill) {
        // Delhivery provides label URL format
        return {
            labelUrl: `${this.apiUrl}/api/p/packing_slip?wbns=${waybill}&pdf=true`,
            success: true
        };
    }

    /**
     * Request pickup for waybills
     * @param {string[]} waybills - Array of waybill numbers
     * @param {string} pickupDate - Date for pickup (YYYY-MM-DD)
     * @param {string} pickupTime - Time for pickup (HH:MM)
     */
    async requestPickup(waybills, pickupDate, pickupTime = '10:00') {
        const client = this.getClient();

        try {
            const requestData = {
                pickup_location: this.pickupLocation,
                expected_package_count: waybills.length,
                pickup_date: pickupDate,
                pickup_time: pickupTime
            };

            const response = await client.post('/fm/request/new/', requestData);

            return {
                success: response.data.success !== false,
                pickupId: response.data.pickup_id,
                message: response.data.message || 'Pickup scheduled'
            };
        } catch (error) {
            logger.error('Delhivery pickup request failed:', error.response?.data || error.message);
            throw new Error(`Pickup request failed: ${error.message}`);
        }
    }

    /**
     * Get warehouse/pickup locations
     */
    async getPickupLocations() {
        const client = this.getClient();

        try {
            const response = await client.get('/api/backend/clientwarehouse/');

            return response.data || [];
        } catch (error) {
            logger.error('Failed to get pickup locations:', error.response?.data || error.message);
            return [];
        }
    }

    /**
     * Bulk waybill creation
     * @param {Object[]} shipments - Array of shipment objects
     */
    async createBulkShipments(shipments) {
        const results = [];

        for (const shipment of shipments) {
            try {
                const result = await this.createShipment(shipment);
                results.push({ shipmentId: shipment.id, success: true, ...result });
            } catch (error) {
                results.push({
                    shipmentId: shipment.id,
                    success: false,
                    error: error.message
                });
            }
        }

        return results;
    }

    /**
     * Create return/reverse pickup
     * @param {Object} shipment - Original shipment
     * @param {string} reason - Return reason
     */
    async createReturn(shipment, reason = '') {
        // For Delhivery, returns are created similarly with pickup/delivery swapped
        const returnShipment = {
            ...shipment,
            shipmentNumber: `RTN-${shipment.shipmentNumber}`,
            // Swap origin and destination
            destName: shipment.originName || shipment.originCompany,
            destAddressLine1: shipment.originAddressLine1,
            destCity: shipment.originCity,
            destState: shipment.originState,
            destPincode: shipment.originPincode,
            destPhone: shipment.originPhone,
            originName: shipment.destName,
            originAddressLine1: shipment.destAddressLine1,
            originCity: shipment.destCity,
            originState: shipment.destState,
            originPincode: shipment.destPincode,
            originPhone: shipment.destPhone,
            paymentMode: 'Prepaid' // Returns are always prepaid
        };

        return this.createShipment(returnShipment);
    }

    /**
     * Test connection to Delhivery API
     */
    async testConnection() {
        try {
            const locations = await this.getPickupLocations();
            return {
                success: true,
                message: 'Connected successfully',
                warehouses: locations.length
            };
        } catch (error) {
            return {
                success: false,
                message: error.message
            };
        }
    }
}

export default DelhiveryService;
