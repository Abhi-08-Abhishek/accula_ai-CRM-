/**
 * GSTR-1 PDF Generator using Puppeteer
 * Generates modern, professional GSTR-1 reports from HTML templates
 */

import puppeteer from 'puppeteer';
import prisma from '../../utils/prisma.js';
import { gstr1Template } from '../../templates/gst-ai/gstr1Template.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('GSTR1PDFGenerator');

class PDFGenerator {
    constructor() {
        this.browser = null;
    }

    async init() {
        if (!this.browser) {
            logger.info('🚀 Launching Puppeteer browser...');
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
            logger.info('✅ Puppeteer browser launched');
        }
        return this.browser;
    }

    async generatePDFFromHTML(html) {
        const browser = await this.init();
        const page = await browser.newPage();

        try {
            logger.info('📄 Setting page content...');
            await page.setContent(html, {
                waitUntil: ['load', 'networkidle0'],
                timeout: 30000
            });

            // Wait for fonts to load
            await page.evaluateHandle('document.fonts.ready');

            logger.info('🖨️ Generating PDF...');
            const pdfBuffer = await page.pdf({
                format: 'A4',
                printBackground: true,
                margin: {
                    top: '15px',
                    right: '15px',
                    bottom: '15px',
                    left: '15px'
                }
            });

            // Ensure we return a proper Buffer
            const buffer = Buffer.from(pdfBuffer);
            logger.info(`✅ PDF generated, size: ${buffer.length} bytes`);
            return buffer;
        } catch (error) {
            logger.error('❌ Error generating PDF:', error);
            throw error;
        } finally {
            await page.close();
        }
    }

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
process.on('exit', () => pdfGenerator.close());
process.on('SIGINT', async () => { await pdfGenerator.close(); process.exit(); });
process.on('SIGTERM', async () => { await pdfGenerator.close(); process.exit(); });

export class GSTR1PDFGenerator {
    constructor(reportId) {
        this.reportId = reportId;
    }

    async generate() {
        logger.info('📊 Fetching GSTR-1 report from database...');

        const report = await prisma.gSTReport.findUnique({
            where: { id: this.reportId },
            include: {
                company: {
                    select: {
                        name: true,
                        gstin: true,
                        addressLine1: true,
                        addressLine2: true,
                        city: true,
                        state: true,
                        zipcode: true
                    }
                }
            }
        });

        if (!report) {
            throw new Error('Report not found');
        }

        logger.info('📄 Generating GSTR-1 PDF for report:', this.reportId);
        logger.info('  - Period:', report.period);
        logger.info('  - Total Sales:', report.totalSales);
        logger.info('  - Total GST:', report.totalGST);
        logger.info('  - B2B Invoices:', Array.isArray(report.b2bInvoices) ? report.b2bInvoices.length : 0);
        logger.info('  - B2C Invoices:', Array.isArray(report.b2cInvoices) ? report.b2cInvoices.length : 0);
        logger.info('  - HSN Summary:', Array.isArray(report.hsnSummary) ? report.hsnSummary.length : 0);

        try {
            // Generate HTML from template
            logger.info('🎨 Generating HTML template...');
            const html = gstr1Template(report);

            if (!html || html.length < 100) {
                throw new Error('HTML template generation failed - template is empty or too short');
            }

            logger.info(`📝 HTML template generated, length: ${html.length} characters`);

            // Generate PDF using Puppeteer
            const pdfBuffer = await pdfGenerator.generatePDFFromHTML(html);

            if (!pdfBuffer || pdfBuffer.length < 1000) {
                throw new Error('PDF generation failed - buffer is empty or too small');
            }

            logger.info('✅ GSTR-1 PDF generated successfully');
            return pdfBuffer;
        } catch (error) {
            logger.error('❌ Error generating GSTR-1 PDF:', error);
            throw error;
        }
    }

    // Helper methods for formatting (used if needed elsewhere)
    formatCurrency(amount) {
        return new Intl.NumberFormat('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }).format(amount || 0);
    }

    formatPeriod(period) {
        if (!period) return 'N/A';
        const [month, year] = period.split('-');
        const date = new Date(year, month - 1);
        return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    }
}

export default GSTR1PDFGenerator;
