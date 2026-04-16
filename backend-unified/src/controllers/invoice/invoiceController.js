import prisma from "../../utils/prisma.js";
import InventoryService from "../../services/inventory/inventoryService.js";
import { calculateGST } from "../../utils/invoice/gstCalculation.js";
import { generateInvoiceHash } from "../../utils/invoice/hashUtils.js";
import { generateInvoicePDFBuffer, generatePaymentReceiptPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { sendInvoiceNotification } from "../../utils/invoice/sendInvoiceNotification.js";
import { createJournalEntryAuto } from "../../utils/invoice/journalUtils.js";
import doubleEntryService from "../../services/accounting/doubleEntryService.js";
import { uploadBufferToS3, deleteFileFromS3, generateDownloadUrl } from "../../utils/invoice/s3Upload.js";
import logger from "../../common/middleware/logger.js";

import { notifyInvoiceCreated } from "../../services/notification/notificationEventEmitter.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";
import tcsService from "../../services/tax/tcsService.js";
import dotenv from "dotenv";
dotenv.config();
import fs from "fs";
import path from "path";
import https from "https";
import http from "http";

// --------------------------------------
// Shared Utility Functions
// --------------------------------------

const handleError = (res, err, message = "Server error", status = 500) => {
  console.error(message, err);
  return res.status(status).json({
    success: false,
    message,
    error: err?.message || err,
  });
};
// Helper: Ensure local PDF directory exists (legacy - REMOVED fallbacks)

const findInvoiceForUser = async (invoiceId, companyId) => {
  return prisma.invoice.findFirst({
    where: { id: invoiceId, companyId },
    include: {
      customer: { select: { name: true, email: true, phone: true, tcsApplicable: true, tcsSection: true, tcsRate: true } },
      items: {
        include: {
          item: true // Include full product details (weight, dimensions, etc.)
        }
      },
      company: true,
    },
  });
};

// --------------------------------------
// CONTROLLER IMPLEMENTATION
// --------------------------------------

// CREATE - OPTIMIZED with batch validation and background PDF
export const createInvoice = async (req, res) => {
  const startTime = Date.now();

  try {
    const { userId, employeeId, companyId } = req.auth;

    // Accept either userId (regular user) or employeeId (employee)
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const {
      customer, items, issueDate, dueDate, notes, isInterState = false,
      currency = 'INR', exchangeRate = 1, baseAmount,
      // ===== Transport Details =====
      vehicleNumber, driverName, driverLicense, driverMobile,
      truckOwner, engineNumber, chassisNumber, transporterName,
      transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
      salesPersonName,
      // ===== Shipping Address =====
      shippingName, shippingAddress, shippingCity, shippingState,
      shippingPincode, shippingGstin, shippingPhone,
      insuranceAmount, freightAmount,
      brokerName, cd, variety
    } = req.body;

    if (!customer || !Array.isArray(items) || items.length === 0)
      return res.status(400).json({
        success: false,
        message: "Customer and at least one item are required",
      });

    const normalizedItems = items.map((i) => ({
      ...i,
      gstRate: i.gstRate ?? 18,
      total: (Number(i.quantity) * Number(i.rate)) - Number(i.discount || 0),
    }));

    // ========================================
    // OPTIMIZED: Batch stock validation (single query)
    // ========================================
    const itemIds = normalizedItems.filter(i => i.itemId).map(i => i.itemId);
    let stockErrors = [];

    if (itemIds.length > 0) {
      // Single batch query instead of N queries
      const products = await prisma.item.findMany({
        where: {
          id: { in: itemIds },
          companyId
        },
        select: { id: true, title: true, quantity: true }
      });

      const productMap = new Map(products.map(p => [p.id, p]));

      for (const item of normalizedItems) {
        if (item.itemId) {
          const product = productMap.get(item.itemId);
          if (product) {
            const availableStock = product.quantity || 0;
            const requestedQty = Number(item.quantity) || 0;
            if (requestedQty > availableStock) {
              stockErrors.push({
                title: item.title || product.title,
                requested: requestedQty,
                available: availableStock
              });
            }
          }
        }
      }
    }

    // If stock errors exist, return error with details
    if (stockErrors.length > 0) {
      return res.status(400).json({
        success: false,
        message: "Insufficient stock for some items",
        stockErrors,
        errorType: "INSUFFICIENT_STOCK"
      });
    }

    const { subTotal, cgst, sgst, igst, totalGST, totalAmount: baseTotalAmount } = calculateGST(
      normalizedItems,
      isInterState
    );

    // ═══════════════════════════════════════════
    // TCS Calculation (Receivables)
    // ═══════════════════════════════════════════
    let tcsAmount = 0;
    let tcsSectionUsed = null;
    let tcsRateUsed = 0;

    const dbCustomer = await prisma.customer.findUnique({
      where: { id: customer }
    });

    if (dbCustomer?.tcsApplicable && dbCustomer?.tcsSection) {
      // Calculate annual aggregate sales for the current fiscal year (April to March)
      const now = new Date(issueDate || new Date());
      const startOfFY = now.getMonth() >= 3
        ? new Date(now.getFullYear(), 3, 1)
        : new Date(now.getFullYear() - 1, 3, 1);

      const aggregateData = await prisma.invoice.aggregate({
        where: {
          customerId: customer,
          companyId,
          issueDate: { gte: startOfFY },
          status: { notIn: ['draft'] }
        },
        _sum: { totalAmount: true }
      });
      const annualAggregate = aggregateData._sum.totalAmount || 0;

      const tcsResult = tcsService.calculateTCS({
        amount: baseTotalAmount, // TCS applies to total invoice value including GST for 206C(1H)
        tcsSection: dbCustomer.tcsSection,
        tcsRate: dbCustomer.tcsRate,
        hasPan: !!dbCustomer.pan,
        annualAggregate
      });

      tcsAmount = tcsResult.tcsAmount;
      tcsSectionUsed = tcsResult.tcsSection;
      tcsRateUsed = tcsResult.tcsRate;
    }

    const finalTotalAmount = baseTotalAmount + tcsAmount + (parseFloat(insuranceAmount) || 0) + (parseFloat(freightAmount) || 0);

    // ========================================
    // OPTIMIZED: Atomic transaction with single invoice return
    // ========================================
    const invoice = await prisma.$transaction(async (tx) => {
      // Get and increment invoice number atomically via service
      const invoiceNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'INVOICE', 3);

      // Batch update stock for all items with itemId using InventoryService
      for (const item of normalizedItems) {
        if (item.itemId) {
          await InventoryService.recordMovement(tx, {
            itemId: item.itemId,
            quantity: -Number(item.quantity), // Negative for Sale
            type: 'Sale',
            referenceType: 'invoice',
            referenceId: invoiceNumber, // Use invoice number as reference initially
            companyId,
            createdById: userId || employeeId,
            notes: `Stock deducted via Invoice ${invoiceNumber}`
          });
        }
      }

      // Create invoice with pdfStatus = 'pending' for async PDF generation
      const newInvoice = await tx.invoice.create({
        data: {
          companyId,
          customerId: customer,
          invoiceNumber,
          issueDate: issueDate ? new Date(issueDate) : new Date(),
          dueDate: dueDate ? new Date(dueDate) : null,
          notes,
          subTotal,
          cgst,
          sgst,
          igst,
          totalGST,
          totalAmount: finalTotalAmount,
          tcsAmount,
          tcsSection: tcsSectionUsed,
          tcsRate: tcsRateUsed,
          currency: currency || 'INR',
          exchangeRate: exchangeRate || 1,
          baseAmount: baseAmount || (finalTotalAmount * (exchangeRate || 1)),
          insuranceAmount: parseFloat(insuranceAmount) || 0,
          freightAmount: parseFloat(freightAmount) || 0,
          status: "draft",
          pdfStatus: "pending", // Will be updated by background worker
          verificationHash: generateInvoiceHash({
            invoiceNumber,
            totalAmount: finalTotalAmount,
            issueDate: issueDate || new Date(),
          }),
          // Transport Details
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
          reverseCharge: reverseCharge === true || reverseCharge === 'true',
          salesPersonName,
          // Shipping Address
          shippingName,
          shippingAddress,
          shippingCity,
          shippingState,
          shippingPincode,
          shippingGstin,
          shippingPhone,
          brokerName,
          cd: parseFloat(cd) || 0,
          variety,
        },
        include: { customer: true, items: true, company: true },
      });

      // Create invoice items
      await tx.invoiceItem.createMany({
        data: normalizedItems.map((item) => ({
          invoiceId: newInvoice.id,
          itemId: item.itemId || null,
          title: item.title,
          description: item.description,
          quantity: Number(item.quantity),
          rate: Number(item.rate),
          gstRate: item.gstRate,
          total: item.total,
          hsnCode: item.hsnCode || null,
          unit: item.unit || null,
          discount: Number(item.discount || 0),
          variety: item.variety || null,
          location: item.location || null,
          weight: parseFloat(item.weight) || 0,
        })),
      });

      return newInvoice;
    }, {
      maxWait: 10000,
      timeout: 20000
    });

    // ========================================
    // Generate PDF synchronously (Redis removed)
    // ========================================
    try {
      const fullInvoice = await prisma.invoice.findUnique({
        where: { id: invoice.id },
        include: { customer: true, items: true, company: true },
      });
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
      // console.log(`✅ PDF generated and uploaded: ${pdfUrl}`);
    } catch (pdfError) {
      console.error("⚠️ PDF generation failed:", pdfError.message);
      await prisma.invoice.update({
        where: { id: invoice.id },
        data: { pdfStatus: "failed", pdfError: pdfError.message },
      });
    }

    // ========================================
    // OPTIMIZED: Journal entry in background (non-blocking)
    // ========================================
    setImmediate(async () => {
      try {
        const fullInvoice = await prisma.invoice.findUnique({
          where: { id: invoice.id },
          include: { customer: true }
        });
        await doubleEntryService.createSalesInvoiceEntry(fullInvoice, companyId);
      } catch (journalError) {
        console.error("Journal entry failed for invoice creation:", journalError.message);
      }
    });

    const processingTime = Date.now() - startTime;
    logger.info(`Invoice created: ${invoice.invoiceNumber}`);

    // Fetch final invoice with items for response
    const finalInvoice = await prisma.invoice.findUnique({
      where: { id: invoice.id },
      include: { customer: true, items: true, company: true },
    });

    // Trigger notification
    notifyInvoiceCreated({
      companyId,
      userId,
      employeeId,
      invoice: finalInvoice
    }).catch(err => console.error("Notification trigger fail:", err));

    return res.status(201).json({
      success: true,
      message: "Invoice created successfully",
      invoice: finalInvoice,
      pdfStatus: "pending", // Frontend should poll or listen for PDF ready event
      processingTimeMs: processingTime,
    });
  } catch (err) {
    return handleError(res, err, "Failed to create invoice");
  }
};

