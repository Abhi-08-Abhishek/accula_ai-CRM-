
import puppeteer from 'puppeteer';
import QRCode from 'qrcode';
import { invoiceTemplate } from '../../templates/invoice/invoiceTemplate.js';
import { classicInvoiceTemplate } from '../../templates/invoice/classicInvoiceTemplate.js';
import { genericDocumentTemplate } from '../../templates/invoice/genericDocumentTemplate.js';
import { paymentAdviceTemplate } from '../../templates/vendor/paymentAdviceTemplate.js';
import { vendorStatementTemplate } from '../../templates/vendor/vendorStatementTemplate.js';
import { vendorCreditTemplate } from '../../templates/vendor/vendorCreditTemplate.js';
import { customerStatementTemplate } from '../../templates/customer/customerStatementTemplate.js';
import { logisticsTemplate } from '../../templates/logistics/logisticsTemplate.js';
import { generateUPIString } from './currencyUtils.js';
import { getPresignedUrl } from '../media/mediaUploadService.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('pdf-generator');

class PDFGenerator {
  constructor() {
    this.browser = null;
  }

  /**
   * Initialize Puppeteer browser instance
   */
  async init() {
    if (this.browser) {
      // Check if browser is still responsive
      if (!this.browser.isConnected()) {
        logger.warn('Puppeteer browser disconnected, relaunching...');
        this.browser = null;
      }
    }

    if (!this.browser) {
      this.browser = await puppeteer.launch({
        headless: 'new',
        args: [
          '--no-sandbox',
          '--disable-setuid-sandbox',
          '--disable-dev-shm-usage',
          '--disable-gpu',
          '--disable-accelerated-2d-canvas',
        ]
      });
    }
    return this.browser;
  }

  /**
   * Generate PDF from HTML content
   * @param {string} html - HTML content
   * @param {Object} options - PDF options
   * @returns {Buffer} - PDF buffer
   */
  async generatePDFFromHTML(html, options = {}, retries = 1) {
    let browser;
    let page;

    try {
      browser = await this.init();
      page = await browser.newPage();

      // Set content with timeout
      await page.setContent(html, {
        waitUntil: ['load', 'networkidle0'],
        timeout: 30000
      });

      // Wait for fonts to load
      await page.evaluateHandle('document.fonts.ready');

      // Generate PDF with A4 format
      const pdfData = await page.pdf({
        format: 'A4',
        printBackground: true,
        margin: {
          top: '20px',
          right: '20px',
          bottom: '20px',
          left: '20px'
        },
        ...options
      });

      // Ensure we return a proper Node.js Buffer (Puppeteer may return Uint8Array)
      const pdfBuffer = Buffer.isBuffer(pdfData) ? pdfData : Buffer.from(pdfData);

      logger.info(`PDF generated, size: ${(pdfBuffer.length / 1024).toFixed(2)} KB`);

      return pdfBuffer;
    } catch (error) {
      if (page) await page.close().catch(() => { });

      // Check for connection errors
      const isConnectionError = error.message.includes('Connection closed') ||
        error.message.includes('Protocol error') ||
        error.message.includes('Target closed');

      if (isConnectionError && retries > 0) {
        logger.warn(`PDF generation failed due to connection error, retrying... (${retries} attempts left)`);
        await this.close(); // Force close the zombie browser
        return this.generatePDFFromHTML(html, options, retries - 1);
      }

      throw error;
    } finally {
      if (page && !page.isClosed()) await page.close().catch(() => { });
    }
  }

  /**
   * Generate Invoice PDF using selected template
   * @param {Object} invoiceData - Invoice data
   * @param {string} template - 'modern' or 'classic'
   * @returns {Buffer} - PDF buffer
   */
  async generateInvoicePDF(invoiceData, template = 'modern') {
    const templateFn = template === 'classic' ? classicInvoiceTemplate : invoiceTemplate;
    const html = templateFn(invoiceData);
    return this.generatePDFFromHTML(html);
  }

  /**
   * Generate Vendor Credit (Debit Note) PDF
   * @param {Object} creditData - Vendor credit data
   * @returns {Buffer} - PDF buffer
   */
  async generateVendorCreditPDF(creditData) {
    const html = vendorCreditTemplate(creditData);
    return this.generatePDFFromHTML(html);
  }

  /**
   * Generate Estimate PDF
   * @param {Object} estimate - Estimate data
   * @returns {Buffer} - PDF buffer
   */
  async generateEstimatePDF(estimate) {
    const html = genericDocumentTemplate(estimate, 'Quotation');
    return this.generatePDFFromHTML(html);
  }

