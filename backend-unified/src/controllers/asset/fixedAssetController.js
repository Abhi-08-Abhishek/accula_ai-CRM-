import prisma from "../../utils/prisma.js";

// ============================================
// FIXED ASSET CRUD
// ============================================

/**
 * Get all fixed assets for company
 */
export const getAllAssets = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { status, category } = req.query;

        const where = { companyId };
        if (status) where.status = status;
        if (category) where.category = category;

        const assets = await prisma.fixedAsset.findMany({
            where,
            include: {
                _count: { select: { depreciationEntries: true } }
            },
            orderBy: { createdAt: 'desc' }
        });

        // Calculate summary
        const summary = {
            totalAssets: assets.length,
            totalCost: assets.reduce((sum, a) => sum + a.purchasePrice, 0),
            totalBookValue: assets.reduce((sum, a) => sum + a.bookValue, 0),
            totalDepreciation: assets.reduce((sum, a) => sum + a.accumulatedDepreciation, 0),
            byStatus: {},
            byCategory: {}
        };

        assets.forEach(asset => {
            summary.byStatus[asset.status] = (summary.byStatus[asset.status] || 0) + 1;
            if (asset.category) {
                summary.byCategory[asset.category] = (summary.byCategory[asset.category] || 0) + 1;
            }
        });

        res.json({ success: true, data: assets, summary });
    } catch (err) {
        console.error("Get assets error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get asset by ID with depreciation history
 */
export const getAssetById = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const asset = await prisma.fixedAsset.findFirst({
            where: { id, companyId },
            include: {
                depreciationEntries: {
                    orderBy: [{ year: 'desc' }, { month: 'desc' }]
                }
            }
        });

        if (!asset) {
            return res.status(404).json({ success: false, message: "Asset not found" });
        }

        res.json({ success: true, data: asset });
    } catch (err) {
        console.error("Get asset error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Create a new fixed asset
 */
export const createAsset = async (req, res) => {
    try {
        const { companyId, userId } = req.context;
        const {
            name, code, description, category, location, serialNumber,
            purchaseDate, purchasePrice, vendorName, invoiceNumber,
            depreciationMethod, usefulLifeYears, salvageValue, depreciationRate
        } = req.body;

        if (!name || !purchaseDate || !purchasePrice) {
            return res.status(400).json({
                success: false,
                message: "Name, purchase date, and purchase price are required"
            });
        }

        // Generate asset code if not provided
        const assetCode = code || `FA-${Date.now().toString(36).toUpperCase()}`;

        const asset = await prisma.fixedAsset.create({
            data: {
                companyId,
                name,
                code: assetCode,
                description,
                category,
                location,
                serialNumber,
                purchaseDate: new Date(purchaseDate),
                purchasePrice,
                vendorName,
                invoiceNumber,
                depreciationMethod: depreciationMethod || 'StraightLine',
                usefulLifeYears: usefulLifeYears || 5,
                salvageValue: salvageValue || 0,
                depreciationRate,
                bookValue: purchasePrice, // Initial book value = purchase price
                createdById: userId
            }
        });

        res.status(201).json({ success: true, data: asset });
    } catch (err) {
        if (err.code === 'P2002') {
            return res.status(400).json({ success: false, message: "Asset code already exists" });
        }
        console.error("Create asset error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Update a fixed asset
 */
export const updateAsset = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const {
            name, code, description, category, location, serialNumber,
            purchaseDate, vendorName, invoiceNumber, status,
            depreciationMethod, usefulLifeYears, salvageValue, depreciationRate
        } = req.body;

        const asset = await prisma.fixedAsset.update({
            where: { id, companyId },
            data: {
                name,
                code,
                description,
                category,
                location,
                serialNumber,
                purchaseDate: purchaseDate ? new Date(purchaseDate) : undefined,
                vendorName,
                invoiceNumber,
                status,
                depreciationMethod,
                usefulLifeYears,
                salvageValue,
                depreciationRate
            }
        });

        res.json({ success: true, data: asset });
    } catch (err) {
        console.error("Update asset error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Delete a fixed asset
 */
export const deleteAsset = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        await prisma.fixedAsset.delete({ where: { id, companyId } });
        res.json({ success: true, message: "Asset deleted" });
    } catch (err) {
        console.error("Delete asset error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============================================
// DEPRECIATION CALCULATIONS
// ============================================

/**
 * Calculate depreciation for a single asset
 */
const calculateDepreciation = (asset, year, month) => {
    const { purchasePrice, salvageValue, usefulLifeYears, depreciationMethod, depreciationRate } = asset;
    const depreciableAmount = purchasePrice - salvageValue;
    const monthlyLife = usefulLifeYears * 12;

    switch (depreciationMethod) {
        case 'StraightLine':
            // Equal amount each month
            return depreciableAmount / monthlyLife;

        case 'ReducingBalance':
            // Annual rate applied to book value, divided by 12
            const rate = depreciationRate || (1 / usefulLifeYears);
            return (asset.bookValue * rate) / 12;

        case 'SumOfYearsDigits':
            // Accelerated depreciation
            const totalDigits = (usefulLifeYears * (usefulLifeYears + 1)) / 2;
            const purchaseYear = new Date(asset.purchaseDate).getFullYear();
            const yearsRemaining = usefulLifeYears - (year - purchaseYear);
            const yearFraction = yearsRemaining / totalDigits;
            return (depreciableAmount * yearFraction) / 12;

        default:
            return depreciableAmount / monthlyLife;
    }
};

/**
 * Run depreciation for a single asset (current month)
 */
export const runDepreciationForAsset = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { year, month } = req.body;

        const asset = await prisma.fixedAsset.findFirst({
            where: { id, companyId }
        });

        if (!asset) {
            return res.status(404).json({ success: false, message: "Asset not found" });
        }

        if (asset.status === 'Disposed' || asset.status === 'FullyDepreciated') {
            return res.status(400).json({
                success: false,
                message: `Cannot depreciate asset with status: ${asset.status}`
            });
        }

        // Check if remaining book value
        if (asset.bookValue <= asset.salvageValue) {
            await prisma.fixedAsset.update({
                where: { id },
                data: { status: 'FullyDepreciated' }
            });
            return res.status(400).json({
                success: false,
                message: "Asset is fully depreciated"
            });
        }

        const currentYear = year || new Date().getFullYear();
        const currentMonth = month || new Date().getMonth() + 1;

        // Check if already depreciated this month
        const existing = await prisma.assetDepreciation.findUnique({
            where: { assetId_year_month: { assetId: id, year: currentYear, month: currentMonth } }
        });

        if (existing) {
            return res.status(400).json({
                success: false,
                message: `Depreciation already recorded for ${currentYear}-${currentMonth}`
            });
        }

        // Calculate depreciation
        let depreciationAmount = calculateDepreciation(asset, currentYear, currentMonth);

        // Don't depreciate below salvage value
        const maxDepreciation = asset.bookValue - asset.salvageValue;
        depreciationAmount = Math.min(depreciationAmount, maxDepreciation);

        const previousBookValue = asset.bookValue;
        const newBookValue = previousBookValue - depreciationAmount;
        const newAccumulatedDepreciation = asset.accumulatedDepreciation + depreciationAmount;

        // Create depreciation entry and update asset
        const [entry, updatedAsset] = await prisma.$transaction([
            prisma.assetDepreciation.create({
                data: {
                    assetId: id,
                    year: currentYear,
                    month: currentMonth,
                    periodStart: new Date(currentYear, currentMonth - 1, 1),
                    periodEnd: new Date(currentYear, currentMonth, 0),
                    depreciationAmount,
                    previousBookValue,
                    newBookValue
                }
            }),
            prisma.fixedAsset.update({
                where: { id },
                data: {
                    bookValue: newBookValue,
                    accumulatedDepreciation: newAccumulatedDepreciation,
                    lastDepreciationDate: new Date(),
                    status: newBookValue <= asset.salvageValue ? 'FullyDepreciated' : 'Active'
                }
            })
        ]);

        res.json({
            success: true,
            data: entry,
            asset: updatedAsset,
            message: `Depreciation of ₹${depreciationAmount.toFixed(2)} recorded`
        });
    } catch (err) {
        console.error("Run depreciation error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Run monthly depreciation for all active assets
 */
export const runMonthlyDepreciation = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { year, month } = req.body;

        const currentYear = year || new Date().getFullYear();
        const currentMonth = month || new Date().getMonth() + 1;

        // Get all active assets
        const assets = await prisma.fixedAsset.findMany({
            where: {
                companyId,
                status: { in: ['Active', 'Inactive', 'UnderMaintenance'] }
            }
        });

        const results = {
            processed: 0,
            skipped: 0,
            totalDepreciation: 0,
            errors: []
        };

        for (const asset of assets) {
            try {
                // Skip if already depreciated
                const existing = await prisma.assetDepreciation.findUnique({
                    where: { assetId_year_month: { assetId: asset.id, year: currentYear, month: currentMonth } }
                });

                if (existing) {
                    results.skipped++;
                    continue;
                }

                // Skip if fully depreciated
                if (asset.bookValue <= asset.salvageValue) {
                    results.skipped++;
                    continue;
                }

                let depreciationAmount = calculateDepreciation(asset, currentYear, currentMonth);
                const maxDepreciation = asset.bookValue - asset.salvageValue;
                depreciationAmount = Math.min(depreciationAmount, maxDepreciation);

                const previousBookValue = asset.bookValue;
                const newBookValue = previousBookValue - depreciationAmount;

                await prisma.$transaction([
                    prisma.assetDepreciation.create({
                        data: {
                            assetId: asset.id,
                            year: currentYear,
                            month: currentMonth,
                            periodStart: new Date(currentYear, currentMonth - 1, 1),
                            periodEnd: new Date(currentYear, currentMonth, 0),
                            depreciationAmount,
                            previousBookValue,
                            newBookValue
                        }
                    }),
                    prisma.fixedAsset.update({
                        where: { id: asset.id },
                        data: {
                            bookValue: newBookValue,
                            accumulatedDepreciation: asset.accumulatedDepreciation + depreciationAmount,
                            lastDepreciationDate: new Date(),
                            status: newBookValue <= asset.salvageValue ? 'FullyDepreciated' : asset.status
                        }
                    })
                ]);

                results.processed++;
                results.totalDepreciation += depreciationAmount;
            } catch (err) {
                results.errors.push({ assetId: asset.id, name: asset.name, error: err.message });
            }
        }

        res.json({
            success: true,
            period: `${currentYear}-${String(currentMonth).padStart(2, '0')}`,
            results,
            message: `Processed ${results.processed} assets, skipped ${results.skipped}, total depreciation: ₹${results.totalDepreciation.toFixed(2)}`
        });
    } catch (err) {
        console.error("Monthly depreciation error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============================================
// ASSET DISPOSAL
// ============================================

/**
 * Dispose of an asset (sell or write off)
 */
export const disposeAsset = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;
        const { disposalPrice, disposalReason, disposalDate } = req.body;

        const asset = await prisma.fixedAsset.findFirst({
            where: { id, companyId }
        });

        if (!asset) {
            return res.status(404).json({ success: false, message: "Asset not found" });
        }

        if (asset.status === 'Disposed') {
            return res.status(400).json({ success: false, message: "Asset already disposed" });
        }

        // Calculate gain/loss on disposal
        const salePrice = disposalPrice || 0;
        const gainLoss = salePrice - asset.bookValue;

        const updatedAsset = await prisma.fixedAsset.update({
            where: { id },
            data: {
                status: 'Disposed',
                disposedAt: disposalDate ? new Date(disposalDate) : new Date(),
                disposalPrice: salePrice,
                disposalReason,
                gainLossOnDisposal: gainLoss,
                bookValue: 0
            }
        });

        res.json({
            success: true,
            data: updatedAsset,
            gainLoss,
            message: `Asset disposed. ${gainLoss >= 0 ? 'Gain' : 'Loss'}: ₹${Math.abs(gainLoss).toFixed(2)}`
        });
    } catch (err) {
        console.error("Dispose asset error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

// ============================================
// DEPRECIATION SCHEDULE & REPORTS
// ============================================

/**
 * Get depreciation schedule for an asset
 */
export const getDepreciationSchedule = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { id } = req.params;

        const asset = await prisma.fixedAsset.findFirst({
            where: { id, companyId }
        });

        if (!asset) {
            return res.status(404).json({ success: false, message: "Asset not found" });
        }

        // Generate projected schedule
        const schedule = [];
        const monthlyDepreciation = calculateDepreciation(asset, new Date().getFullYear(), new Date().getMonth() + 1);
        const totalMonths = asset.usefulLifeYears * 12;

        let bookValue = asset.purchasePrice;
        const purchaseDate = new Date(asset.purchaseDate);

        for (let i = 0; i < totalMonths && bookValue > asset.salvageValue; i++) {
            const periodDate = new Date(purchaseDate);
            periodDate.setMonth(periodDate.getMonth() + i);

            let depreciation = calculateDepreciation({ ...asset, bookValue }, periodDate.getFullYear(), periodDate.getMonth() + 1);
            depreciation = Math.min(depreciation, bookValue - asset.salvageValue);

            const previousValue = bookValue;
            bookValue -= depreciation;

            schedule.push({
                period: i + 1,
                year: periodDate.getFullYear(),
                month: periodDate.getMonth() + 1,
                depreciation: depreciation,
                accumulatedDepreciation: asset.purchasePrice - bookValue,
                bookValue: Math.max(bookValue, asset.salvageValue)
            });
        }

        res.json({ success: true, asset, schedule });
    } catch (err) {
        console.error("Depreciation schedule error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * Get fixed asset register report
 */
export const getAssetRegister = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { asOfDate, category, status } = req.query;

        const where = { companyId };
        if (category) where.category = category;
        if (status) where.status = status;

        const assets = await prisma.fixedAsset.findMany({
            where,
            orderBy: [{ category: 'asc' }, { name: 'asc' }]
        });

        // Group by category
        const byCategory = {};
        let totalCost = 0;
        let totalDepreciation = 0;
        let totalBookValue = 0;

        assets.forEach(asset => {
            const cat = asset.category || 'Uncategorized';
            if (!byCategory[cat]) {
                byCategory[cat] = { assets: [], totalCost: 0, totalDepreciation: 0, totalBookValue: 0 };
            }
            byCategory[cat].assets.push(asset);
            byCategory[cat].totalCost += asset.purchasePrice;
            byCategory[cat].totalDepreciation += asset.accumulatedDepreciation;
            byCategory[cat].totalBookValue += asset.bookValue;

            totalCost += asset.purchasePrice;
            totalDepreciation += asset.accumulatedDepreciation;
            totalBookValue += asset.bookValue;
        });

        res.json({
            success: true,
            reportType: 'Fixed Asset Register',
            generatedAt: new Date(),
            byCategory,
            summary: {
                totalAssets: assets.length,
                totalCost,
                totalDepreciation,
                totalBookValue
            }
        });
    } catch (err) {
        console.error("Asset register error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    getAllAssets,
    getAssetById,
    createAsset,
    updateAsset,
    deleteAsset,
    runDepreciationForAsset,
    runMonthlyDepreciation,
    disposeAsset,
    getDepreciationSchedule,
    getAssetRegister
};