// GET ALL
export const getAllInvoices = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;
    // console.log("📋 getAllInvoices auth:", { userId, employeeId, companyId });

    // Accept either userId (regular user) or employeeId (employee)
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { page = 1, limit = 25, status } = req.query;
    const skip = (Number(page) - 1) * Number(limit);

    const where = { companyId };
    if (status) {
      where.status = { in: status.split(',') };
    }

    // console.log("🔍 Query where clause:", where);

    const [invoices, total] = await Promise.all([
      prisma.invoice.findMany({
        where,
        include: {
          customer: { select: { name: true, email: true } },
        },
        orderBy: { createdAt: "desc" },
        skip,
        take: Number(limit),
      }),
      prisma.invoice.count({ where }),
    ]);

    // Presign PDF URLs
    const mappedInvoices = await Promise.all(invoices.map(async (inv) => {
      if (inv.pdfUrl) {
        inv.pdfUrl = await generateDownloadUrl(inv.pdfUrl);
      }
      return inv;
    }));

    return res.json({
      success: true,
      invoices: mappedInvoices,
      total,
      page: Number(page),
      limit: Number(limit),
    });
  } catch (err) {
    return handleError(res, err, "Error fetching invoices");
  }
};

// GET BY ID
export const getInvoiceById = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    // Accept either userId (regular user) or employeeId (employee)
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const invoice = await findInvoiceForUser(req.params.id, companyId);
    if (!invoice)
      return res
        .status(404)
        .json({ success: false, message: "Invoice not found" });

    // Presign secure URLs
    if (invoice.pdfUrl) invoice.pdfUrl = await generateDownloadUrl(invoice.pdfUrl);
    if (invoice.company?.logoUrl) invoice.company.logoUrl = await generateDownloadUrl(invoice.company.logoUrl);
    if (invoice.company?.signatureUrl) invoice.company.signatureUrl = await generateDownloadUrl(invoice.company.signatureUrl);

    return res.json({ success: true, invoice });
  } catch (err) {
    return handleError(res, err, "Error fetching invoice");
  }
};