  /**
   * Generate Sales Order PDF
   * @param {Object} order - Sales Order data
   * @returns {Buffer} - PDF buffer
   */
  async generateSalesOrderPDF(order) {
    const html = genericDocumentTemplate(order, 'Sales Order');
    return this.generatePDFFromHTML(html);
  }

  /**
   * Generate Purchase Order PDF
   * @param {Object} order - Purchase Order data
   * @returns {Buffer} - PDF buffer
   */
  async generatePurchaseOrderPDF(order) {
    const html = genericDocumentTemplate(order, 'Purchase Order');
    return this.generatePDFFromHTML(html);
  }

  /**
   * Close browser instance
   */
  async close() {
    if (this.browser) {
      await this.browser.close();
      this.browser = null;
    }
  }
}

// Singleton instance
const pdfGenerator = new PDFGenerator();

// Cleanup on process exit
process.on('exit', () => {
  pdfGenerator.close();
});

process.on('SIGINT', async () => {
  await pdfGenerator.close();
  process.exit();
});

process.on('SIGTERM', async () => {
  await pdfGenerator.close();
  process.exit();
});

import { generatePaymentReceipt } from './receiptGenerator.js';

/**
 * Generate Invoice PDF Buffer
 * @param {Object} invoice - Invoice data
 * @param {string} template - Template name ('modern' or 'classic')
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generateInvoicePDFBuffer = async (invoice, template = 'modern') => {
  try {
    // Generate QR code for UPI payment or verification
    let qrCodeDataUrl = null;

    // Priority 1: UPI Payment QR (if company has UPI ID)
    if (invoice.company?.upiId && invoice.totalAmount && Number(invoice.totalAmount) < 50000) {
      const upiString = generateUPIString({
        upiId: invoice.company.upiId,
        name: invoice.company.name,
        amount: invoice.totalAmount,
        transactionNote: `Payment for Invoice ${invoice.invoiceNumber}`
      });

      if (upiString) {
        qrCodeDataUrl = await QRCode.toDataURL(upiString, {
          errorCorrectionLevel: 'M',
          type: 'image/png',
          width: 200,
          margin: 1
        });
      }
    }

    // Inject QR code into invoice data
    const enrichedCompany = invoice.company ? { ...invoice.company } : {};
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        console.warn(`⚠️ Failed to generate presigned URL for logo:`, err.message);
      }
    }

    const enrichedInvoice = {
      ...invoice,
      company: enrichedCompany,
      qrCodeDataUrl
    };

    const pdfBuffer = await pdfGenerator.generateInvoicePDF(enrichedInvoice, template);
    return pdfBuffer;
  } catch (error) {
    logger.error('PDF Generation Error:', error);
    throw error;
  }
};

/**
 * Generate Vendor Credit PDF Buffer
 * @param {Object} credit - Vendor credit data
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generateVendorCreditPDFBuffer = async (credit) => {
  try {
    // Enrich company with presigned logo
    const enrichedCompany = { ...(credit.company || {}) };
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for credit logo: ${err.message}`);
      }
    }
    if (enrichedCompany.signatureUrl) {
      try {
        enrichedCompany.signatureUrl = await getPresignedUrl(enrichedCompany.signatureUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for credit signature: ${err.message}`);
      }
    }

    const enrichedCredit = {
      ...credit,
      company: enrichedCompany
    };

    const pdfBuffer = await pdfGenerator.generateVendorCreditPDF(enrichedCredit);
    return pdfBuffer;
  } catch (error) {
    logger.error('Vendor Credit PDF Generation Error:', error);
    throw error;
  }
};

/**
 * Generate Payment Receipt PDF Buffer
 * @param {Object} payment - Payment data
 * @param {Object} invoice - Invoice data
 * @param {Object} company - Company data
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generatePaymentReceiptPDFBuffer = async (payment, invoice, company) => {
  try {
    // Convert S3 logo to presigned URL
    const enrichedCompany = { ...company };
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        console.warn(`⚠️ Failed to generate presigned URL for receipt logo:`, err.message);
      }
    }

    const html = generatePaymentReceipt(payment, invoice, enrichedCompany);
    const pdfBuffer = await pdfGenerator.generatePDFFromHTML(html);
    return pdfBuffer;
  } catch (error) {
    logger.error('Receipt PDF Generation Error:', error);
    throw error;
  }
};

/**
 * Generate Vendor Payment Advice PDF Buffer
 * @param {Object} payment - Vendor Payment data
 * @param {Object} company - Company data
 * @param {Object} vendor - Vendor data
 * @param {Object} purchaseOrder - Purchase Order data (optional)
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generateVendorPaymentAdvicePDFBuffer = async (payment, company, vendor, purchaseOrder) => {
  try {
    // Enrich company with presigned logo and signature
    const enrichedCompany = { ...company };
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for advice logo: ${err.message}`);
      }
    }
    if (enrichedCompany.signatureUrl) {
      try {
        enrichedCompany.signatureUrl = await getPresignedUrl(enrichedCompany.signatureUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for advice signature: ${err.message}`);
      }
    }

    const html = paymentAdviceTemplate({
      ...payment,
      company: enrichedCompany,
      vendor,
      purchaseOrder
    });

    const pdfBuffer = await pdfGenerator.generatePDFFromHTML(html);
    return pdfBuffer;
  } catch (error) {
    logger.error('Vendor Payment Advice PDF Generation Error:', error);
    throw error;
  }
};

/**
 * Generate Vendor Statement PDF Buffer
 * @param {Object} data - Statement data (vendor, company, statement, period, openingBalance, closingBalance, summary)
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generateVendorStatementPDFBuffer = async (data) => {
  try {
    const { company } = data;

    // Enrich company with presigned logo
    const enrichedCompany = { ...company };
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for statement logo: ${err.message}`);
      }
    }

    const html = vendorStatementTemplate({
      ...data,
      company: enrichedCompany
    });

    const pdfBuffer = await pdfGenerator.generatePDFFromHTML(html);
    return pdfBuffer;
  } catch (error) {
    logger.error('Vendor Statement PDF Generation Error:', error);
    throw error;
  }
};

/**
 * Generate Customer Statement PDF Buffer
 * @param {Object} data - Statement data (customer, company, statement, period, openingBalance, closingBalance, summary)
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generateCustomerStatementPDFBuffer = async (data) => {
  try {
    const { company } = data;

    // Enrich company with presigned logo
    const enrichedCompany = { ...company };
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for customer statement logo: ${err.message}`);
      }
    }

    const html = customerStatementTemplate({
      ...data,
      company: enrichedCompany
    });

    const pdfBuffer = await pdfGenerator.generatePDFFromHTML(html);
    return pdfBuffer;
  } catch (error) {
    logger.error('Customer Statement PDF Generation Error:', error);
    throw error;
  }
};

/**
 * Generate Estimate PDF Buffer
 * @param {Object} estimate - Estimate data
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generateEstimatePDFBuffer = async (estimate) => {
  try {
    const enrichedCompany = { ...(estimate.company || {}) };
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for estimate logo: ${err.message}`);
      }
    }
    const pdfBuffer = await pdfGenerator.generateEstimatePDF({ ...estimate, company: enrichedCompany });
    return pdfBuffer;
  } catch (error) {
    logger.error('Estimate PDF Generation Error:', error);
    throw error;
  }
};

/**
 * Generate Sales Order PDF Buffer
 * @param {Object} order - Sales Order data
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generateSalesOrderPDFBuffer = async (order) => {
  try {
    const enrichedCompany = { ...(order.company || {}) };
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for sales order logo: ${err.message}`);
      }
    }
    const pdfBuffer = await pdfGenerator.generateSalesOrderPDF({ ...order, company: enrichedCompany });
    return pdfBuffer;
  } catch (error) {
    logger.error('Sales Order PDF Generation Error:', error);
    throw error;
  }
};

/**
 * Generate Purchase Order PDF Buffer
 * @param {Object} order - Purchase Order data
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generatePurchaseOrderPDFBuffer = async (order) => {
  try {
    const enrichedCompany = { ...(order.company || {}) };
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for purchase order logo: ${err.message}`);
      }
    }
    const pdfBuffer = await pdfGenerator.generatePurchaseOrderPDF({ ...order, company: enrichedCompany });
    return pdfBuffer;
  } catch (error) {
    logger.error('Purchase Order PDF Generation Error:', error);
    throw error;
  }
};

/**
 * Generate Logistics Document PDF Buffer (Gate Pass, Loading Advice, Dispatch Order)
 * @param {Object} data - Logistics data
 * @param {string} type - Document type
 * @returns {Promise<Buffer>} - PDF buffer
 */
export const generateLogisticsPDFBuffer = async (data, type = 'Gate Pass') => {
  try {
    const enrichedCompany = { ...(data.company || {}) };
    if (enrichedCompany.logoUrl) {
      try {
        enrichedCompany.logoUrl = await getPresignedUrl(enrichedCompany.logoUrl);
      } catch (err) {
        logger.warn(`Failed to generate presigned URL for logistics logo: ${err.message}`);
      }
    }
    
    const html = logisticsTemplate({ ...data, company: enrichedCompany }, type);
    const pdfBuffer = await pdfGenerator.generatePDFFromHTML(html);
    return pdfBuffer;
  } catch (error) {
    logger.error(`Logistics PDF Generation Error (${type}):`, error);
    throw error;
  }
};

export { PDFGenerator };
export default pdfGenerator;
