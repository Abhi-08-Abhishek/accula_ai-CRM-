import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { getPresignedUrl } from "../../common/services/s3Service.js";
import { autoScheduleInvoiceReminders } from "../../services/reminder/autoScheduleService.js";
import tcsService from "../../services/tax/tcsService.js";

const logger = createLogger("recurring-invoice-controller");

// ============================================
// RECURRING INVOICE CONTROLLER
// ============================================

/**
 * Get all recurring invoices for the company
 */
export const getAllRecurringInvoices = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { status, customerId } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "No active company" });
        }

        const where = { companyId };
        if (status) where.status = status;
        if (customerId) where.customerId = customerId;

        const recurringInvoices = await prisma.recurringInvoice.findMany({
            where,
            include: {
                customer: { select: { id: true, name: true, email: true } },
                items: { include: { item: { select: { id: true, title: true } } } },
                _count: { select: { generatedInvoices: true } }
            },
            orderBy: { nextGenerateAt: 'asc' }
        });

        res.json({ success: true, recurringInvoices });
    } catch (err) {
        console.error("getAllRecurringInvoices error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


/**
 * Get a single recurring invoice by ID
 */
export const getRecurringInvoiceById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const recurringInvoice = await prisma.recurringInvoice.findFirst({
            where: { id, companyId },
            include: {
                customer: true,
                items: { include: { item: true } },
                generatedInvoices: {
                    orderBy: { createdAt: 'desc' },
                    take: 10,
                    select: {
                        id: true,
                        invoiceNumber: true,
                        issueDate: true,
                        totalAmount: true,
                        status: true
                    }
                }
            }
        });

        if (!recurringInvoice) {
            return res.status(404).json({ success: false, message: "Recurring invoice not found" });
        }

        // Pre-sign generated invoice PDFs
        if (recurringInvoice.generatedInvoices && recurringInvoice.generatedInvoices.length > 0) {
            for (const inv of recurringInvoice.generatedInvoices) {
                if (inv.pdfUrl) {
                    inv.pdfUrl = await getPresignedUrl(inv.pdfUrl);
                }
            }
        }

        res.json({ success: true, recurringInvoice });
    } catch (err) {
        console.error("getRecurringInvoiceById error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


/**
 * Create a new recurring invoice profile
 */
export const createRecurringInvoice = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const {
            customerId,
            profileName,
            frequency,
            intervalCount,
            startDate,
            endDate,
            paymentTermsDays,
            maxOccurrences,
            notes,
            items,
            // ===== Transport Details =====
            vehicleNumber,
            driverName,
            driverLicense,
            driverMobile,
            truckOwner,
            engineNumber,
            chassisNumber,
            transporterName,
            transporterPhone,
            biltyNumber,
            saleOrderNumber,
            reverseCharge,
            salesPersonName,
            // ===== Shipping Address =====
            shippingName,
            shippingAddress,
            shippingCity,
            shippingState,
            shippingPincode,
            shippingGstin,
            shippingPhone,
        } = req.body;

        if (!companyId || !customerId || !profileName || !startDate || !items?.length) {
            return res.status(400).json({
                success: false,
                message: "Customer, profile name, start date, and items are required"
            });
        }

        // Verify customer exists
        const customer = await prisma.customer.findFirst({
            where: { id: customerId, companyId }
        });
        if (!customer) {
            return res.status(404).json({ success: false, message: "Customer not found" });
        }

        // Calculate totals
        let subTotal = 0;
        let totalDiscount = 0;
        let totalCGST = 0;
        let totalSGST = 0;
        let totalIGST = 0;

        const processedItems = items.map(item => {
            const qty = item.quantity || 1;
            const rate = item.rate || 0;
            const discount = Number(item.discount || 0);
            const itemBaseTotal = qty * rate;
            const taxableAmount = itemBaseTotal - discount;

            subTotal += itemBaseTotal;
            totalDiscount += discount;

            const gstRate = item.gstRate ?? 18;
            const gstAmount = taxableAmount * (gstRate / 100);

            // Assume CGST/SGST split for now
            totalCGST += gstAmount / 2;
            totalSGST += gstAmount / 2;

            return {
                itemId: item.itemId || null,
                title: item.title,
                description: item.description || '',
                quantity: qty,
                rate: rate,
                gstRate: gstRate,
                total: taxableAmount, // Total after discount, before GST
                hsnCode: item.hsnCode || null,
                unit: item.unit || null,
                packagingQty: item.packagingQty || null,
                packagingUnit: item.packagingUnit || null,
                discount: discount
            };
        });

        const totalGST = totalCGST + totalSGST + totalIGST;
        const baseTotalAmount = subTotal - totalDiscount + totalGST;

        // TCS Calculation for Recurring Profile
        let tcsAmount = 0;
        let tcsSectionUsed = null;
        let tcsRateUsed = 0;

        if (customer?.tcsApplicable && customer?.tcsSection) {
            const now = startDate ? new Date(startDate) : new Date();
            const startOfFY = now.getMonth() >= 3
                ? new Date(now.getFullYear(), 3, 1)
                : new Date(now.getFullYear() - 1, 3, 1);

            const aggregateData = await prisma.invoice.aggregate({
                where: {
                    customerId: customerId,
                    companyId,
                    issueDate: { gte: startOfFY },
                    status: { notIn: ['draft'] }
                },
                _sum: { totalAmount: true }
            });
            const annualAggregate = aggregateData._sum.totalAmount || 0;

            const tcsResult = tcsService.calculateTCS({
                amount: baseTotalAmount,
                tcsSection: customer.tcsSection,
                tcsRate: customer.tcsRate,
                hasPan: !!customer.pan,
                annualAggregate
            });

            tcsAmount = tcsResult.tcsAmount;
            tcsSectionUsed = tcsResult.tcsSection;
            tcsRateUsed = tcsResult.tcsRate;
        }

        const finalTotalAmount = baseTotalAmount + tcsAmount;

        // Calculate next generation date
        const nextGenerateAt = new Date(startDate);

        const recurringInvoice = await prisma.recurringInvoice.create({
            data: {
                companyId,
                customerId,
                profileName,
                frequency: frequency || 'Monthly',
                intervalCount: intervalCount || 1,
                startDate: new Date(startDate),
                endDate: endDate ? new Date(endDate) : null,
                nextGenerateAt,
                paymentTermsDays: paymentTermsDays || 30,
                maxOccurrences: maxOccurrences || null,
                notes,
                subTotal,
                cgst: totalCGST,
                sgst: totalSGST,
                igst: totalIGST,
                totalGST,
                totalAmount: finalTotalAmount,
                tcsAmount,
                tcsSection: tcsSectionUsed,
                tcsRate: tcsRateUsed,
                status: 'Active',
                // ===== Transport Details =====
                vehicleNumber,
                driverName,
                driverLicense,
                driverMobile,
                truckOwner,
                engineNumber,
                chassisNumber,
                transporterName,
                transporterPhone,
                biltyNumber,
                saleOrderNumber,
                reverseCharge: reverseCharge || false,
                salesPersonName,
                // ===== Shipping Address =====
                shippingName,
                shippingAddress,
                shippingCity,
                shippingState,
                shippingPincode,
                shippingGstin,
                shippingPhone,
                items: {
                    create: processedItems
                }
            },
            include: {
                customer: { select: { id: true, name: true, email: true } },
                items: true
            }
        });

        res.status(201).json({
            success: true,
            message: "Recurring invoice profile created",
            recurringInvoice
        });
    } catch (err) {
        console.error("createRecurringInvoice error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


/**
 * Update a recurring invoice profile
 */
export const updateRecurringInvoice = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const {
            profileName,
            frequency,
            intervalCount,
            endDate,
            paymentTermsDays,
            maxOccurrences,
            notes,
            status,
            // ===== Transport Details =====
            vehicleNumber,
            driverName,
            driverLicense,
            driverMobile,
            truckOwner,
            engineNumber,
            chassisNumber,
            transporterName,
            transporterPhone,
            biltyNumber,
            saleOrderNumber,
            reverseCharge,
            salesPersonName,
            // ===== Shipping Address =====
            shippingName,
            shippingAddress,
            shippingCity,
            shippingState,
            shippingPincode,
            shippingGstin,
            shippingPhone,
        } = req.body;

        const existing = await prisma.recurringInvoice.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Recurring invoice not found" });
        }

        const updateData = {};
        if (profileName !== undefined) updateData.profileName = profileName;
        if (frequency !== undefined) updateData.frequency = frequency;
        if (intervalCount !== undefined) updateData.intervalCount = intervalCount;
        if (endDate !== undefined) updateData.endDate = endDate ? new Date(endDate) : null;
        if (paymentTermsDays !== undefined) updateData.paymentTermsDays = paymentTermsDays;
        if (maxOccurrences !== undefined) updateData.maxOccurrences = maxOccurrences;
        if (notes !== undefined) updateData.notes = notes;
        if (status !== undefined) updateData.status = status;

        // ===== Transport Details =====
        if (vehicleNumber !== undefined) updateData.vehicleNumber = vehicleNumber;
        if (driverName !== undefined) updateData.driverName = driverName;
        if (driverLicense !== undefined) updateData.driverLicense = driverLicense;
        if (driverMobile !== undefined) updateData.driverMobile = driverMobile;
        if (truckOwner !== undefined) updateData.truckOwner = truckOwner;
        if (engineNumber !== undefined) updateData.engineNumber = engineNumber;
        if (chassisNumber !== undefined) updateData.chassisNumber = chassisNumber;
        if (transporterName !== undefined) updateData.transporterName = transporterName;
        if (transporterPhone !== undefined) updateData.transporterPhone = transporterPhone;
        if (biltyNumber !== undefined) updateData.biltyNumber = biltyNumber;
        if (saleOrderNumber !== undefined) updateData.saleOrderNumber = saleOrderNumber;
        if (reverseCharge !== undefined) updateData.reverseCharge = reverseCharge;
        if (salesPersonName !== undefined) updateData.salesPersonName = salesPersonName;

        // ===== Shipping Address =====
        if (shippingName !== undefined) updateData.shippingName = shippingName;
        if (shippingAddress !== undefined) updateData.shippingAddress = shippingAddress;
        if (shippingCity !== undefined) updateData.shippingCity = shippingCity;
        if (shippingState !== undefined) updateData.shippingState = shippingState;
        if (shippingPincode !== undefined) updateData.shippingPincode = shippingPincode;
        if (shippingGstin !== undefined) updateData.shippingGstin = shippingGstin;
        if (shippingPhone !== undefined) updateData.shippingPhone = shippingPhone;

        const recurringInvoice = await prisma.recurringInvoice.update({
            where: { id },
            data: updateData,
            include: {
                customer: { select: { id: true, name: true } },
                items: true
            }
        });

        res.json({ success: true, message: "Updated successfully", recurringInvoice });
    } catch (err) {
        console.error("updateRecurringInvoice error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


/**
 * Delete a recurring invoice profile
 */
export const deleteRecurringInvoice = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.recurringInvoice.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Recurring invoice not found" });
        }

        await prisma.recurringInvoice.delete({ where: { id } });

        res.json({ success: true, message: "Recurring invoice deleted" });
    } catch (err) {
        console.error("deleteRecurringInvoice error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


/**
 * Pause/Resume a recurring invoice
 */
export const toggleRecurringStatus = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { action } = req.body; // 'pause' or 'resume'

        const existing = await prisma.recurringInvoice.findFirst({
            where: { id, companyId }
        });

        if (!existing) {
            return res.status(404).json({ success: false, message: "Recurring invoice not found" });
        }

        const newStatus = action === 'pause' ? 'Paused' : 'Active';

        const recurringInvoice = await prisma.recurringInvoice.update({
            where: { id },
            data: { status: newStatus }
        });

        res.json({
            success: true,
            message: `Recurring invoice ${action === 'pause' ? 'paused' : 'resumed'}`,
            recurringInvoice
        });
    } catch (err) {
        console.error("toggleRecurringStatus error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


/**
 * Manually generate an invoice from recurring profile
 */
export const generateInvoiceNow = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const { id } = req.params;

        const recurring = await prisma.recurringInvoice.findFirst({
            where: { id, companyId },
            include: {
                customer: true,
                items: { include: { item: true } }
            }
        });

        if (!recurring) {
            return res.status(404).json({ success: false, message: "Recurring invoice not found" });
        }

        // Generate invoice
        const invoice = await generateInvoiceFromRecurring(recurring, companyId);

        // Pre-sign PDF URL
        if (invoice.pdfUrl) {
            invoice.pdfUrl = await getPresignedUrl(invoice.pdfUrl);
        }

        res.json({
            success: true,
            message: "Invoice generated successfully",
            invoice
        });
    } catch (err) {
        console.error("generateInvoiceNow error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};


/**
 * Helper function to generate invoice from recurring profile
 */
export const generateInvoiceFromRecurring = async (recurring, companyId) => {
    // Get next invoice number
    const company = await prisma.company.findUnique({
        where: { id: companyId }
    });

    const nextNumber = (company.lastInvoiceNumber || 0) + 1;
    const invoiceNumber = `INV-${new Date().getFullYear()}-${String(nextNumber).padStart(3, '0')}`;

    const issueDate = new Date();
    const dueDate = new Date(issueDate);
    dueDate.setDate(dueDate.getDate() + (recurring.paymentTermsDays || 30));

    // Create invoice items with enhanced fields
    const invoiceItems = recurring.items.map(item => {
        const qty = item.quantity || 1;
        const rate = item.rate || 0;
        const discount = Number(item.discount || 0);
        const taxableAmount = (qty * rate) - discount;

        return {
            itemId: item.itemId,
            title: item.title,
            description: item.description || '',
            quantity: qty,
            rate: rate,
            gstRate: item.gstRate,
            total: taxableAmount, // Total after discount, before GST
            // ===== Enhanced Fields =====
            hsnCode: item.hsnCode || item.item?.hsnCode || null,
            unit: item.unit || item.item?.unit || 'Nos',
            packagingQty: item.packagingQty || null,
            packagingUnit: item.packagingUnit || null,
            transportInfo: item.transportInfo || null,
            discount: discount,
        };
    });

    // Create invoice in transaction
    const invoice = await prisma.$transaction(async (tx) => {
        // Update company invoice number
        await tx.company.update({
            where: { id: companyId },
            data: { lastInvoiceNumber: nextNumber }
        });

        // Create invoice
        const inv = await tx.invoice.create({
            data: {
                companyId,
                customerId: recurring.customerId,
                invoiceNumber,
                issueDate,
                dueDate,
                subTotal: recurring.subTotal,
                cgst: recurring.cgst,
                sgst: recurring.sgst,
                igst: recurring.igst,
                totalGST: recurring.totalGST,
                totalAmount: recurring.totalAmount,
                tcsAmount: recurring.tcsAmount,
                tcsSection: recurring.tcsSection,
                tcsRate: recurring.tcsRate,
                notes: recurring.notes,
                status: 'Unpaid',
                recurringInvoiceId: recurring.id,
                // ===== Transport Details (if configured on recurring) =====
                vehicleNumber: recurring.vehicleNumber || null,
                driverName: recurring.driverName || null,
                driverLicense: recurring.driverLicense || null,
                driverMobile: recurring.driverMobile || null,
                truckOwner: recurring.truckOwner || null,
                engineNumber: recurring.engineNumber || null,
                chassisNumber: recurring.chassisNumber || null,
                transporterName: recurring.transporterName || null,
                transporterPhone: recurring.transporterPhone || null,
                biltyNumber: recurring.biltyNumber || null,
                saleOrderNumber: recurring.saleOrderNumber || null,
                reverseCharge: recurring.reverseCharge || false,
                salesPersonName: recurring.salesPersonName || null,
                // ===== Shipping Address =====
                shippingName: recurring.shippingName || null,
                shippingAddress: recurring.shippingAddress || null,
                shippingCity: recurring.shippingCity || null,
                shippingState: recurring.shippingState || null,
                shippingPincode: recurring.shippingPincode || null,
                shippingGstin: recurring.shippingGstin || null,
                shippingPhone: recurring.shippingPhone || null,
                items: {
                    create: invoiceItems
                }
            },
            include: {
                customer: { select: { id: true, name: true, email: true } },
                items: true
            }
        });

        // Calculate next generation date
        const nextDate = calculateNextGenerateDate(recurring);

        // Update recurring invoice - handle case where no more invoices should be generated
        const updateData = {
            lastGeneratedAt: new Date(),
            generatedCount: { increment: 1 }
        };

        if (nextDate) {
            // More invoices to generate
            updateData.nextGenerateAt = nextDate;
        } else {
            // No more invoices - mark as completed (don't update nextGenerateAt)
            updateData.status = 'Completed';
        }

        await tx.recurringInvoice.update({
            where: { id: recurring.id },
            data: updateData
        });

        // Deduct stock for items
        for (const item of recurring.items) {
            if (item.itemId) {
                await tx.item.update({
                    where: { id: item.itemId },
                    data: { quantity: { decrement: item.quantity } } // Deduct recurring quantity
                });
            }
        }

        return inv;
    });

    // Generate PDF after transaction (so invoice can be sent)
    try {
        const { generateInvoicePDFBuffer } = await import("../../utils/invoice/pdfGenerator.js");
        const { uploadBufferToS3 } = await import("../../utils/invoice/s3Upload.js");

        // Fetch complete invoice with items
        const fullInvoice = await prisma.invoice.findUnique({
            where: { id: invoice.id },
            include: { items: true, customer: true, company: true }
        });

        const pdfBuffer = await generateInvoicePDFBuffer(fullInvoice);
        const fileName = `${invoiceNumber}.pdf`;
        const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "invoices");

        // Update invoice with PDF URL
        await prisma.invoice.update({
            where: { id: invoice.id },
            data: { pdfUrl }
        });

        // ✅ AUTO-SCHEDULE REMINDERS for recurring invoice
        try {
            const scheduleResult = await autoScheduleInvoiceReminders(invoice.id, companyId, {
                preset: 'GENTLE_ESCALATION',
                channel: 'whatsapp'
            });

            if (scheduleResult.success) {
                logger.info(`Auto-scheduled reminders for recurring invoice ${invoiceNumber}`);
            } else {
                logger.warn(`Skipped auto-scheduling for recurring invoice ${invoiceNumber}: ${scheduleResult.message}`);
            }
        } catch (reminderError) {
            logger.error(`⚠️ Failed to auto-schedule reminders for recurring invoice ${invoiceNumber}:`, reminderError.message);
        }

        logger.info(`PDF generated for recurring invoice ${invoiceNumber}`);
    } catch (pdfError) {
        console.error(`⚠️ PDF generation failed for ${invoiceNumber}:`, pdfError.message);
        // Continue - invoice created but PDF missing
    }

    logger.info(`Generated invoice ${invoiceNumber} from recurring profile "${recurring.profileName}"`);

    return invoice;
};


/**
 * Calculate next generation date based on frequency
 */
const calculateNextGenerateDate = (recurring) => {
    const next = new Date(recurring.nextGenerateAt);
    const interval = recurring.intervalCount || 1;

    switch (recurring.frequency) {
        case 'Weekly':
            next.setDate(next.getDate() + (7 * interval));
            break;
        case 'Monthly':
            next.setMonth(next.getMonth() + interval);
            break;
        case 'Quarterly':
            next.setMonth(next.getMonth() + (3 * interval));
            break;
        case 'Yearly':
            next.setFullYear(next.getFullYear() + interval);
            break;
        default:
            next.setMonth(next.getMonth() + interval);
    }

    // Check if past end date
    if (recurring.endDate && next > new Date(recurring.endDate)) {
        return null;
    }

    // Check max occurrences
    if (recurring.maxOccurrences && recurring.generatedCount >= recurring.maxOccurrences) {
        return null;
    }

    return next;
};


/**
 * Process all due recurring invoices (called by cron job)
 */
export const processDueRecurringInvoices = async () => {
    try {
        const now = new Date();

        // Find all active recurring invoices that are due
        const dueInvoices = await prisma.recurringInvoice.findMany({
            where: {
                status: 'Active',
                nextGenerateAt: { lte: now }
            },
            include: {
                customer: true,
                items: { include: { item: true } }
            }
        });

        logger.info(`Processing ${dueInvoices.length} due recurring invoices...`);

        const results = [];

        for (const recurring of dueInvoices) {
            try {
                // Check if max occurrences reached
                if (recurring.maxOccurrences && recurring.generatedCount >= recurring.maxOccurrences) {
                    await prisma.recurringInvoice.update({
                        where: { id: recurring.id },
                        data: { status: 'Completed' }
                    });
                    continue;
                }

                // Check if past end date
                if (recurring.endDate && now > new Date(recurring.endDate)) {
                    await prisma.recurringInvoice.update({
                        where: { id: recurring.id },
                        data: { status: 'Completed' }
                    });
                    continue;
                }

                // Generate invoice
                const invoice = await generateInvoiceFromRecurring(recurring, recurring.companyId);
                results.push({ recurringId: recurring.id, invoiceId: invoice.id, success: true });
            } catch (err) {
                console.error(`Failed to generate invoice for recurring ${recurring.id}:`, err);
                results.push({ recurringId: recurring.id, error: err.message, success: false });
            }
        }

        logger.info(`Processed recurring invoices: ${results.filter(r => r.success).length} success, ${results.filter(r => !r.success).length} failed`);

        return results;
    } catch (err) {
        console.error("processDueRecurringInvoices error:", err);
        throw err;
    }
};