// UPDATE
export const updateInvoice = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    // Accept either userId (regular user) or employeeId (employee)
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const existing = await prisma.invoice.findFirst({
      where: { id: req.params.id, companyId },
      include: { items: true, customer: true },
    });

    if (!existing)
      return res
        .status(404)
        .json({ success: false, message: "Invoice not found" });

    const {
      customer, items, status, notes, dueDate, isInterState,
      // ===== Transport Details =====
      vehicleNumber, driverName, driverLicense, driverMobile,
      truckOwner, engineNumber, chassisNumber, transporterName,
      transporterPhone, biltyNumber, saleOrderNumber, reverseCharge,
      salesPersonName,
      // ===== Shipping Address =====
      shippingName, shippingAddress, shippingCity, shippingState,
      shippingPincode, shippingGstin, shippingPhone,
      insuranceAmount, freightAmount,
      brokerName, cd, variety
    } = req.body;

    let updatedFields = {};

    // Transport Details
    if (vehicleNumber !== undefined) updatedFields.vehicleNumber = vehicleNumber;
    if (driverName !== undefined) updatedFields.driverName = driverName;
    if (driverLicense !== undefined) updatedFields.driverLicense = driverLicense;
    if (driverMobile !== undefined) updatedFields.driverMobile = driverMobile;
    if (truckOwner !== undefined) updatedFields.truckOwner = truckOwner;
    if (engineNumber !== undefined) updatedFields.engineNumber = engineNumber;
    if (chassisNumber !== undefined) updatedFields.chassisNumber = chassisNumber;
    if (transporterName !== undefined) updatedFields.transporterName = transporterName;
    if (transporterPhone !== undefined) updatedFields.transporterPhone = transporterPhone;
    if (biltyNumber !== undefined) updatedFields.biltyNumber = biltyNumber;
    if (saleOrderNumber !== undefined) updatedFields.saleOrderNumber = saleOrderNumber;
    if (reverseCharge !== undefined) updatedFields.reverseCharge = reverseCharge === true || reverseCharge === 'true';
    if (salesPersonName !== undefined) updatedFields.salesPersonName = salesPersonName;

    // Shipping Address
    if (shippingName !== undefined) updatedFields.shippingName = shippingName;
    if (shippingAddress !== undefined) updatedFields.shippingAddress = shippingAddress;
    if (shippingCity !== undefined) updatedFields.shippingCity = shippingCity;
    if (shippingState !== undefined) updatedFields.shippingState = shippingState;
    if (shippingPincode !== undefined) updatedFields.shippingPincode = shippingPincode;
    if (shippingGstin !== undefined) updatedFields.shippingGstin = shippingGstin;
    if (shippingPhone !== undefined) updatedFields.shippingPhone = shippingPhone;
    if (insuranceAmount !== undefined) updatedFields.insuranceAmount = parseFloat(insuranceAmount) || 0;
    if (freightAmount !== undefined) updatedFields.freightAmount = parseFloat(freightAmount) || 0;
    if (brokerName !== undefined) updatedFields.brokerName = brokerName;
    if (cd !== undefined) updatedFields.cd = parseFloat(cd) || 0;
    if (variety !== undefined) updatedFields.variety = variety;
    // Handle customer field - it can be either an ID string or a customer object
    if (customer) {
      updatedFields.customerId = typeof customer === 'string' ? customer : customer.id;
    }
    if (status) updatedFields.status = status;
    if (notes !== undefined) updatedFields.notes = notes;
    if (dueDate) updatedFields.dueDate = new Date(dueDate);

    let pdfUrl = existing.pdfUrl;

    // If items were changed
    if (items && Array.isArray(items)) {
      const { subTotal, cgst, sgst, igst, totalGST, totalAmount: baseTotalAmount } =
        calculateGST(items, isInterState || false);

      // TCS Calculation for Updates
      let tcsAmount = 0;
      let tcsSectionUsed = null;
      let tcsRateUsed = 0;

      const customerId = updatedFields.customerId || existing.customerId;
      const dbCustomer = await prisma.customer.findUnique({
        where: { id: customerId }
      });

      if (dbCustomer?.tcsApplicable && dbCustomer?.tcsSection) {
        const now = existing.issueDate || new Date();
        const startOfFY = now.getMonth() >= 3
          ? new Date(now.getFullYear(), 3, 1)
          : new Date(now.getFullYear() - 1, 3, 1);

        const aggregateData = await prisma.invoice.aggregate({
          where: {
            customerId,
            companyId,
            issueDate: { gte: startOfFY },
            status: { notIn: ['draft'] },
            id: { not: existing.id } // Exclude current invoice from aggregate
          },
          _sum: { totalAmount: true }
        });
        const annualAggregate = aggregateData._sum.totalAmount || 0;

        const tcsResult = tcsService.calculateTCS({
          amount: baseTotalAmount,
          tcsSection: dbCustomer.tcsSection,
          tcsRate: dbCustomer.tcsRate,
          hasPan: !!dbCustomer.pan,
          annualAggregate
        });

        tcsAmount = tcsResult.tcsAmount;
        tcsSectionUsed = tcsResult.tcsSection;
        tcsRateUsed = tcsResult.tcsRate;
      }

      updatedFields = {
        ...updatedFields,
        subTotal,
        cgst,
        sgst,
        igst,
        totalGST,
        totalAmount: baseTotalAmount + tcsAmount + (parseFloat(insuranceAmount) || (existing.insuranceAmount || 0)) + (parseFloat(freightAmount) || (existing.freightAmount || 0)),
        tcsAmount,
        tcsSection: tcsSectionUsed,
        tcsRate: tcsRateUsed,
        baseAmount: (baseTotalAmount + tcsAmount) * (existing.exchangeRate || 1)
      };

      await prisma.$transaction(async (tx) => {
        // 1. Restore stock from existing items
        // Only if the invoice was not in 'Draft' state (optional: generally strict inventory tracks everything)
        // For simplicity and industry standard, if it reserved stock, we release it.
        // Assuming createInvoice deducts stock regardless of status (it does in current impl)
        for (const oldItem of existing.items) {
          // Find item to check if it's tracked (could optimize with single query but loop is safe)
          const dbItem = await tx.item.findUnique({ where: { id: oldItem.itemId || 'unknown' } });
          if (dbItem) {
            await tx.item.update({
              where: { id: dbItem.id },
              data: { quantity: { increment: oldItem.quantity } }
            });
          }
        }

        // 2. Delete old invoice items
        await tx.invoiceItem.deleteMany({ where: { invoiceId: existing.id } });

        // 3. Deduct stock for new items
        for (const newItem of items) {
          if (newItem.itemId) {
            await tx.item.update({
              where: { id: newItem.itemId },
              data: { quantity: { decrement: Number(newItem.quantity) } }
            });
          }
        }

        // 4. Create new invoice items
        await tx.invoiceItem.createMany({
          data: items.map((item) => ({
            invoiceId: existing.id,
            itemId: item.itemId || null, // Ensure itemId is linked
            title: item.title,
            description: item.description,
            quantity: Number(item.quantity),
            rate: Number(item.rate),
            gstRate: item.gstRate ?? 18,
            total: (Number(item.quantity) * Number(item.rate)) - Number(item.discount || 0),
            hsnCode: item.hsnCode || null,
            unit: item.unit || null,
            discount: Number(item.discount || 0),
            variety: item.variety || null,
            location: item.location || null,
            weight: parseFloat(item.weight) || 0,
          })),
        });
      });

      const updatedPop = await prisma.invoice.findUnique({
        where: { id: existing.id },
        include: { items: true, customer: true },
      });

      const pdfBuffer = await generateInvoicePDFBuffer({
        ...updatedPop,
        items,
        subTotal,
        totalAmount: updatedFields.totalAmount,
      });

      // Upload updated PDF to AWS S3
      const fileName = `${existing.invoiceNumber}.pdf`;
      try {
        // Delete old S3 file if it exists
        if (existing.pdfUrl) {
          await deleteFileFromS3(existing.pdfUrl);
        }
        pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "invoices");
        logger.info(`Updated invoice PDF uploaded to S3: ${pdfUrl}`);
      } catch (uploadError) {
        console.error("❌ S3 upload failed:", uploadError.message);
        throw new Error("Failed to upload updated invoice to cloud storage");
      }
      updatedFields.pdfUrl = pdfUrl;
    }

    const updated = await prisma.invoice.update({
      where: { id: req.params.id },
      data: updatedFields,
      include: {
        customer: { select: { name: true, email: true, phone: true } },
        items: true,
      },
    });

    return res.json({
      success: true,
      message: "Invoice updated successfully",
      invoice: updated,
    });
  } catch (err) {
    return handleError(res, err, "Error updating invoice");
  }
};

