/**
 * PDF Generator Utility
 * Uses Puppeteer to generate PDFs from HTML templates
 */

import puppeteer from 'puppeteer';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('admin-pdf-generator');
import invoiceTemplate from '../../templates/invoice/invoiceTemplate.js';

class PDFGenerator {
    constructor() {
        this.browser = null;
    }

    /**
     * Initialize Puppeteer browser
     */
    async init() {
        if (!this.browser) {
            try {
                logger.info('Initializing Puppeteer browser...');

                const launchOptions = {
                    headless: true, // Use 'true' instead of 'new' for better compatibility
                    args: [
                        '--no-sandbox',
                        '--disable-setuid-sandbox',
                        '--disable-dev-shm-usage',
                        '--disable-gpu',
                        '--disable-software-rasterizer',
                        '--disable-extensions',
                    ]
                };

                this.browser = await puppeteer.launch(launchOptions);
                logger.info('Puppeteer browser initialized successfully');
            } catch (error) {
                console.error('❌ Failed to initialize Puppeteer browser:', error.message);
                throw new Error(`Puppeteer initialization failed: ${error.message}`);
            }
        }
        return this.browser;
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

    /**
     * Generate PDF from HTML content
     * @param {string} html - HTML content
     * @param {Object} options - PDF options
     * @returns {Buffer} - PDF buffer
     */
    async generatePDFFromHTML(html, options = {}) {
        const browser = await this.init();
        const page = await browser.newPage();

        try {
            // Set content with timeout
            await page.setContent(html, {
                waitUntil: ['load', 'networkidle0'],
                timeout: 30000
            });

            // Wait for fonts to load
            await page.evaluateHandle('document.fonts.ready');

            // Generate PDF
            const pdfBuffer = await page.pdf({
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

            return pdfBuffer;
        } finally {
            await page.close();
        }
    }

    /**
     * Generate Invoice PDF
     * @param {Object} invoiceData - Invoice data
     * @returns {Buffer} - PDF buffer
     */
    async generateInvoicePDF(invoiceData) {
        const html = invoiceTemplate(invoiceData);
        return this.generatePDFFromHTML(html);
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

export { PDFGenerator };
export default pdfGenerator;
