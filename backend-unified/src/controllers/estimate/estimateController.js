import prisma from "../../utils/prisma.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";
import { autoScheduleInvoiceReminders } from "../../services/reminder/autoScheduleService.js";
import auditService from "../../services/audit/AuditService.js";
import { generateInvoicePDFBuffer, generateEstimatePDFBuffer, generateSalesOrderPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { uploadBufferToS3, generateDownloadUrl } from "../../utils/invoice/s3Upload.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger('estimate-controller');

// CREATE ESTIMATE
export const createEstimate = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const {
            customerId, referenceNumber, date, expiryDate, items, notes, terms,
            discountAmount, discountPercent,
            // Shipping Address
            shippingName, shippingAddress, shippingCity, shippingState,
            shippingPincode, shippingGstin, shippingPhone,
            // ===== Transport Details =====
            vehicleNumber, driverName, driverLicense, driverMobile,
            truckOwner, engineNumber, chassisNumber, transporterName,
            transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
            salesPersonName, brokerId, brokerage, cd
        } = req.body;

        if (!companyId) return res.status(400).json({ success: false, message: "No active company selected" });
        if (!customerId) return res.status(400).json({ success: false, message: "Customer is required" });

        // Get createdById
        let createdById = userId;
        if (!createdById) {
            const company = await prisma.company.findUnique({ where: { id: companyId }, select: { createdById: true } });
            createdById = company?.createdById;
        }

        // Verify customer
        const customer = await prisma.customer.findFirst({ where: { id: customerId, companyId } });
        if (!customer) return res.status(404).json({ success: false, message: "Customer not found" });

        // Generate estimate number atomically via service
        const estimateNumber = await prisma.$transaction(async (tx) => {
            return await DocumentNumberService.generateNextNumber(tx, companyId, 'ESTIMATE');
        });

        // Calculate totals from items
        let subtotal = 0, taxAmount = 0, totalDiscount = 0;
        if (items?.length) {
            items.forEach(item => {
                const qty = Number(item.quantity || 1);
                const rate = Number(item.rate || 0);
                const discount = Number(item.discount || 0);
                const lineTotal = qty * rate;
                const taxableAmount = lineTotal - discount;

                subtotal += lineTotal;
                totalDiscount += discount;
                taxAmount += taxableAmount * ((item.taxRate || 0) / 100);
            });
        }

        // Global discount (if provided) can be cumulative OR we can just use item-level discounts.
        // For consistency with other modules, we focus on item-level discounts, 
        // but if discountAmount is provided, we treat it as an additional global discount.
        const globalDiscount = discountAmount || (subtotal * (discountPercent || 0) / 100);
        const finalDiscount = totalDiscount + globalDiscount;
        const totalAmount = subtotal + taxAmount - finalDiscount;

        const estimate = await prisma.estimate.create({
            data: {
                companyId,
                customerId,
                estimateNumber,
                referenceNumber,
                date: date ? new Date(date) : new Date(),
                expiryDate: expiryDate ? new Date(expiryDate) : null,
                subtotal,
                discountAmount: finalDiscount,
                discountPercent,
                taxAmount,
                totalAmount,
                notes,
                terms,
                createdById,
                // Shipping Address
                shippingName: shippingName || null,
                shippingAddress: shippingAddress || null,
                shippingCity: shippingCity || null,
                shippingState: shippingState || null,
                shippingPincode: shippingPincode || null,
                shippingGstin: shippingGstin || null,
                shippingPhone: shippingPhone || null,
                // ===== Transport Details =====
                vehicleNumber: vehicleNumber || null,
                driverName: driverName || null,
                driverLicense: driverLicense || null,
                driverMobile: driverMobile || null,
                truckOwner: truckOwner || null,
                engineNumber: engineNumber || null,
                chassisNumber: chassisNumber || null,
                transporterName: transporterName || null,
                transporterPhone: transporterPhone || null,
                biltyNumber: biltyNumber || null,
                saleOrderNumber: saleOrderNumber || null,
                reverseCharge: reverseCharge || false,
                salesPersonName: salesPersonName || null,
                brokerId: brokerId || null,
                brokerage: brokerage ? parseFloat(brokerage) : 0,
                cd: cd ? parseFloat(cd) : 0,
                items: items?.length ? {
                    create: items.map((item, index) => ({
                        itemId: item.itemId || null,
                        description: item.description || item.title,
                        quantity: item.quantity || 1,
                        rate: item.rate || 0,
                        discount: item.discount || 0,
                        taxRate: item.taxRate || 0,
                        amount: ((item.quantity || 1) * (item.rate || 0) - (item.discount || 0)) * (1 + (item.taxRate || 0) / 100),
                        sortOrder: index,
                        // Enhanced Fields
                        hsnCode: item.hsnCode || item.item?.hsnCode || null,
                        unit: item.unit || item.item?.unit || 'Nos'
                    }))
                } : undefined
            },
            include: { customer: true, items: true }
        });

        res.status(201).json({ success: true, estimate });

        // Audit Log
        setImmediate(async () => {
            try {
                await auditService.logDocumentAction({
                    document: estimate,
                    type: 'estimate',
                    action: 'CREATE',
                    userId,
                    req
                });
            } catch (auditError) {
                console.error("❌ Audit logging failed for estimate creation:", auditError.message);
            }
        });
    } catch (err) {
        console.error("❌ createEstimate error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET ALL ESTIMATES
export const getAllEstimates = async (req, res) => {
    try {
        const { companyId } = req.auth;
        if (!companyId) return res.status(401).json({ success: false, message: "Unauthorized" });

        const { status, customerId } = req.query;

        const estimates = await prisma.estimate.findMany({
            where: {
                companyId,
                ...(status && { status }),
                ...(customerId && { customerId })
            },
            orderBy: { createdAt: "desc" },
            include: {
                customer: { select: { id: true, name: true, email: true } },
                items: true
            }
        });

        res.json({ success: true, estimates });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET ESTIMATE BY ID
export const getEstimateById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const estimate = await prisma.estimate.findFirst({
            where: { id, companyId },
            include: { customer: true, items: true }
        });

        if (!estimate) return res.status(404).json({ success: false, message: "Estimate not found" });

        res.json({ success: true, estimate });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// UPDATE ESTIMATE
export const updateEstimate = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const {
            referenceNumber, date, expiryDate, items, notes, terms, status, discountAmount, discountPercent,
            // Shipping Address
            shippingName, shippingAddress, shippingCity, shippingState,
            shippingPincode, shippingGstin, shippingPhone,
            // ===== Transport Details =====
            vehicleNumber, driverName, driverLicense, driverMobile,
            truckOwner, engineNumber, chassisNumber, transporterName,
            transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
            salesPersonName, brokerId, brokerage, cd
        } = req.body;

        const existing = await prisma.estimate.findFirst({ where: { id, companyId } });
        if (!existing) return res.status(404).json({ success: false, message: "Estimate not found" });

        // Only allow updates when in Draft status
        if (existing.status !== "Draft") {
            return res.status(400).json({
                success: false,
                message: "Can only update estimates in Draft status",
            });
        }

        // Recalculate if items changed
        let updateData = { referenceNumber, date: date ? new Date(date) : undefined, expiryDate: expiryDate ? new Date(expiryDate) : undefined, notes, terms, status, discountAmount, discountPercent };

        if (items?.length) {
            let subtotal = 0, taxAmount = 0, totalDiscount = 0;
            items.forEach(item => {
                const qty = Number(item.quantity || 1);
                const rate = Number(item.rate || 0);
                const discount = Number(item.discount || 0);
                const lineTotal = qty * rate;
                const taxableAmount = lineTotal - discount;

                subtotal += lineTotal;
                totalDiscount += discount;
                taxAmount += taxableAmount * ((item.taxRate || 0) / 100);
            });
            const globalDiscount = discountAmount || (subtotal * (discountPercent || 0) / 100);
            const finalDiscount = totalDiscount + globalDiscount;

            updateData.subtotal = subtotal;
            updateData.taxAmount = taxAmount;
            updateData.discountAmount = finalDiscount; // Update persisted discount amount
            updateData.totalAmount = subtotal + taxAmount - finalDiscount;
        }

        // ===== transport & shipping Update =====
        if (shippingName !== undefined) updateData.shippingName = shippingName;
        if (shippingAddress !== undefined) updateData.shippingAddress = shippingAddress;
        if (shippingCity !== undefined) updateData.shippingCity = shippingCity;
        if (shippingState !== undefined) updateData.shippingState = shippingState;
        if (shippingPincode !== undefined) updateData.shippingPincode = shippingPincode;
        if (shippingGstin !== undefined) updateData.shippingGstin = shippingGstin;
        if (shippingPhone !== undefined) updateData.shippingPhone = shippingPhone;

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
        if (brokerId !== undefined) updateData.brokerId = brokerId;
        if (brokerage !== undefined) updateData.brokerage = parseFloat(brokerage) || 0;
        if (cd !== undefined) updateData.cd = parseFloat(cd) || 0;

        if (items?.length) {
            // Delete old items and create new
            await prisma.estimateItem.deleteMany({ where: { estimateId: id } });
            await prisma.estimateItem.createMany({
                data: items.map((item, index) => ({
                    estimateId: id,
                    itemId: item.itemId || null,
                    description: item.description || item.title,
                    quantity: item.quantity || 1,
                    rate: item.rate || 0,
                    discount: item.discount || 0,
                    taxRate: item.taxRate || 0,
                    amount: ((Number(item.quantity) * Number(item.rate)) - Number(item.discount || 0)) * (1 + (Number(item.taxRate || 0) / 100)),
                    sortOrder: index
                }))
            });
        }

        const estimate = await prisma.estimate.update({
            where: { id },
            data: updateData,
            include: { customer: true, items: true }
        });

        res.json({ success: true, estimate });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// DELETE ESTIMATE
export const deleteEstimate = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const existing = await prisma.estimate.findFirst({ where: { id, companyId } });
        if (!existing) return res.status(404).json({ success: false, message: "Estimate not found" });

        await prisma.estimate.delete({ where: { id } });
        res.json({ success: true, message: "Estimate deleted" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// CONVERT ESTIMATE TO INVOICE
// CONVERT ESTIMATE TO INVOICE
export const convertToInvoice = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const estimate = await prisma.estimate.findFirst({
            where: { id, companyId },
            include: { items: { include: { item: true } }, customer: true }
        });

        if (!estimate) return res.status(404).json({ success: false, message: "Estimate not found" });
        if (estimate.status === "Converted") return res.status(400).json({ success: false, message: "Already converted" });

        // Get company details for state check (Interstate vs Intrastate)
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { state: true, lastInvoiceNumber: true }
        });

        // Determine if interstate
        const isInterState = company.state && estimate.customer.state &&
            company.state.toLowerCase() !== estimate.customer.state.toLowerCase();

        // Calculate GST correctly - map taxRate to gstRate for calculateGST function
        const invoiceItemsRaw = estimate.items.map(item => ({
            ...item,
            rate: Number(item.rate),
            quantity: Number(item.quantity),
            gstRate: Number(item.taxRate) || 0  // Map estimate's taxRate to gstRate
        }));

        const { calculateGST } = await import("../../utils/invoice/gstCalculation.js");
        const { subTotal, cgst, sgst, igst, totalGST, totalAmount } = calculateGST(invoiceItemsRaw, isInterState);

        // Transaction for atomicity
        const invoice = await prisma.$transaction(async (tx) => {
            // Update invoice number atomically via service
            const invoiceNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'INVOICE', 3);

            // Create invoice
            const newInvoice = await tx.invoice.create({
                data: {
                    companyId,
                    customerId: estimate.customerId,
                    invoiceNumber,
                    issueDate: new Date(),
                    dueDate: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
                    subTotal,
                    cgst,
                    sgst,
                    igst,
                    totalGST,
                    totalAmount,
                    status: "Unpaid",
                    notes: estimate.notes,
                    // ===== Propagate Shipping Address from Estimate =====
                    shippingName: estimate.shippingName || null,
                    shippingAddress: estimate.shippingAddress || null,
                    shippingCity: estimate.shippingCity || null,
                    shippingState: estimate.shippingState || null,
                    shippingPincode: estimate.shippingPincode || null,
                    shippingGstin: estimate.shippingGstin || null,
                    shippingPhone: estimate.shippingPhone || null,
                    // ===== Propagate Transport Details from Estimate =====
                    vehicleNumber: estimate.vehicleNumber || null,
                    driverName: estimate.driverName || null,
                    driverLicense: estimate.driverLicense || null,
                    driverMobile: estimate.driverMobile || null,
                    truckOwner: estimate.truckOwner || null,
                    engineNumber: estimate.engineNumber || null,
                    chassisNumber: estimate.chassisNumber || null,
                    transporterName: estimate.transporterName || null,
                    transporterPhone: estimate.transporterPhone || null,
                    biltyNumber: estimate.biltyNumber || null,
                    saleOrderNumber: estimate.saleOrderNumber || null,
                    reverseCharge: estimate.reverseCharge || false,
                    salesPersonName: estimate.salesPersonName || null,
                    items: {
                        create: estimate.items.map(item => ({
                            itemId: item.itemId,
                            title: item.description || item.item?.title || 'Item',
                            description: item.description || '',
                            quantity: item.quantity || 1,
                            rate: item.rate || 0,
                            gstRate: item.taxRate ?? 18,
                            total: (Number(item.quantity) * Number(item.rate)) - Number(item.discount || 0),
                            // ===== Propagate Enhanced Fields =====
                            hsnCode: item.hsnCode || item.item?.hsnCode || null,
                            unit: item.unit || item.item?.unit || 'Nos',
                            discount: item.discount || 0
                        }))
                    }
                },
                include: { customer: true, items: true }
            });

            // Update estimate status
            await tx.estimate.update({
                where: { id },
                data: { status: "Converted", convertedToInvoiceId: newInvoice.id, convertedAt: new Date() }
            });

            // ✅ PRODUCTION: Atomic stock deduction with audit trail
            const InventoryService = (await import("../../services/inventory/inventoryService.js")).default;

            for (const item of estimate.items) {
                if (item.itemId) {
                    await InventoryService.recordMovement(tx, {
                        itemId: item.itemId,
                        quantity: -Number(item.quantity),
                        type: 'Sale',
                        referenceType: 'invoice',
                        referenceId: newInvoice.invoiceNumber,
                        companyId,
                        createdById: estimate.createdById,
                        notes: `Stock deducted via Invoice ${newInvoice.invoiceNumber} (converted from Estimate ${estimate.estimateNumber})`
                    });
                }
            }

            return newInvoice;
        });


        // ✅ AUTO-GENERATE PDF synchronously in background
        setImmediate(async () => {
            try {
                // Re-fetch full invoice with relations required for template
                const fullInvoice = await prisma.invoice.findUnique({
                    where: { id: invoice.id },
                    include: { customer: true, items: true, company: true },
                });

                if (fullInvoice) {
                    const pdfBuffer = await generateInvoicePDFBuffer(fullInvoice);
                    const fileName = `${invoice.invoiceNumber}.pdf`;
                    const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "invoices");

                    await prisma.invoice.update({
                        where: { id: invoice.id },
                        data: {
                            pdfUrl,
                            pdfStatus: "ready",
                            pdfGeneratedAt: new Date()
                        },
                    });
                    console.log(`✅ PDF generated and uploaded for converted invoice: ${pdfUrl}`);
                }
            } catch (pdfError) {
                console.error(`❌ PDF generation failed for converted invoice: ${pdfError.message}`);
                await prisma.invoice.update({
                    where: { id: invoice.id },
                    data: { pdfStatus: "failed", pdfError: pdfError.message },
                });
            }
        });


        // ✅ AUTO-SCHEDULE REMINDERS for invoice converted from estimate
        setImmediate(async () => {
            try {
                const scheduleResult = await autoScheduleInvoiceReminders(invoice.id, companyId, {
                    preset: 'GENTLE_ESCALATION',
                    channel: 'whatsapp'
                });

                if (scheduleResult.success) {
                    console.log(`✅ Auto-scheduled reminders for invoice ${invoice.invoiceNumber} (from estimate)`);
                } else {
                    console.warn(`⚠️ Skipped auto-scheduling for invoice ${invoice.invoiceNumber} (from estimate): ${scheduleResult.message}`);
                }
            } catch (err) {
                console.error("⚠️ Failed to auto-schedule reminders for converted estimate:", err.message);
            }
        });


        res.json({ success: true, invoice, message: "Converted to invoice successfully" });
    } catch (err) {
        console.error("❌ convertToInvoice error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * DOWNLOAD ESTIMATE PDF (Standardized Pre-signed URL Pattern)
 */
export const downloadEstimatePDF = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const estimate = await prisma.estimate.findFirst({
            where: { id, companyId },
            include: {
                customer: true,
                items: {
                    include: { item: true }
                },
                company: true
            }
        });

        if (!estimate) {
            return res.status(404).json({ success: false, message: "Estimate not found" });
        }

        // Auto-generate PDF if missing (fallback)
        if (!estimate.pdfUrl) {
            try {
                const pdfBuffer = await generateEstimatePDFBuffer(estimate);
                const fileName = `EST_${estimate.estimateNumber}.pdf`;
                const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "estimates");

                await prisma.estimate.update({
                    where: { id },
                    data: {
                        pdfUrl,
                        pdfStatus: "ready",
                        pdfGeneratedAt: new Date()
                    },
                });
                estimate.pdfUrl = pdfUrl;
            } catch (pdfError) {
                console.error("❌ Failed to auto-generate missing Estimate PDF:", pdfError.message);
                return res.status(400).json({ success: false, message: "Estimate PDF generation failed" });
            }
        }

        // Generate pre-signed URL (expiring in 5 minutes)
        try {
            const presignedUrl = await generateDownloadUrl(estimate.pdfUrl, 300);
            return res.json({
                success: true,
                downloadUrl: presignedUrl,
                estimateNumber: estimate.estimateNumber,
                expiresIn: 300
            });
        } catch (urlError) {
            console.error("❌ Failed to generate pre-signed URL for Estimate:", urlError.message);
            return res.status(500).json({ success: false, message: "Failed to generate download link" });
        }
    } catch (err) {
        logger.error("❌ downloadEstimatePDF error:", { error: err.message, stack: err.stack });
        res.status(500).json({ success: false, message: "Error downloading estimate PDF", error: err.message });
    }
};

