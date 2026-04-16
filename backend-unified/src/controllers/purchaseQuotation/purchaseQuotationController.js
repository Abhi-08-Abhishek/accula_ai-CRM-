import prisma from "../../utils/prisma.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";
import auditService from "../../services/audit/AuditService.js";
import { generatePurchaseOrderPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { uploadBufferToS3 } from "../../utils/invoice/s3Upload.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger('purchase-quotation-controller');

// CREATE PURCHASE QUOTATION
export const createPurchaseQuotation = async (req, res) => {
    try {
        const { userId, companyId } = req.auth;
        const {
            vendorId, referenceNumber, date, expiryDate, items, notes, terms,
            brokerId, brokerage, cd
        } = req.body;

        if (!companyId) return res.status(400).json({ success: false, message: "No active company selected" });
        if (!vendorId) return res.status(400).json({ success: false, message: "Vendor is required" });

        // Verify vendor
        const vendor = await prisma.vendor.findFirst({ where: { id: vendorId, companyId } });
        if (!vendor) return res.status(404).json({ success: false, message: "Vendor not found" });

        const quotationNumber = await prisma.$transaction(async (tx) => {
            return await DocumentNumberService.generateNextNumber(tx, companyId, 'PURCHASE_QUOTATION');
        });

        const quotation = await prisma.purchaseQuotation.create({
            data: {
                companyId,
                vendorId,
                quotationNumber,
                referenceNumber,
                date: date ? new Date(date) : new Date(),
                expiryDate: expiryDate ? new Date(expiryDate) : null,
                notes,
                terms,
                brokerId,
                brokerage: parseFloat(brokerage) || 0,
                cd: parseFloat(cd) || 0,
                createdById: userId,
                items: items?.length ? {
                    create: items.map((item, index) => ({
                        itemId: item.itemId || null,
                        description: item.description || item.title,
                        quantity: parseFloat(item.quantity) || 1,
                        rate: parseFloat(item.rate) || 0,
                        discount: parseFloat(item.discount) || 0,
                        taxRate: parseFloat(item.taxRate) || 0,
                        amount: (parseFloat(item.quantity) * parseFloat(item.rate) - parseFloat(item.discount || 0)) * (1 + parseFloat(item.taxRate || 0) / 100),
                        sortOrder: index
                    }))
                } : undefined
            },
            include: { vendor: true, items: true }
        });

        // Calculate totals
        const subtotal = quotation.items.reduce((sum, item) => sum + (item.quantity * item.rate), 0);
        const totalDiscount = quotation.items.reduce((sum, item) => sum + item.discount, 0);
        
        // Correcting tax calculation: ((qty * rate) - discount) * (taxRate / 100)
        const taxAmount = quotation.items.reduce((sum, item) => {
            const lineSubtotal = item.quantity * item.rate;
            const taxableAmount = lineSubtotal - item.discount;
            return sum + (taxableAmount * (item.taxRate / 100));
        }, 0);
        
        const totalAmount = subtotal - totalDiscount + taxAmount;

        const updatedQuotation = await prisma.purchaseQuotation.update({
            where: { id: quotation.id },
            data: { subtotal, discountAmount: totalDiscount, taxAmount, totalAmount },
            include: { vendor: true, items: true }
        });

        res.status(201).json({ success: true, quotation: updatedQuotation });

        // Audit Log
        setImmediate(async () => {
            try {
                await auditService.logDocumentAction({
                    document: updatedQuotation,
                    type: 'purchase_quotation',
                    action: 'CREATE',
                    userId,
                    req
                });
            } catch (auditError) {
                logger.error("Audit logging failed for purchase quotation creation:", auditError.message);
            }
        });
    } catch (err) {
        logger.error("createPurchaseQuotation error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET ALL PURCHASE QUOTATIONS
export const getAllPurchaseQuotations = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { status, vendorId } = req.query;

        const quotations = await prisma.purchaseQuotation.findMany({
            where: {
                companyId,
                ...(status && { status }),
                ...(vendorId && { vendorId })
            },
            include: {
                vendor: { select: { id: true, name: true, vendorCode: true } },
                items: true
            },
            orderBy: { createdAt: 'desc' }
        });

        res.json({ success: true, data: quotations, quotations }); // Return both for safety
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// GET PURCHASE QUOTATION BY ID
export const getPurchaseQuotationById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const quotation = await prisma.purchaseQuotation.findFirst({
            where: { id, companyId },
            include: { vendor: true, items: true }
        });

        if (!quotation) return res.status(404).json({ success: false, message: "Purchase Quotation not found" });

        res.json({ success: true, data: quotation, quotation });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// UPDATE PURCHASE QUOTATION
export const updatePurchaseQuotation = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const {
            referenceNumber, date, expiryDate, items, notes, terms, status,
            brokerId, brokerage, cd
        } = req.body;

        const existing = await prisma.purchaseQuotation.findFirst({ where: { id, companyId } });
        if (!existing) return res.status(404).json({ success: false, message: "Purchase Quotation not found" });

        if (existing.status !== "Draft" && status === undefined) {
            return res.status(400).json({ success: false, message: "Can only update quotations in Draft status" });
        }

        let updateData = {
            referenceNumber,
            date: date ? new Date(date) : undefined,
            expiryDate: expiryDate ? new Date(expiryDate) : undefined,
            notes,
            terms,
            status,
            brokerId,
            brokerage: brokerage !== undefined ? parseFloat(brokerage) : undefined,
            cd: cd !== undefined ? parseFloat(cd) : undefined
        };

        if (items?.length) {
            // Delete old items
            await prisma.purchaseQuotationItem.deleteMany({ where: { purchaseQuotationId: id } });
            
            // Recalculate totals
            let subtotal = 0, totalDiscount = 0, taxAmount = 0;
            const newItemsData = items.map((item, index) => {
                const qty = parseFloat(item.quantity) || 1;
                const rate = parseFloat(item.rate) || 0;
                const discount = parseFloat(item.discount) || 0;
                const taxRate = parseFloat(item.taxRate) || 0;
                
                const lineSubtotal = qty * rate;
                const taxableAmount = lineSubtotal - discount;
                const lineTax = taxableAmount * (taxRate / 100);
                const lineTotal = taxableAmount + lineTax;

                subtotal += lineSubtotal;
                totalDiscount += discount;
                taxAmount += lineTax;

                return {
                    purchaseQuotationId: id,
                    itemId: item.itemId || null,
                    description: item.description || item.title,
                    quantity: qty,
                    rate: rate,
                    discount: discount,
                    taxRate: taxRate,
                    amount: lineTotal,
                    sortOrder: index
                };
            });

            await prisma.purchaseQuotationItem.createMany({ data: newItemsData });
            
            updateData.subtotal = subtotal;
            updateData.discountAmount = totalDiscount;
            updateData.taxAmount = taxAmount;
            updateData.totalAmount = subtotal - totalDiscount + taxAmount;
        }

        const quotation = await prisma.purchaseQuotation.update({
            where: { id },
            data: updateData,
            include: { vendor: true, items: true }
        });

        res.json({ success: true, data: quotation, quotation });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// VERIFY PURCHASE QUOTATION
export const verifyPurchaseQuotation = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const quotation = await prisma.purchaseQuotation.update({
            where: { id, companyId },
            data: { status: "Verified" }
        });

        res.json({ success: true, quotation, message: "Purchase Quotation verified successfully" });
    } catch (err) {
        res.status(500).json({ success: false, message: err.message });
    }
};

// CONVERT TO PURCHASE ORDER
export const convertToPurchaseOrder = async (req, res) => {
    try {
        const { companyId, userId } = req.auth;
        const { id } = req.params;

        const quotation = await prisma.purchaseQuotation.findFirst({
            where: { id, companyId },
            include: { items: true, broker: true }
        });

        if (!quotation) return res.status(404).json({ success: false, message: "Purchase Quotation not found" });
        if (quotation.status !== "Verified") {
            return res.status(400).json({ success: false, message: "Only verified quotations can be converted to Purchase Orders" });
        }

        const purchaseOrder = await prisma.$transaction(async (tx) => {
            const poNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'PURCHASE_ORDER');

            const order = await tx.purchaseOrder.create({
                data: {
                    companyId,
                    vendorId: quotation.vendorId,
                    poNumber,
                    date: new Date(),
                    expectedDate: null,
                    status: "Draft",
                    subtotal: quotation.subtotal,
                    taxAmount: quotation.taxAmount,
                    totalAmount: quotation.totalAmount,
                    notes: quotation.notes,
                    terms: quotation.terms,
                    referenceNumber: quotation.quotationNumber,
                    brokerId: quotation.brokerId,
                    brokerage: quotation.brokerage,
                    cd: quotation.cd,
                    createdById: userId,
                    discountAmount: quotation.discountAmount,
                    items: {
                        create: quotation.items.map(item => ({
                            itemId: item.itemId,
                            description: item.description,
                            quantity: item.quantity,
                            rate: item.rate,
                            taxRate: item.taxRate,
                            amount: item.amount,
                            discount: item.discount,
                            sortOrder: item.sortOrder
                        }))
                    }
                }
            });

            // Mark quotation as converted
            await tx.purchaseQuotation.update({
                where: { id },
                data: { status: "Converted" }
            });

            return order;
        });

        res.status(201).json({ success: true, purchaseOrder, message: "Purchase Order created successfully" });

        // ✅ AUTO-GENERATE PDF synchronously in background
        setImmediate(async () => {
            try {
                // Re-fetch full purchaseOrder with relations required for template
                const fullOrder = await prisma.purchaseOrder.findUnique({
                    where: { id: purchaseOrder.id },
                    include: { vendor: true, items: true, company: true, broker: true },
                });

                if (fullOrder) {
                    const pdfBuffer = await generatePurchaseOrderPDFBuffer(fullOrder);
                    const fileName = `PO_${purchaseOrder.poNumber}.pdf`;
                    const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "purchase-orders");

                    await prisma.purchaseOrder.update({
                        where: { id: purchaseOrder.id },
                        data: {
                            pdfUrl,
                            pdfStatus: "ready",
                            pdfGeneratedAt: new Date()
                        },
                    });
                    console.log(`✅ Purchase Order PDF generated and uploaded: ${pdfUrl}`);
                }
            } catch (pdfError) {
                console.error(`❌ PDF generation failed for purchase order: ${pdfError.message}`);
                await prisma.purchaseOrder.update({
                    where: { id: purchaseOrder.id },
                    data: { pdfStatus: "failed", pdfError: pdfError.message },
                });
            }
        });
    } catch (err) {
        logger.error("convertToPurchaseOrder error:", err.message);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    createPurchaseQuotation,
    getAllPurchaseQuotations,
    getPurchaseQuotationById,
    updatePurchaseQuotation,
    verifyPurchaseQuotation,
    convertToPurchaseOrder
};
