// src/controllers/logistics/rateController.js
// Controller for carrier rate shopping and comparison

import { getCarrierRates, getCarrierRate } from "../../services/logistics/RateShoppingService.js";

/**
 * Get rate comparison from all active carriers
 * GET /api/v1/logistics/rates/compare
 */
export async function compareRates(req, res) {
    try {
        const companyId = req.auth?.companyId;
        const {
            originPincode,
            destPincode,
            weight,
            length,
            width,
            height,
            isCOD,
            codAmount,
            declaredValue,
        } = req.query;

        if (!weight) {
            return res.status(400).json({
                success: false,
                message: "Weight is required",
            });
        }

        const rates = await getCarrierRates(companyId, {
            originPincode,
            destPincode,
            weight: parseFloat(weight),
            length: length ? parseFloat(length) : undefined,
            width: width ? parseFloat(width) : undefined,
            height: height ? parseFloat(height) : undefined,
            isCOD: isCOD === "true",
            codAmount: codAmount ? parseFloat(codAmount) : 0,
            declaredValue: declaredValue ? parseFloat(declaredValue) : 0,
        });

        return res.json({
            success: true,
            data: rates,
            count: rates.length,
            cheapest: rates.find(r => r.recommendations?.isCheapest),
            fastest: rates.find(r => r.recommendations?.isFastest),
            bestValue: rates.find(r => r.recommendations?.isBestValue),
        });
    } catch (error) {
        console.error("Error comparing rates:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to compare rates",
            error: error.message,
        });
    }
}

/**
 * Get rate for a specific carrier
 * GET /api/v1/logistics/rates/:carrierId
 */
export async function getRate(req, res) {
    try {
        const { carrierId } = req.params;
        const { weight, length, width, height, isCOD, codAmount, declaredValue } = req.query;

        if (!weight) {
            return res.status(400).json({
                success: false,
                message: "Weight is required",
            });
        }

        const rate = await getCarrierRate(carrierId, {
            weight: parseFloat(weight),
            length: length ? parseFloat(length) : undefined,
            width: width ? parseFloat(width) : undefined,
            height: height ? parseFloat(height) : undefined,
            isCOD: isCOD === "true",
            codAmount: codAmount ? parseFloat(codAmount) : 0,
            declaredValue: declaredValue ? parseFloat(declaredValue) : 0,
        });

        return res.json({
            success: true,
            data: rate,
        });
    } catch (error) {
        console.error("Error getting rate:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to get rate",
            error: error.message,
        });
    }
}

export default {
    compareRates,
    getRate,
};
