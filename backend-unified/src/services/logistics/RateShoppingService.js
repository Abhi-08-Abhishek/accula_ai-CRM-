// src/services/logistics/RateShoppingService.js
// Service for comparing shipping rates across multiple carriers

import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("RateShoppingService");

/**
 * Get rate estimates from all active carriers
 * @param {object} params - Rate calculation parameters
 * @returns {array} Sorted list of carrier rates
 */
export async function getCarrierRates(companyId, params) {
    const {
        originPincode,
        destPincode,
        weight, // in kg
        length,
        width,
        height,
        isCOD = false,
        codAmount = 0,
        declaredValue = 0,
    } = params;

    // Get all active carriers for this company
    const carriers = await prisma.carrier.findMany({
        where: {
            companyId,
            isActive: true,
        },
        select: {
            id: true,
            name: true,
            code: true,
            type: true,
            baseRate: true,
            perKgRate: true,
            codCharge: true,
            fuelSurcharge: true,
            supportsCOD: true,
            supportedModes: true,
            apiEndpoint: true,
            serviceablePincodes: true,
        },
    });

    const rates = [];

    for (const carrier of carriers) {
        try {
            // Check serviceability
            if (carrier.serviceablePincodes?.length > 0) {
                if (!carrier.serviceablePincodes.includes(destPincode)) {
                    continue; // Skip non-serviceable carrier
                }
            }

            // Check COD support
            if (isCOD && !carrier.supportsCOD) {
                continue;
            }

            // Calculate volumetric weight (assumes cm dimensions)
            const volumetricWeight = length && width && height
                ? (length * width * height) / 5000
                : weight;

            const chargeableWeight = Math.max(weight, volumetricWeight);

            // Calculate rate using carrier's rate card
            const rate = calculateRate(carrier, {
                weight: chargeableWeight,
                isCOD,
                codAmount,
                declaredValue,
            });

            rates.push({
                carrierId: carrier.id,
                carrierName: carrier.name,
                carrierCode: carrier.code,
                carrierType: carrier.type,
                actualWeight: weight,
                volumetricWeight,
                chargeableWeight,
                breakdown: rate.breakdown,
                totalRate: rate.total,
                estimatedDays: getEstimatedDeliveryDays(carrier.type),
                supportedModes: carrier.supportedModes,
                isCODAvailable: carrier.supportsCOD,
                hasApiIntegration: !!carrier.apiEndpoint,
            });
        } catch (error) {
            logger.error(`Error calculating rate for carrier ${carrier.code}:`, error);
        }
    }

    // Sort by total rate (cheapest first)
    rates.sort((a, b) => a.totalRate - b.totalRate);

    // Add recommendations
    return addRecommendations(rates);
}

/**
 * Calculate shipping rate based on carrier's rate card
 */
function calculateRate(carrier, params) {
    const { weight, isCOD, codAmount, declaredValue } = params;

    const baseRate = carrier.baseRate || 0;
    const perKgRate = carrier.perKgRate || 0;
    const fuelSurchargePercent = carrier.fuelSurcharge || 0;

    // Base freight calculation
    let freightCharge = baseRate + (weight * perKgRate);

    // Fuel surcharge
    let fuelSurcharge = (freightCharge * fuelSurchargePercent) / 100;

    // COD charge
    let codCharge = 0;
    if (isCOD) {
        codCharge = carrier.codCharge || 0;
        // Some carriers charge percentage of COD amount
        if (codAmount > 0 && carrier.codCharge < 10) {
            codCharge = (codAmount * (carrier.codCharge || 2)) / 100;
        }
    }

    // Insurance (optional, typically 1% of declared value)
    let insuranceCharge = 0;
    if (declaredValue > 5000) {
        insuranceCharge = (declaredValue * 0.5) / 100;
    }

    // GST (18%)
    const subtotal = freightCharge + fuelSurcharge + codCharge + insuranceCharge;
    const gst = (subtotal * 18) / 100;

    const total = subtotal + gst;

    return {
        breakdown: {
            freight: Math.round(freightCharge * 100) / 100,
            fuelSurcharge: Math.round(fuelSurcharge * 100) / 100,
            codCharge: Math.round(codCharge * 100) / 100,
            insurance: Math.round(insuranceCharge * 100) / 100,
            gst: Math.round(gst * 100) / 100,
        },
        total: Math.round(total * 100) / 100,
    };
}

/**
 * Get estimated delivery days based on carrier type
 */
function getEstimatedDeliveryDays(carrierType) {
    const estimates = {
        Express: "1-2 days",
        Courier: "2-4 days",
        Hyperlocal: "Same day",
        Freight: "5-7 days",
        Postal: "5-10 days",
        SelfDelivery: "2-3 days",
    };
    return estimates[carrierType] || "3-5 days";
}

/**
 * Add AI-powered recommendations to rates
 */
function addRecommendations(rates) {
    if (rates.length === 0) return rates;

    // Find cheapest, fastest, and best value
    const cheapest = rates[0]; // Already sorted by price
    let fastest = rates[0];
    let bestValue = rates[0];

    for (const rate of rates) {
        // Check if faster
        if (rate.carrierType === "Express" || rate.carrierType === "Hyperlocal") {
            if (!fastest || rate.totalRate < fastest.totalRate * 1.3) {
                fastest = rate;
            }
        }

        // Best value = good speed at reasonable price
        if (rate.hasApiIntegration && rate.totalRate <= cheapest.totalRate * 1.2) {
            bestValue = rate;
        }
    }

    // Add recommendation flags
    return rates.map(rate => ({
        ...rate,
        recommendations: {
            isCheapest: rate.carrierId === cheapest.carrierId,
            isFastest: rate.carrierId === fastest.carrierId,
            isBestValue: rate.carrierId === bestValue.carrierId,
        },
    }));
}

/**
 * Get a single carrier's rate
 */
export async function getCarrierRate(carrierId, params) {
    const carrier = await prisma.carrier.findUnique({
        where: { id: carrierId },
        select: {
            id: true,
            name: true,
            code: true,
            type: true,
            baseRate: true,
            perKgRate: true,
            codCharge: true,
            fuelSurcharge: true,
            supportsCOD: true,
        },
    });

    if (!carrier) {
        throw new Error("Carrier not found");
    }

    const volumetricWeight = params.length && params.width && params.height
        ? (params.length * params.width * params.height) / 5000
        : params.weight;

    const chargeableWeight = Math.max(params.weight, volumetricWeight);

    const rate = calculateRate(carrier, {
        weight: chargeableWeight,
        isCOD: params.isCOD || false,
        codAmount: params.codAmount || 0,
        declaredValue: params.declaredValue || 0,
    });

    return {
        carrierId: carrier.id,
        carrierName: carrier.name,
        chargeableWeight,
        breakdown: rate.breakdown,
        totalRate: rate.total,
        estimatedDays: getEstimatedDeliveryDays(carrier.type),
    };
}

export default {
    getCarrierRates,
    getCarrierRate,
};
