import prisma from "../../utils/prisma.js";
import { getPresignedUrl } from "../../utils/media/mediaUploadService.js";
import { notifyCustomerAdded, notifyCustomerUpdated } from "../../services/notification/notificationEventEmitter.js";
import { generateCustomerStatementPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { sendEmailWithAttachment } from "../../utils/report/sendEmail.js";
import { ReportHistoryService } from "../../services/reports/ReportHistoryService.js";
import { ReportingEngine } from "../../services/reporting/ReportingEngine.js";


// // Get a customer by ID (must belong to user + active company)
export const getCustomerById = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    const customer = await prisma.customer.findFirst({
      where: { id: req.params.id, companyId },
    });

    if (!customer)
      return res.status(404).json({ success: false, message: "Customer not found" });

    if (customer.profileImageUrl) {
      customer.profileImageUrl = await getPresignedUrl(customer.profileImageUrl);
    }

    res.json({ success: true, customer });
  } catch (err) {
    console.error("getCustomerById error:", err);
    res.status(500).json({ success: false, message: "Error fetching customer" });
  }
};

// Update a customer for active company
export const updateCustomer = async (req, res) => {
  try {

    const { userId, employeeId, companyId } = req.auth;

    const { name, email, phone, address, city, state, pincode, country, gstin, pan, tradeName, preferredLanguage, tcsApplicable, tcsSection, tcsRate } = req.body;

    const existing = await prisma.customer.findFirst({
      where: { id: req.params.id, companyId },
    });

    if (!existing)
      return res.status(404).json({ success: false, message: "Customer not found" });

    const updated = await prisma.customer.update({
      where: { id: req.params.id },
      data: { name, email, phone, address, city, state, pincode, country, gstin, pan, tradeName, preferredLanguage, whatsappEnabled: req.body.whatsappEnabled, tcsApplicable, tcsSection, tcsRate },
    });

    if (updated.profileImageUrl) {
      updated.profileImageUrl = await getPresignedUrl(updated.profileImageUrl);
    }

    res.json({ success: true, message: "Customer updated successfully", customer: updated });

    // Trigger notification
    notifyCustomerUpdated({
      companyId,
      userId,
      employeeId,
      customer: updated
    }).catch(err => console.error("Notification trigger fail:", err));
  } catch (err) {
    console.error("updateCustomer error:", err);
    res.status(500).json({ success: false, message: "Error updating customer", error: err.message });
  }
};

// Delete a customer for active company
export const deleteCustomer = async (req, res) => {
  try {
    const { userId, employeeId, companyId } = req.auth;

    const existing = await prisma.customer.findFirst({
      where: { id: req.params.id, companyId },
    });

    if (!existing)
      return res.status(404).json({ success: false, message: "Customer not found" });

    await prisma.customer.delete({ where: { id: req.params.id } });

    res.json({ success: true, message: "Customer deleted successfully" });
  } catch (err) {
    console.error("deleteCustomer error:", err);
    res.status(500).json({ success: false, message: "Error deleting customer" });
  }
};



export const createCustomer = async (req, res) => {
  try {
    const { name, email, phone, address, city, state, pincode, country, gstin, pan, tradeName, preferredLanguage, tcsApplicable, tcsSection, tcsRate } = req.body;
    const { userId, employeeId, companyId } = req.auth;

    if (!companyId)
      return res.status(400).json({ success: false, message: "No active company selected" });

    // Handle createdById: use userId if available, otherwise lookup company creator
    let createdById = userId;
    if (!createdById) {
      // Employee doesn't have userId, use company's creator
      const company = await prisma.company.findUnique({
        where: { id: companyId },
        select: { createdById: true }
      });
      if (!company || !company.createdById) {
        return res.status(400).json({ success: false, message: "Company creator not found" });
      }
      createdById = company.createdById;
    }

    const customer = await prisma.customer.create({
      data: {
        name,
        email,
        phone,
        address,
        city,
        state,
        pincode,
        country,
        gstin,
        pan,
        tradeName,
        createdById,
        companyId,
        preferredLanguage,
        tcsApplicable,
        tcsSection,
        tcsRate,
      },
    });

    if (customer.profileImageUrl) {
      customer.profileImageUrl = await getPresignedUrl(customer.profileImageUrl);
    }

    res.status(201).json({ success: true, customer });

    // Trigger notification
    notifyCustomerAdded({
      companyId,
      userId,
      employeeId,
      customer
    }).catch(err => console.error("Notification trigger fail:", err));
  } catch (err) {
    console.error("❌ createCustomer error:", err.message || err);
    res.status(500).json({ success: false, message: err.message });
  }
};