// DELETE
export const deleteInvoice = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    // Accept either userId (regular user) or employeeId (employee)
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id } = req.params;
    const invoice = await prisma.invoice.findUnique({
      where: { id },
      include: { items: true },
    });

    if (!invoice)
      return res.status(404).json({ success: false, message: "Invoice not found" });

    if (invoice.companyId !== companyId)
      return res.status(403).json({ success: false, message: "Unauthorized" });

    // Restore stock before deleting using InventoryService
    await prisma.$transaction(async (tx) => {
      await InventoryService.revertMovement(tx, {
        referenceType: 'invoice',
        referenceId: invoice.invoiceNumber,
        companyId,
        createdById: userId || employeeId,
        notes: `Stock restoration due to deletion of Invoice ${invoice.invoiceNumber}`
      });

      await tx.invoiceItem.deleteMany({ where: { invoiceId: id } });
      await tx.invoice.delete({ where: { id } });
    });

    if (invoice.pdfUrl) {
      try {
        await deleteFileFromS3(invoice.pdfUrl);
        logger.info(`Deleted S3 PDF: ${invoice.pdfUrl}`);
      } catch (deleteError) {
        console.warn("⚠️ Failed to delete S3 PDF:", deleteError.message);
      }
    }

    return res.status(200).json({
      success: true,
      message: "Invoice and PDF deleted successfully (Stock restored)",
    });
  } catch (err) {
    return handleError(res, err, "Failed to delete invoice");
  }
};

