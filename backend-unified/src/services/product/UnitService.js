import prisma from "../../utils/prisma.js";

class UnitService {
    /**
     * Get all units available for a company (system units + company units)
     */
    async getUnits(companyId) {
        return await prisma.productUnit.findMany({
            where: {
                OR: [
                    { isSystem: true },
                    { companyId: companyId }
                ],
                isActive: true
            },
            include: {
                baseUnit: {
                    select: { id: true, name: true, abbreviation: true }
                },
                _count: {
                    select: { items: true }
                }
            },
            orderBy: [
                { isSystem: 'desc' },
                { name: 'asc' }
            ]
        });
    }

    /**
     * Create a new unit for a company
     */
    async createUnit(companyId, data, userId = null) {
        const { name, abbreviation, baseUnitId, conversionFactor, description } = data;

        // Check for duplicates within system units or company units
        const existing = await prisma.productUnit.findFirst({
            where: {
                name: { equals: name.trim(), mode: 'insensitive' },
                OR: [
                    { isSystem: true },
                    { companyId: companyId }
                ]
            }
        });

        if (existing) {
            throw new Error(`Unit "${name}" already exists`);
        }

        return await prisma.productUnit.create({
            data: {
                companyId,
                name: name.trim(),
                abbreviation: abbreviation?.trim() || null,
                baseUnitId,
                conversionFactor: conversionFactor ? parseFloat(conversionFactor) : 1,
                description,
                createdById: userId,
                isSystem: false
            }
        });
    }

    /**
     * Update a company unit
     */
    async updateUnit(companyId, unitId, data) {
        const unit = await prisma.productUnit.findFirst({
            where: { id: unitId, companyId }
        });

        if (!unit) {
            throw new Error("Unit not found or access denied");
        }

        if (unit.isSystem) {
            throw new Error("Cannot update system-defined units");
        }

        // Prevent circular reference
        if (data.baseUnitId === unitId) {
            throw new Error("A unit cannot be its own base unit");
        }

        return await prisma.productUnit.update({
            where: { id: unitId },
            data: {
                name: data.name?.trim(),
                abbreviation: data.abbreviation?.trim(),
                baseUnitId: data.baseUnitId,
                conversionFactor: data.conversionFactor !== undefined ? parseFloat(data.conversionFactor) : undefined,
                description: data.description,
                isActive: data.isActive
            }
        });
    }

    /**
     * Delete a company unit
     */
    async deleteUnit(companyId, unitId) {
        const unit = await prisma.productUnit.findFirst({
            where: { id: unitId, companyId },
            include: { _count: { select: { items: true } } }
        });

        if (!unit) {
            throw new Error("Unit not found or access denied");
        }

        if (unit.isSystem) {
            throw new Error("Cannot delete system-defined units");
        }

        if (unit._count.items > 0) {
            throw new Error(`Cannot delete unit as it is used by ${unit._count.items} products`);
        }

        return await prisma.productUnit.delete({
            where: { id: unitId }
        });
    }

    /**
     * Seed initial standard units and migrate existing data
     */
    async seedStandardUnits() {
        const standardUnits = [
            { name: "Pieces", abbreviation: "pcs" },
            { name: "Kilogram", abbreviation: "kg" },
            { name: "Gram", abbreviation: "g" },
            { name: "Ton", abbreviation: "t" },
            { name: "Quintal", abbreviation: "q" },
            { name: "Liter", abbreviation: "l" },
            { name: "Box", abbreviation: "box" },
            { name: "Dozen", abbreviation: "dz" },
            { name: "Hour", abbreviation: "hr" },
            { name: "Meters", abbreviation: "m" }
        ];

        // 1. Seed standard units
        for (const unit of standardUnits) {
            const existing = await prisma.productUnit.findFirst({
                where: { companyId: null, name: unit.name }
            });

            if (!existing) {
                await prisma.productUnit.create({
                    data: {
                        name: unit.name,
                        abbreviation: unit.abbreviation,
                        isSystem: true,
                        companyId: null
                    }
                });
            }
        }

        // 2. Data Migration: Map legacy string-based 'unit' to the new 'unitId'
        const itemsToUpdate = await prisma.item.findMany({
            where: { unitId: null, unit: { not: null, not: "" } },
            select: { id: true, unit: true }
        });

        if (itemsToUpdate.length > 0) {
            const allSystemUnits = await prisma.productUnit.findMany({
                where: { isSystem: true }
            });

            for (const item of itemsToUpdate) {
                const matchedUnit = allSystemUnits.find(u =>
                    u.name.toLowerCase() === item.unit.toLowerCase() ||
                    u.abbreviation?.toLowerCase() === item.unit.toLowerCase()
                );

                if (matchedUnit) {
                    await prisma.item.update({
                        where: { id: item.id },
                        data: { unitId: matchedUnit.id }
                    });
                }
            }
        }
    }
}

export default new UnitService();
