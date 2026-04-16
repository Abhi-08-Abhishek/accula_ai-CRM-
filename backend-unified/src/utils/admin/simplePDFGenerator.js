/**
 * Simple PDF Generator using PDFKit
 * No browser/Puppeteer required
 */

import PDFDocument from 'pdfkit';

class SimplePDFGenerator {
    /**
     * Format currency in INR
     */
    formatCurrency(amount) {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            minimumFractionDigits: 2
        }).format(amount || 0);
    }

    /**
     * Format date
     */
    formatDate(dateString) {
        return new Date(dateString).toLocaleDateString('en-IN', {
            year: 'numeric',
            month: 'long',
            day: 'numeric'
        });
    }

    /**
     * Generate subscription invoice PDF
     * @param {Object} invoiceData - Invoice data
     * @returns {Promise<Buffer>} - PDF buffer
     */
    async generateInvoicePDF(invoiceData) {
        return new Promise((resolve, reject) => {
            try {
                const {
                    invoiceNumber,
                    createdAt,
                    status,
                    billingPeriodStart,
                    billingPeriodEnd,
                    amount,
                    tax,
                    totalAmount,
                    company,
                    plan
                } = invoiceData;

                // Create PDF document
                const doc = new PDFDocument({ margin: 50 });
                const chunks = [];

                doc.on('data', (chunk) => chunks.push(chunk));
                doc.on('end', () => resolve(Buffer.concat(chunks)));
                doc.on('error', reject);

                // Colors
                const primaryColor = '#6366f1';
                const darkColor = '#1f2937';
                const grayColor = '#6b7280';

                // Header - Logo and Company Name
                doc.fontSize(24)
                    .fillColor(primaryColor)
                    .text('Accula AI', 50, 50);

                doc.fontSize(10)
                    .fillColor(grayColor)
                    .text('Smart Invoice & Transaction Management', 50, 78);

                // Invoice Title (Right side)
                doc.fontSize(28)
                    .fillColor(darkColor)
                    .text('INVOICE', 400, 50, { align: 'right' });

                doc.fontSize(11)
                    .fillColor(grayColor)
                    .text(`# ${invoiceNumber}`, 400, 82, { align: 'right' });

                // Status badge
                const statusColors = {
                    Paid: '#10B981',
                    Pending: '#F59E0B',
                    Overdue: '#EF4444',
                    Cancelled: '#6B7280'
                };
                const statusColor = statusColors[status] || statusColors.Pending;

                doc.fontSize(10)
                    .fillColor(statusColor)
                    .text(status.toUpperCase(), 400, 100, { align: 'right' });

                // Divider line
                doc.moveTo(50, 130)
                    .lineTo(550, 130)
                    .strokeColor('#e5e7eb')
                    .stroke();

                // Bill To and Invoice Details
                const infoY = 150;

                // Bill To
                doc.fontSize(9)
                    .fillColor(grayColor)
                    .text('BILL TO', 50, infoY);

                doc.fontSize(14)
                    .fillColor(darkColor)
                    .text(company?.name || 'Customer', 50, infoY + 18);

                if (company?.email) {
                    doc.fontSize(10)
                        .fillColor(grayColor)
                        .text(company.email, 50, infoY + 38);
                }

                // Invoice Date
                doc.fontSize(9)
                    .fillColor(grayColor)
                    .text('INVOICE DATE', 400, infoY, { align: 'right' });

                doc.fontSize(11)
                    .fillColor(darkColor)
                    .text(this.formatDate(createdAt), 400, infoY + 18, { align: 'right' });

                // Billing Period
                doc.fontSize(9)
                    .fillColor(grayColor)
                    .text('BILLING PERIOD', 400, infoY + 45, { align: 'right' });

                doc.fontSize(11)
                    .fillColor(darkColor)
                    .text(`${this.formatDate(billingPeriodStart)} - ${this.formatDate(billingPeriodEnd)}`, 400, infoY + 63, { align: 'right' });

                // Items Table
                const tableY = 260;

                // Table header
                doc.rect(50, tableY, 500, 30)
                    .fill('#f8fafc');

                doc.fontSize(9)
                    .fillColor('#4b5563')
                    .text('DESCRIPTION', 60, tableY + 10)
                    .text('PERIOD', 300, tableY + 10)
                    .text('AMOUNT', 480, tableY + 10, { align: 'right' });

                // Table row
                const rowY = tableY + 40;

                doc.fontSize(11)
                    .fillColor(darkColor)
                    .text(plan?.displayName || 'Subscription Plan', 60, rowY);

                doc.fontSize(9)
                    .fillColor(grayColor)
                    .text(plan?.description || 'Monthly subscription service', 60, rowY + 16);

                doc.fontSize(10)
                    .fillColor(grayColor)
                    .text(`${this.formatDate(billingPeriodStart)}`, 300, rowY)
                    .text(`to ${this.formatDate(billingPeriodEnd)}`, 300, rowY + 14);

                doc.fontSize(11)
                    .fillColor(darkColor)
                    .text(this.formatCurrency(amount), 480, rowY, { align: 'right' });

                // Row divider
                doc.moveTo(50, rowY + 45)
                    .lineTo(550, rowY + 45)
                    .strokeColor('#f3f4f6')
                    .stroke();

                // Totals
                const totalsY = rowY + 70;
                const totalsX = 380;

                // Subtotal
                doc.fontSize(10)
                    .fillColor(grayColor)
                    .text('Subtotal', totalsX, totalsY);
                doc.fillColor(darkColor)
                    .text(this.formatCurrency(amount), 480, totalsY, { align: 'right' });

                // Tax (if any)
                if (tax) {
                    doc.fillColor(grayColor)
                        .text('GST (18%)', totalsX, totalsY + 20);
                    doc.fillColor(darkColor)
                        .text(this.formatCurrency(tax), 480, totalsY + 20, { align: 'right' });
                }

                // Divider before total
                const totalLineY = tax ? totalsY + 45 : totalsY + 25;
                doc.moveTo(totalsX, totalLineY)
                    .lineTo(550, totalLineY)
                    .strokeColor('#e5e7eb')
                    .stroke();

                // Total Amount
                doc.fontSize(14)
                    .fillColor(darkColor)
                    .text('Total Amount', totalsX, totalLineY + 15);
                doc.fontSize(16)
                    .fillColor(primaryColor)
                    .text(this.formatCurrency(totalAmount), 480, totalLineY + 13, { align: 'right' });

                // Notes section
                const notesY = totalLineY + 60;

                doc.rect(50, notesY, 500, 60)
                    .fill('#f8fafc');

                doc.fontSize(9)
                    .fillColor(grayColor)
                    .text('PAYMENT INFORMATION', 60, notesY + 12);

                doc.fontSize(10)
                    .fillColor('#4b5563')
                    .text('Thank you for your subscription to Accula AI! This invoice was generated', 60, notesY + 28)
                    .text('automatically for your records.', 60, notesY + 42);

                // Footer
                const footerY = 750;

                doc.fontSize(10)
                    .fillColor(grayColor)
                    .text('Thank you for choosing Accula AI!', 50, footerY, { align: 'center', width: 500 });

                doc.fontSize(9)
                    .text('Powered by Accula AI - Smart Invoice & Transaction Management', 50, footerY + 18, { align: 'center', width: 500 });

                // End the document
                doc.end();
            } catch (error) {
                reject(error);
            }
        });
    }
}

export default new SimplePDFGenerator();
