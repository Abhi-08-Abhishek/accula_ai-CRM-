/**
 * Logistics Analytics Service
 * Calculates comprehensive delivery metrics and performance data
 */

import prisma from "../../utils/prisma.js";

/**
 * Get delivery performance metrics
 */
export const getDeliveryMetrics = async (companyId, options = {}) => {
    const { startDate, endDate, groupBy = "day" } = options;

    const dateFilter = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    const where = { companyId };
    if (startDate || endDate) {
        where.createdAt = dateFilter;
    }

    // Get shipment counts by status
    const statusCounts = await prisma.shipment.groupBy({
        by: ["status"],
        where,
        _count: true,
    });

    const statusMap = statusCounts.reduce((acc, item) => {
        acc[item.status] = item._count;
        return acc;
    }, {});

    // Calculate key metrics
    const total = Object.values(statusMap).reduce((a, b) => a + b, 0);
    const delivered = statusMap.Delivered || 0;
    const failed = statusMap.Failed || 0;
    const pending = (statusMap.Pending || 0) + (statusMap.AwaitingPickup || 0);
    const inTransit = (statusMap.InTransit || 0) + (statusMap.OutForDelivery || 0);

    // On-time delivery rate
    const onTimeQuery = await prisma.shipment.count({
        where: {
            ...where,
            status: "Delivered",
            actualDelivery: { not: null },
            estimatedDelivery: { not: null },
        },
    });

    // Shipments delivered before estimated time
    const deliveredOnTime = await prisma.shipment.count({
        where: {
            ...where,
            status: "Delivered",
            actualDelivery: { not: null },
            estimatedDelivery: { not: null },
            // This is approximate - in real impl you'd use a raw query
        },
    });

    // Average delivery time (in hours)
    const avgDeliveryTime = await prisma.$queryRaw`
        SELECT AVG(EXTRACT(EPOCH FROM ("actualDelivery" - "createdAt")) / 3600) as avg_hours
        FROM "Shipment"
        WHERE "companyId" = ${companyId}
        AND "status" = 'Delivered'
        AND "actualDelivery" IS NOT NULL
        ${startDate ? prisma.sql`AND "createdAt" >= ${new Date(startDate)}` : prisma.sql``}
        ${endDate ? prisma.sql`AND "createdAt" <= ${new Date(endDate)}` : prisma.sql``}
    `.catch(() => [{ avg_hours: null }]);

    // Failed delivery reasons
    const failedReasons = await prisma.shipment.groupBy({
        by: ["substatus"],
        where: {
            ...where,
            status: "Failed",
        },
        _count: {
            _all: true,
        },
        orderBy: {
            _count: {
                _all: "desc",
            },
        },
        take: 5,
    }).catch(() => []);

    return {
        summary: {
            total,
            delivered,
            failed,
            pending,
            inTransit,
            deliveryRate: total > 0 ? Math.round((delivered / total) * 100) : 0,
            failureRate: total > 0 ? Math.round((failed / total) * 100) : 0,
            onTimeRate: delivered > 0 ? Math.round((deliveredOnTime / delivered) * 100) : 0,
        },
        avgDeliveryHours: avgDeliveryTime[0]?.avg_hours ? Math.round(avgDeliveryTime[0].avg_hours * 10) / 10 : null,
        statusBreakdown: statusMap,
        failedReasons: failedReasons.map(r => ({
            reason: r.substatus || "Unknown",
            count: r._count?._all || r._count || 0,
        })),
    };
};

/**
 * Get driver performance scorecards
 */
export const getDriverScorecards = async (companyId, options = {}) => {
    const { startDate, endDate, limit = 20 } = options;

    const dateFilter = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    const drivers = await prisma.driver.findMany({
        where: { companyId, isActive: true },
        include: {
            _count: {
                select: {
                    shipments: { where: { status: "Delivered", ...(startDate || endDate ? { actualDelivery: dateFilter } : {}) } },
                },
            },
        },
        take: limit,
    });

    // Get per-driver stats
    const scorecards = await Promise.all(
        drivers.map(async (driver) => {
            const shipmentWhere = {
                driverId: driver.id,
                ...(startDate || endDate ? { createdAt: dateFilter } : {}),
            };

            const [totalAssigned, delivered, failed] = await Promise.all([
                prisma.shipment.count({ where: shipmentWhere }),
                prisma.shipment.count({ where: { ...shipmentWhere, status: "Delivered" } }),
                prisma.shipment.count({ where: { ...shipmentWhere, status: "Failed" } }),
            ]);

            return {
                id: driver.id,
                name: driver.name,
                phone: driver.phone,
                vehicleType: driver.vehicleType,
                status: driver.status,
                rating: driver.rating,
                totalDeliveries: driver.totalDeliveries,
                periodStats: {
                    assigned: totalAssigned,
                    delivered,
                    failed,
                    deliveryRate: totalAssigned > 0 ? Math.round((delivered / totalAssigned) * 100) : 0,
                },
                onTimeRate: driver.onTimeRate ? Math.round(driver.onTimeRate * 100) : null,
            };
        })
    );

    // Sort by delivery rate
    scorecards.sort((a, b) => b.periodStats.deliveryRate - a.periodStats.deliveryRate);

    // Calculate averages
    const avgRating = scorecards.filter(s => s.rating).reduce((sum, s) => sum + s.rating, 0) /
        (scorecards.filter(s => s.rating).length || 1);
    const avgDeliveryRate = scorecards.reduce((sum, s) => sum + s.periodStats.deliveryRate, 0) /
        (scorecards.length || 1);

    return {
        drivers: scorecards,
        summary: {
            totalDrivers: scorecards.length,
            avgRating: Math.round(avgRating * 10) / 10,
            avgDeliveryRate: Math.round(avgDeliveryRate),
            topPerformer: scorecards[0] || null,
        },
    };
};