export const getAllCustomers = async (req, res) => {
  try {
    const { companyId } = req.auth;
    if (!companyId)
      return res.status(401).json({ success: false, message: "Unauthorized or no active company" });

    const customers = await prisma.customer.findMany({
      where: { companyId },
      orderBy: { createdAt: "desc" },
    });

    const customersWithUrl = await Promise.all(customers.map(async (customer) => {
      if (customer.profileImageUrl) {
        customer.profileImageUrl = await getPresignedUrl(customer.profileImageUrl);
      }
      return customer;
    }));

    res.json({ success: true, customers: customersWithUrl });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Get customer summary with statistics
 * GET /api/v1/customers/:id/summary
 */
export const getCustomerSummary = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;

    const customer = await prisma.customer.findFirst({
      where: { id, companyId },
    });

    if (!customer)
      return res.status(404).json({ success: false, message: "Customer not found" });

    if (customer.profileImageUrl) {
      customer.profileImageUrl = await getPresignedUrl(customer.profileImageUrl);
    }

    // Get invoice statistics
    const invoices = await prisma.invoice.findMany({
      where: { customerId: id, companyId },
      select: { id: true, totalAmount: true, status: true, paidAmount: true, createdAt: true }
    });

    // Get payments
    const payments = await prisma.payment.findMany({
      where: { customerId: id, companyId, status: "Success" },
      select: { amount: true, completedAt: true }
    });

    const totalInvoiced = invoices.reduce((sum, inv) => sum + (inv.totalAmount || 0), 0);
    const totalPaid = payments.reduce((sum, p) => sum + (p.amount || 0), 0);
    const outstanding = invoices
      .filter(inv => inv.status !== "paid")
      .reduce((sum, inv) => sum + ((inv.totalAmount || 0) - (inv.paidAmount || 0)), 0);

    const unpaidInvoices = invoices.filter(inv => inv.status !== "paid").length;
    const lastTransaction = invoices.length > 0 ? invoices[0].createdAt : null;

    res.json({
      success: true,
      customer,
      summary: {
        totalInvoiced,
        totalPaid,
        outstanding,
        unpaidInvoices,
        totalInvoices: invoices.length,
        totalPayments: payments.length,
        lastTransaction
      }
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Get all invoices for a customer
 * GET /api/v1/customers/:id/invoices
 */
export const getCustomerInvoices = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;

    const customer = await prisma.customer.findFirst({
      where: { id, companyId },
      select: { id: true, name: true }
    });

    if (!customer)
      return res.status(404).json({ success: false, message: "Customer not found" });

    const invoices = await prisma.invoice.findMany({
      where: { customerId: id, companyId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        invoiceNumber: true,
        issueDate: true,
        dueDate: true,
        totalAmount: true,
        paidAmount: true,
        status: true,
        createdAt: true
      }
    });

    res.json({ success: true, customer, invoices });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Get all payments for a customer
 * GET /api/v1/customers/:id/payments
 */
export const getCustomerPayments = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;

    const customer = await prisma.customer.findFirst({
      where: { id, companyId },
      select: { id: true, name: true }
    });

    if (!customer)
      return res.status(404).json({ success: false, message: "Customer not found" });

    const payments = await prisma.payment.findMany({
      where: { customerId: id, companyId },
      orderBy: { initiatedAt: "desc" },
      include: {
        invoice: {
          select: { invoiceNumber: true }
        }
      }
    });

    res.json({ success: true, customer, payments });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Get customer statement with running balance
 * GET /api/v1/customers/:id/statement
 */
export const getCustomerStatement = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;
    const { from, to } = req.query;

    const data = await ReportingEngine.getCustomerStatementData(companyId, id, { from, to });
    if (data.error) return res.status(404).json({ success: false, message: data.error });

    res.json({
      success: true,
      ...data
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// DOWNLOAD CUSTOMER STATEMENT PDF
export const downloadCustomerStatement = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;
    const { from, to } = req.query;

    const data = await ReportingEngine.getCustomerStatementData(companyId, id, { from, to });
    if (data.error) return res.status(404).json({ success: false, message: data.error });

    const { customer, company, statement, closingBalance, summary } = data;

    const pdfBuffer = await generateCustomerStatementPDFBuffer({
      customer,
      company,
      statement,
      period: { from, to },
      openingBalance: 0,
      closingBalance,
      summary
    });

    const fileName = `Statement_${customer.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;

    // Record in history
    await ReportHistoryService.recordReport({
      companyId,
      buffer: pdfBuffer,
      fileName,
      reportType: "customer-statement-download",
      period: from && to ? `${from} to ${to}` : new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' }),
      metadata: { customerId: id, customerName: customer.name, from, to, action: 'export' },
      folder: 'reports/customers'
    });

    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="${fileName}"`);
    res.send(pdfBuffer);
  } catch (err) {
    console.error("❌ downloadCustomerStatement error:", err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

// EMAIL CUSTOMER STATEMENT
export const emailCustomerStatement = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;
    const { from, to } = req.query;

    const data = await ReportingEngine.getCustomerStatementData(companyId, id, { from, to });
    if (data.error) return res.status(404).json({ success: false, message: data.error });

    const { customer, company, statement, closingBalance, summary } = data;

    if (!customer.email) {
      return res.status(400).json({ success: false, message: "Customer does not have an email address" });
    }

    const pdfBuffer = await generateCustomerStatementPDFBuffer({
      customer,
      company,
      statement,
      period: { from, to },
      openingBalance: 0,
      closingBalance,
      summary
    });

    const periodLabel = from && to ? `${from} to ${to}` : new Date().toLocaleDateString('default', { month: 'long', year: 'numeric' });
    const fileName = `Statement_${customer.name.replace(/\s+/g, '_')}_${new Date().toISOString().split('T')[0]}.pdf`;

    const result = await ReportHistoryService.recordReport({
      companyId,
      buffer: pdfBuffer,
      fileName,
      reportType: "customer-statement-email",
      period: periodLabel,
      sentTo: customer.email,
      metadata: { customerId: id, customerName: customer.name, from, to, action: 'email' },
      folder: 'reports/customers'
    });

    await sendEmailWithAttachment(
      customer.email,
      `Account Statement - ${company.name}`,
      pdfBuffer,
      fileName,
      `<p>Dear ${customer.name},</p><p>Please find attached your account statement from <b>${company.name}</b> for the period ${periodLabel}.</p>`
    );

    res.json({ success: true, message: "Statement emailed successfully", fileUrl: result.fileUrl });
  } catch (err) {
    console.error("❌ emailCustomerStatement error:", err.message);
    res.status(500).json({ success: false, message: err.message });
  }
};

/**
 * Get all documents uploaded by a customer
 * GET /api/v1/customers/:id/documents
 */
export const getCustomerDocuments = async (req, res) => {
  try {
    const { companyId } = req.auth;
    const { id } = req.params;

    const customer = await prisma.customer.findFirst({
      where: { id, companyId },
      select: { id: true, name: true }
    });

    if (!customer)
      return res.status(404).json({ success: false, message: "Customer not found" });

    const documents = await prisma.customerUploadedDocument.findMany({
      where: { customerId: id, companyId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        fileName: true,
        fileType: true,
        fileSize: true,
        documentType: true,
        status: true,
        notes: true,
        createdAt: true
      }
    });

    res.json({ success: true, customer, documents });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