/**
 * VERIFY ESTIMATE (Owner/Manager Check)
 */
export const verifyEstimate = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const { id } = req.params;

        const estimate = await prisma.estimate.update({
            where: { id, companyId },
            data: { status: "Verified" }
        });

        res.json({ success: true, estimate, message: "Quotation verified successfully" });
    } catch (err) {
        console.error("❌ verifyEstimate error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

/**
 * CONVERT ESTIMATE TO SALES ORDER
 */
export const convertToSalesOrder = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const { id } = req.params;

        const estimate = await prisma.estimate.findFirst({
            where: { id, companyId },
            include: { items: true }
        });

        if (!estimate) return res.status(404).json({ success: false, message: "Quotation not found" });
        if (estimate.status !== "Verified") {
            return res.status(400).json({ success: false, message: "Only verified quotations can be converted to Sales Orders" });
        }

        const salesOrder = await prisma.$transaction(async (tx) => {
            const orderNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'SALES_ORDER');

            const order = await tx.salesOrder.create({
                data: {
                    companyId,
                    customerId: estimate.customerId,
                    orderNumber,
                    orderDate: new Date(),
                    estimateId: id,
                    status: "Confirmed",
                    subTotal: estimate.subtotal,
                    cgst: estimate.cgst || 0,
                    sgst: estimate.sgst || 0,
                    igst: estimate.igst || 0,
                    totalGST: estimate.taxAmount,
                    totalAmount: estimate.totalAmount,
                    notes: estimate.notes,
                    terms: estimate.terms,
                    brokerId: estimate.brokerId,
                    brokerage: estimate.brokerage || 0,
                    cd: estimate.cd || 0,
                    // Propagate Transport Details
                    vehicleNumber: estimate.vehicleNumber,
                    driverName: estimate.driverName,
                    driverLicense: estimate.driverLicense,
                    driverMobile: estimate.driverMobile,
                    truckOwner: estimate.truckOwner,
                    engineNumber: estimate.engineNumber,
                    chassisNumber: estimate.chassisNumber,
                    transporterName: estimate.transporterName,
                    transporterPhone: estimate.transporterPhone,
                    biltyNumber: estimate.biltyNumber,
                    saleOrderNumber: estimate.saleOrderNumber,
                    reverseCharge: estimate.reverseCharge || false,
                    salesPersonName: estimate.salesPersonName,
                    // Propagate Shipping Address
                    shippingName: estimate.shippingName,
                    shippingAddress: estimate.shippingAddress,
                    shippingCity: estimate.shippingCity,
                    shippingState: estimate.shippingState,
                    shippingPincode: estimate.shippingPincode,
                    shippingGstin: estimate.shippingGstin,
                    shippingPhone: estimate.shippingPhone,
                    items: {
                        create: estimate.items.map(item => ({
                            itemId: item.itemId,
                            title: item.description || "No Title",
                            description: item.description,
                            quantity: item.quantity,
                            rate: item.rate,
                            discount: item.discount,
                            gstRate: item.taxRate,
                            total: item.total || item.amount,
                            unit: item.unit || 'Nos',
                            hsnCode: item.hsnCode
                        }))
                    }
                }
            });

            // Mark estimate as converted
            await tx.estimate.update({
                where: { id },
                data: { status: "Converted", convertedAt: new Date() }
            });

            return order;
        });

        res.status(201).json({ success: true, salesOrder, message: "Sales Order created successfully" });
        
        // ✅ AUTO-GENERATE PDF synchronously in background
        setImmediate(async () => {
            try {
                // Re-fetch full salesOrder with relations required for template
                const fullOrder = await prisma.salesOrder.findUnique({
                    where: { id: salesOrder.id },
                    include: { customer: true, items: true, company: true, Broker: true },
                });

                if (fullOrder) {
                    const pdfBuffer = await generateSalesOrderPDFBuffer(fullOrder);
                    const fileName = `SO_${salesOrder.orderNumber}.pdf`;
                    const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "sales-orders");

                    await prisma.salesOrder.update({
                        where: { id: salesOrder.id },
                        data: {
                            pdfUrl,
                            pdfStatus: "ready",
                            pdfGeneratedAt: new Date()
                        },
                    });
                    console.log(`✅ Sales Order PDF generated and uploaded: ${pdfUrl}`);
                }
            } catch (pdfError) {
                console.error(`❌ PDF generation failed for sales order: ${pdfError.message}`);
                await prisma.salesOrder.update({
                    where: { id: salesOrder.id },
                    data: { pdfStatus: "failed", pdfError: pdfError.message },
                });
            }
        });
    } catch (err) {
        console.error("❌ convertToSalesOrder error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