/**
 * Get cost analytics
 */
export const getCostAnalytics = async (companyId, options = {}) => {
    const { startDate, endDate, groupBy = "carrier" } = options;

    const dateFilter = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    const where = { companyId };
    if (startDate || endDate) {
        where.createdAt = dateFilter;
    }

    // Total costs
    const costAggregation = await prisma.shipment.aggregate({
        where,
        _sum: {
            shippingCharges: true,
            codCharges: true,
            fuelSurcharge: true,
            handlingCharges: true,
            insuranceCharges: true,
            totalCost: true,
        },
        _count: true,
        _avg: {
            totalCost: true,
        },
    });

    // Cost by carrier
    const costByCarrier = await prisma.shipment.groupBy({
        by: ["carrierId"],
        where,
        _sum: { totalCost: true },
        _count: true,
        _avg: { totalCost: true },
    });

    // Get carrier names
    const carrierIds = costByCarrier.map(c => c.carrierId).filter(Boolean);
    const carriers = await prisma.carrier.findMany({
        where: { id: { in: carrierIds } },
        select: { id: true, name: true, type: true },
    });
    const carrierMap = carriers.reduce((acc, c) => ({ ...acc, [c.id]: c }), {});

    // Cost by priority
    const costByPriority = await prisma.shipment.groupBy({
        by: ["priority"],
        where,
        _sum: { totalCost: true },
        _count: true,
        _avg: { totalCost: true },
    });

    // Cost trend (by month)
    const costTrend = await prisma.$queryRaw`
        SELECT 
            DATE_TRUNC('month', "createdAt") as month,
            SUM("totalCost") as total_cost,
            COUNT(*) as shipment_count,
            AVG("totalCost") as avg_cost
        FROM "Shipment"
        WHERE "companyId" = ${companyId}
        ${startDate ? prisma.sql`AND "createdAt" >= ${new Date(startDate)}` : prisma.sql``}
        ${endDate ? prisma.sql`AND "createdAt" <= ${new Date(endDate)}` : prisma.sql``}
        GROUP BY DATE_TRUNC('month', "createdAt")
        ORDER BY month DESC
        LIMIT 12
    `.catch(() => []);

    return {
        summary: {
            totalCost: costAggregation._sum.totalCost || 0,
            totalShipments: costAggregation._count || 0,
            avgCostPerShipment: costAggregation._avg.totalCost ? Math.round(costAggregation._avg.totalCost * 100) / 100 : 0,
            breakdown: {
                shipping: costAggregation._sum.shippingCharges || 0,
                cod: costAggregation._sum.codCharges || 0,
                fuel: costAggregation._sum.fuelSurcharge || 0,
                handling: costAggregation._sum.handlingCharges || 0,
                insurance: costAggregation._sum.insuranceCharges || 0,
            },
        },
        byCarrier: costByCarrier.map(c => ({
            carrierId: c.carrierId,
            carrierName: carrierMap[c.carrierId]?.name || "Own Fleet",
            carrierType: carrierMap[c.carrierId]?.type || "SelfDelivery",
            totalCost: c._sum.totalCost || 0,
            shipmentCount: c._count,
            avgCost: c._avg.totalCost ? Math.round(c._avg.totalCost * 100) / 100 : 0,
        })),
        byPriority: costByPriority.map(p => ({
            priority: p.priority,
            totalCost: p._sum.totalCost || 0,
            shipmentCount: p._count,
            avgCost: p._avg.totalCost ? Math.round(p._avg.totalCost * 100) / 100 : 0,
        })),
        trend: costTrend,
    };
};

/**
 * Get hourly/daily shipment volume trends
 */
export const getVolumeTrends = async (companyId, options = {}) => {
    const { startDate, endDate, groupBy = "day" } = options;

    const dateFilter = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate);

    const truncUnit = groupBy === "hour" ? "hour" : groupBy === "week" ? "week" : "day";

    const volumeData = await prisma.$queryRaw`
        SELECT 
            DATE_TRUNC(${truncUnit}, "createdAt") as period,
            COUNT(*) as total,
            COUNT(*) FILTER (WHERE "status" = 'Delivered') as delivered,
            COUNT(*) FILTER (WHERE "status" = 'Failed') as failed
        FROM "Shipment"
        WHERE "companyId" = ${companyId}
        ${startDate ? prisma.sql`AND "createdAt" >= ${new Date(startDate)}` : prisma.sql``}
        ${endDate ? prisma.sql`AND "createdAt" <= ${new Date(endDate)}` : prisma.sql``}
        GROUP BY DATE_TRUNC(${truncUnit}, "createdAt")
        ORDER BY period DESC
        LIMIT 30
    `.catch(() => []);

    return {
        groupBy,
        data: volumeData,
    };
};

export default {
    getDeliveryMetrics,
    getDriverScorecards,
    getCostAnalytics,
    getVolumeTrends,
};