// SEND INVOICE
export const sendInvoiceToCustomer = async (req, res) => {
  try {
    const { id: invoiceId } = req.params;
    const { channels = 'both', template = 'modern' } = req.body;

    let invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { customer: true, company: true, items: true },
    });

    if (!invoice)
      return res.status(404).json({ success: false, message: "Invoice not found" });

    // Force regenerate PDF if a specific template is requested, or if missing
    // This ensures the customer gets the style selected in the share dialog
    const shouldRegenerate = !invoice.pdfUrl || template === 'classic' || (template === 'modern' && invoice.pdfUrl.includes('classic'));

    if (shouldRegenerate) {
      try {
        const pdfBuffer = await generateInvoicePDFBuffer(invoice, template);
        const fileName = `${invoice.invoiceNumber}${template === 'classic' ? '-classic' : ''}.pdf`;
        const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "invoices");

        await prisma.invoice.update({
          where: { id: invoiceId },
          data: { pdfUrl }
        });

        invoice.pdfUrl = pdfUrl;
        logger.info(`Generated ${template} PDF for invoice ${invoice.invoiceNumber}`);
      } catch (pdfError) {
        console.error(`❌ Failed to generate ${template} PDF:`, pdfError.message);
        return res.status(400).json({ success: false, message: "Invoice PDF generation failed" });
      }
    }

    // ✅ Auto-generate payment link if invoice is unpaid and doesn't have one
    if ((invoice.status === "Unpaid" || invoice.status === "draft") && !invoice.paymentLink) {
      try {
        const { PaymentService } = await import('../../services/payment/paymentService.js');
        const paymentService = new PaymentService();
        const paymentLinkData = await paymentService.createPaymentLink(invoiceId, invoice.companyId);

        // Update invoice with payment link
        await prisma.invoice.update({
          where: { id: invoiceId },
          data: {
            paymentLink: paymentLinkData.paymentLink,
            paymentLinkExpiry: paymentLinkData.expiryDate
          },
        });

        // Refetch invoice with updated payment link
        invoice = await prisma.invoice.findUnique({
          where: { id: invoiceId },
          include: { customer: true, company: true },
        });

        logger.info(`Payment link auto-generated for invoice ${invoice.invoiceNumber}`);
      } catch (error) {
        console.error('⚠️ Failed to auto-generate payment link:', error.message);
        // Continue sending email even if payment link generation fails
      }
    }

    // Update status to Unpaid and set sentAt BEFORE sending email
    await prisma.invoice.update({
      where: { id: invoiceId },
      data: { status: "Unpaid", sentAt: new Date() },
    });

    // ✅ AUTO-SCHEDULE REMINDERS when invoice is sent
    if (invoice.dueDate && (invoice.customer?.phone || invoice.customerPhone)) {
      try {
        // Import and use local auto-schedule service (unified backend)
        const { autoScheduleInvoiceReminders } = await import('../../services/reminder/autoScheduleService.js');
        const autoScheduleResult = await autoScheduleInvoiceReminders(invoiceId, invoice.companyId, {
          preset: 'GENTLE_ESCALATION',
          channel: 'whatsapp'
        });

        if (autoScheduleResult.success) {
          // console.log(`✅ Auto-scheduled ${autoScheduleResult.count || 0} reminders for invoice ${invoice.invoiceNumber}`);
        } else {
          // console.log(`⚠️ Auto-schedule skipped: ${autoScheduleResult.message}`);
        }
      } catch (reminderError) {
        console.error('⚠️ Failed to auto-schedule reminders:', reminderError.message);
        // Continue even if reminder scheduling fails
      }
    } else {
      // console.log(`ℹ️ Skipping auto-schedule: No due date or customer phone for invoice ${invoice.invoiceNumber}`);
    }

    // Refetch invoice with updated status
    invoice = await prisma.invoice.findUnique({
      where: { id: invoiceId },
      include: { customer: true, company: true },
    });

    // Send email with updated invoice (including payment link and correct status)
    await sendInvoiceNotification(invoice, channels);

    return res.status(200).json({
      success: true,
      message: "Invoice sent to customer",
    });
  } catch (error) {
    console.error("❌ Error sending invoice:", error);
    return res.status(500).json({
      success: false,
      message: "Failed to send invoice",
      error: error.message,
    });
  }
};

