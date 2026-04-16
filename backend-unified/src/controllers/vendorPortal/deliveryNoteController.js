import prisma from "../../utils/prisma.js";
import { createVendorNotification } from "./notificationController.js";

/**
 * Create a delivery note for a purchase order
 */
export const createDeliveryNote = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const {
            deliveryNumber,
            deliveryDate,
            purchaseOrderId,
            deliveredItems,
            notes
        } = req.body;

        // Validate required fields
        if (!deliveryNumber || !deliveryDate || !purchaseOrderId || !deliveredItems) {
            return res.status(400).json({
                success: false,
                message: 'Delivery number, date, PO ID, and delivered items are required'
            });
        }

        // Verify the PO belongs to this vendor
        const po = await prisma.purchaseOrder.findFirst({
            where: {
                id: purchaseOrderId,
                vendorId,
                companyId
            },
            include: {
                items: true
            }
        });

        if (!po) {
            return res.status(404).json({
                success: false,
                message: 'Purchase order not found'
            });
        }

        // Check for duplicate delivery number
        const existingDelivery = await prisma.deliveryNote.findUnique({
            where: {
                companyId_deliveryNumber: {
                    companyId,
                    deliveryNumber
                }
            }
        });

        if (existingDelivery) {
            return res.status(400).json({
                success: false,
                message: 'A delivery note with this number already exists'
            });
        }

        // Parse and validate delivered items
        let parsedItems;
        try {
            parsedItems = typeof deliveredItems === 'string'
                ? JSON.parse(deliveredItems)
                : deliveredItems;
        } catch {
            return res.status(400).json({
                success: false,
                message: 'Invalid delivered items format'
            });
        }

        // Create the delivery note
        const deliveryNote = await prisma.deliveryNote.create({
            data: {
                vendorId,
                companyId,
                deliveryNumber,
                deliveryDate: new Date(deliveryDate),
                purchaseOrderId,
                deliveredItems: parsedItems,
                notes: notes || null,
                status: 'Pending'
            },
            include: {
                purchaseOrder: {
                    select: { poNumber: true }
                }
            }
        });

        res.status(201).json({
            success: true,
            message: 'Delivery note created',
            data: { deliveryNote }
        });
    } catch (error) {
        console.error('Create delivery note error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to create delivery note',
            error: error.message
        });
    }
};

/**
 * Get vendor's delivery notes
 */
const getDeliveryNotes = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { status, purchaseOrderId, page = 1, limit = 20 } = req.query;

        const where = { vendorId, companyId };
        if (status) where.status = status;
        if (purchaseOrderId) where.purchaseOrderId = purchaseOrderId;

        const [deliveryNotes, total] = await Promise.all([
            prisma.deliveryNote.findMany({
                where,
                orderBy: { deliveryDate: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    purchaseOrder: {
                        select: { id: true, poNumber: true, status: true }
                    }
                }
            }),
            prisma.deliveryNote.count({ where })
        ]);

        res.json({
            success: true,
            data: {
                deliveryNotes,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        console.error('Get delivery notes error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch delivery notes',
            error: error.message
        });
    }
};

/**
 * Get delivery note details
 */
const getDeliveryNoteDetails = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { id } = req.params;

        const deliveryNote = await prisma.deliveryNote.findFirst({
            where: {
                id,
                vendorId,
                companyId
            },
            include: {
                purchaseOrder: {
                    select: {
                        id: true,
                        poNumber: true,
                        date: true,
                        totalAmount: true,
                        status: true,
                        items: {
                            select: {
                                id: true,
                                description: true,
                                quantity: true,
                                unitPrice: true,
                                amount: true
                            }
                        }
                    }
                }
            }
        });

        if (!deliveryNote) {
            return res.status(404).json({
                success: false,
                message: 'Delivery note not found'
            });
        }

        res.json({
            success: true,
            data: { deliveryNote }
        });
    } catch (error) {
        console.error('Get delivery note details error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch delivery note details',
            error: error.message
        });
    }
};

/**
 * Update a pending delivery note
 */
const updateDeliveryNote = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { id } = req.params;
        const { deliveredItems, notes } = req.body;

        const deliveryNote = await prisma.deliveryNote.findFirst({
            where: {
                id,
                vendorId,
                companyId,
                status: 'Pending'
            }
        });

        if (!deliveryNote) {
            return res.status(404).json({
                success: false,
                message: 'Delivery note not found or cannot be edited'
            });
        }

        // Parse items if string
        let parsedItems = deliveryNote.deliveredItems;
        if (deliveredItems) {
            try {
                parsedItems = typeof deliveredItems === 'string'
                    ? JSON.parse(deliveredItems)
                    : deliveredItems;
            } catch {
                return res.status(400).json({
                    success: false,
                    message: 'Invalid delivered items format'
                });
            }
        }

        const updated = await prisma.deliveryNote.update({
            where: { id },
            data: {
                deliveredItems: parsedItems,
                notes: notes !== undefined ? notes : deliveryNote.notes
            }
        });

        res.json({
            success: true,
            message: 'Delivery note updated',
            data: { deliveryNote: updated }
        });
    } catch (error) {
        console.error('Update delivery note error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to update delivery note',
            error: error.message
        });
    }
};

/**
 * Delete a pending delivery note
 */
const deleteDeliveryNote = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { id } = req.params;

        const deliveryNote = await prisma.deliveryNote.findFirst({
            where: {
                id,
                vendorId,
                companyId,
                status: 'Pending'
            }
        });

        if (!deliveryNote) {
            return res.status(404).json({
                success: false,
                message: 'Delivery note not found or cannot be deleted'
            });
        }

        await prisma.deliveryNote.delete({
            where: { id }
        });

        res.json({
            success: true,
            message: 'Delivery note deleted'
        });
    } catch (error) {
        console.error('Delete delivery note error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to delete delivery note',
            error: error.message
        });
    }
};

/**
 * Get delivery summary for a PO
 */
const getDeliverySummary = async (req, res) => {
    try {
        const { vendorId, companyId } = req.vendor;
        const { purchaseOrderId } = req.params;

        // Verify PO belongs to vendor
        const po = await prisma.purchaseOrder.findFirst({
            where: {
                id: purchaseOrderId,
                vendorId,
                companyId
            },
            include: {
                items: true
            }
        });

        if (!po) {
            return res.status(404).json({
                success: false,
                message: 'Purchase order not found'
            });
        }

        // Get all delivery notes for this PO
        const deliveryNotes = await prisma.deliveryNote.findMany({
            where: {
                purchaseOrderId,
                vendorId
            },
            orderBy: { deliveryDate: 'asc' }
        });

        // Calculate total delivered quantities
        const totalDelivered = {};
        deliveryNotes.forEach(dn => {
            const items = dn.deliveredItems;
            if (Array.isArray(items)) {
                items.forEach(item => {
                    if (item.itemId) {
                        totalDelivered[item.itemId] = (totalDelivered[item.itemId] || 0) + (item.quantityDelivered || 0);
                    }
                });
            }
        });

        res.json({
            success: true,
            data: {
                purchaseOrder: {
                    id: po.id,
                    poNumber: po.poNumber,
                    items: po.items
                },
                deliveryNotes,
                totalDelivered,
                deliveryCount: deliveryNotes.length
            }
        });
    } catch (error) {
        console.error('Get delivery summary error:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to fetch delivery summary',
            error: error.message
        });
    }
};

export {
    getDeliveryNotes,
    getDeliveryNoteDetails,
    updateDeliveryNote,
    deleteDeliveryNote,
    getDeliverySummary
};