// DOWNLOAD
export const downloadInvoice = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    // Accept either userId (regular user) or employeeId (employee)
    if ((!userId && !employeeId) || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { id } = req.params;
    const invoice = await prisma.invoice.findUnique({ where: { id } });

    if (!invoice)
      return res.status(404).json({ success: false, message: "Not found" });

    if (invoice.companyId !== companyId)
      return res.status(403).json({ success: false, message: "Forbidden" });

    // Auto-generate PDF if missing (fallback for older invoices or failed generation)
    if (!invoice.pdfUrl) {
      try {
        // console.log(`ℹ️ PDF missing for invoice ${invoice.invoiceNumber}. Attempting auto-generation fallback...`);
        // Refetch with full details needed for PDF
        const fullInvoice = await prisma.invoice.findUnique({
          where: { id },
          include: { customer: true, items: true, company: true },
        });

        const pdfBuffer = await generateInvoicePDFBuffer(fullInvoice);
        const fileName = `${invoice.invoiceNumber}.pdf`;
        const pdfUrl = await uploadBufferToS3(pdfBuffer, fileName, "invoices");

        await prisma.invoice.update({
          where: { id },
          data: {
            pdfUrl,
            pdfStatus: "ready",
            pdfGeneratedAt: new Date()
          },
        });

        invoice.pdfUrl = pdfUrl;
        // console.log(`✅ Auto-generated missing PDF for invoice ${invoice.invoiceNumber}`);
      } catch (pdfError) {
        console.error("❌ Failed to auto-generate missing PDF:", pdfError.message);
        return res.status(400).json({ success: false, message: "Invoice PDF generation failed" });
      }
    }

    // Handle S3/cloud storage URLs - generate pre-signed URL for secure download
    try {
      // Generate a pre-signed URL that expires in 5 minutes (300 seconds)
      const presignedUrl = await generateDownloadUrl(invoice.pdfUrl, 300);
      // console.log(`✅ Generated pre-signed URL for invoice ${invoice.invoiceNumber}`);

      // Return the pre-signed URL (frontend will open it in new tab/window)
      return res.json({
        success: true,
        downloadUrl: presignedUrl,
        invoiceNumber: invoice.invoiceNumber,
        expiresIn: 300 // 5 minutes
      });
    } catch (error) {
      console.error("❌ Failed to generate pre-signed URL:", error.message);
      return res.status(500).json({
        success: false,
        message: "Failed to generate download link"
      });
    }
  } catch (err) {
    console.error("Download error:", err);
    res.status(500).json({
      success: false,
      message: "Error downloading invoice PDF",
    });
  }
};

// RECORD PAYMENT
export const recordPayment = async (req, res) => {
  try {
    const { userId, companyId } = req.auth;

    // Accept either userId (regular user) or employeeId (employee)
    if (!userId || !companyId)
      return res.status(401).json({ success: false, message: "Unauthorized" });

    const { amount, method = 'Cash', transactionId, notes } = req.body;
    const invoice = await findInvoiceForUser(req.params.id, companyId);

    if (!invoice)
      return res.status(404).json({ success: false, message: "Invoice not found" });

    if (!amount || amount <= 0)
      return res.status(400).json({ success: false, message: "Invalid payment amount" });

    if (amount > invoice.totalAmount)
      return res.status(400).json({
        success: false,
        message: "Payment exceeds invoice amount",
      });

    // STRICT: Check bank account exists BEFORE processing payment
    const bankTransactionAutoService = (await import("../../services/banking/bankTransactionAutoService.js")).default;
    try {
      await bankTransactionAutoService.getPrimaryBankAccount(companyId, prisma, true);
    } catch (bankError) {
      return res.status(400).json({
        success: false,
        message: bankError.message,
        errorType: "BANK_ACCOUNT_REQUIRED"
      });
    }

    // 1. Generate Receipt Number and PDF
    const receiptNumber = await DocumentNumberService.generateNextNumber(prisma, companyId, 'PAYMENT_RECEIPT');

    // Re-fetch populated invoice for receipt generation
    const fullInvoice = await prisma.invoice.findUnique({
      where: { id: invoice.id },
      include: { customer: true, company: true }
    });

    let receiptUrl = null;
    try {
      const pdfBuffer = await generatePaymentReceiptPDFBuffer(
        { amount: Number(amount), completedAt: new Date(), receiptNumber: receiptNumber }, // Mock payment object for template
        fullInvoice,
        fullInvoice.company
      );
      const fileName = `RECEIPT_${receiptNumber}.pdf`;
      receiptUrl = await uploadBufferToS3(pdfBuffer, fileName, "receipts");
      logger.info(`✅ Manual Receipt PDF generated and uploaded: ${receiptUrl}`);
    } catch (receiptError) {
      logger.error(`⚠️ Manual Receipt generation failed for invoice ${invoice.invoiceNumber}: ${receiptError.message}`);
    }

    // Create Payment record so it shows up in Payments list
    const payment = await prisma.payment.create({
      data: {
        invoiceId: invoice.id,
        companyId,
        customerId: invoice.customerId,
        amount: Number(amount),
        currency: invoice.currency || 'INR',
        status: 'Success',
        gateway: 'Manual',
        method: method,
        receiptNumber: receiptNumber,
        receiptUrl: receiptUrl,
        gatewayPaymentId: transactionId || null,
        metadata: notes ? { notes } : null,
        initiatedAt: new Date(),
        completedAt: new Date(),
      }
    });

    // Calculate total paid from all successful payments
    const allPayments = await prisma.payment.aggregate({
      where: {
        invoiceId: invoice.id,
        status: 'Success'
      },
      _sum: { amount: true }
    });

    const newPaidAmount = allPayments._sum.amount || 0;
    const newStatus = newPaidAmount >= invoice.totalAmount ? "Paid" : "PartiallyPaid";

    await prisma.invoice.update({
      where: { id: req.params.id },
      data: {
        status: newStatus,
        paidAmount: newPaidAmount,
        paidAt: new Date()
      },
    });

    // Create journal entry for the payment (updates Account balances for Reports)
    try {
      await doubleEntryService.createCustomerPaymentEntry(
        {
          id: payment.id,
          amount: Number(amount),
          invoice,
          customerName: invoice.customer?.name,
          completedAt: new Date(),
        },
        companyId,
        userId
      );
      // console.log(`✅ Journal entry created for manual payment: ₹${amount} on Invoice ${invoice.invoiceNumber}`);
    } catch (journalError) {
      console.error("⚠️ Journal entry creation failed (payment still recorded):", journalError.message);
    }

    // Create bank deposit transaction
    try {
      await bankTransactionAutoService.createFromCustomerPayment(
        {
          id: payment.id,
          amount: Number(amount),
          invoice,
          invoiceId: invoice.id,
          customerName: invoice.customer?.name,
          completedAt: new Date(),
        },
        companyId
      );
      // console.log(`✅ Bank deposit created for payment: ₹${amount} on Invoice ${invoice.invoiceNumber}`);
    } catch (bankError) {
      console.error("⚠️ Bank deposit creation failed:", bankError.message);
      // Don't fail the payment - bank account check already passed
    }

    const updatedInvoice = await findInvoiceForUser(req.params.id, companyId);

    // Presign secure URLs
    if (updatedInvoice.pdfUrl) updatedInvoice.pdfUrl = await generateDownloadUrl(updatedInvoice.pdfUrl);
    if (payment.receiptUrl) payment.receiptUrl = await generateDownloadUrl(payment.receiptUrl);

    return res.json({
      success: true,
      message: "Payment recorded",
      invoice: updatedInvoice,
      payment: payment,
    });
  } catch (err) {
    return handleError(res, err, "Error recording payment");
  }
};

export default {
  createInvoice,
  getAllInvoices,
  getInvoiceById,
  updateInvoice,
  deleteInvoice,
  sendInvoiceToCustomer,
  downloadInvoice,
  recordPayment,
};
