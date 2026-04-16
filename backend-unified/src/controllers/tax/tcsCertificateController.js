import prisma from "../../utils/prisma.js";
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import PDFDocument from 'pdfkit';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

/**
 * Generate Form 27D (TCS Certificate) as PDF using PDFKit
 * No browser dependency — works reliably on all platforms
 */
export const generateForm27D = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { customerId, financialYear, quarter } = req.query;

        if (!companyId || !customerId) {
            return res.status(400).json({ success: false, message: "Missing required fields" });
        }

        const company = await prisma.company.findUnique({
            where: { id: companyId },
            include: { creator: true }
        });

        const customer = await prisma.customer.findUnique({
            where: { id: customerId }
        });

        if (!company || !customer) {
            return res.status(404).json({ success: false, message: "Company or Customer not found" });
        }

        // Fetch TCS invoices for this customer
        const invoices = await prisma.invoice.findMany({
            where: {
                companyId,
                customerId,
                tcsAmount: { gt: 0 },
                status: { notIn: ['draft'] }
            },
            orderBy: { issueDate: 'asc' }
        });

        if (invoices.length === 0) {
            return res.status(400).json({ success: false, message: "No TCS transactions found for this customer" });
        }

        const totalTax = invoices.reduce((sum, inv) => sum + (inv.tcsAmount || 0), 0);
        const certNumber = `TCS/${new Date().getFullYear()}/${String(Math.floor(Math.random() * 10000)).padStart(5, '0')}`;
        const todayStr = new Date().toLocaleDateString('en-IN');

        // ── Build PDF with PDFKit ──
        const doc = new PDFDocument({ size: 'A4', margin: 50 });
        const chunks = [];

        doc.on('data', (chunk) => chunks.push(chunk));
        doc.on('end', () => {
            const pdfBuffer = Buffer.concat(chunks);
            res.set({
                'Content-Type': 'application/pdf',
                'Content-Disposition': `attachment; filename=Form27D_${customer.name.replace(/\s+/g, '_')}_${Date.now()}.pdf`,
                'Content-Length': pdfBuffer.length
            });
            res.send(pdfBuffer);
        });

        const pageWidth = doc.page.width - 100; // 50 margin each side

        // ── Title ──
        doc.fontSize(16).font('Helvetica-Bold').text('FORM NO. 27D', { align: 'center' });
        doc.fontSize(10).font('Helvetica').text('[See rule 37D]', { align: 'center' });
        doc.fontSize(9).text('Certificate of Collection of Tax at Source under Section 206C', { align: 'center' });
        doc.fontSize(9).text('of the Income-tax Act, 1961', { align: 'center' });
        doc.moveDown(0.5);
        doc.moveTo(50, doc.y).lineTo(50 + pageWidth, doc.y).stroke('#333');
        doc.moveDown(1);

        // ── Certificate Info ──
        doc.fontSize(10).font('Helvetica-Bold').text('Certificate No: ', { continued: true });
        doc.font('Helvetica').text(certNumber);
        doc.font('Helvetica-Bold').text('Date: ', { continued: true });
        doc.font('Helvetica').text(todayStr);
        if (financialYear) {
            doc.font('Helvetica-Bold').text('Financial Year: ', { continued: true });
            doc.font('Helvetica').text(financialYear);
        }
        doc.moveDown(1);

        // ── Collector & Collectee Details ──
        const colWidth = pageWidth / 2 - 10;
        const startY = doc.y;

        doc.font('Helvetica-Bold').fontSize(9).text('Person Collecting Tax:', 50, startY);
        doc.font('Helvetica').fontSize(9)
            .text(company.name || '', 50, startY + 14, { width: colWidth })
            .text(`${company.addressLine1 || ''} ${company.city || ''} ${company.state || ''}`, { width: colWidth })
            .text(`PAN: ${company.pan || 'N/A'}`)
            .text(`TAN: ${company.tan || 'N/A'}`);

        const leftBlockEnd = doc.y;

        doc.font('Helvetica-Bold').fontSize(9).text('Person from whom Tax Collected:', 50 + colWidth + 20, startY);
        doc.font('Helvetica').fontSize(9)
            .text(customer.name || '', 50 + colWidth + 20, startY + 14, { width: colWidth })
            .text(`${customer.address || ''} ${customer.city || ''} ${customer.state || ''}`, { width: colWidth })
            .text(`PAN: ${customer.pan || 'N/A'}`);

        doc.y = Math.max(leftBlockEnd, doc.y) + 15;

        // ── Table Header ──
        doc.moveTo(50, doc.y).lineTo(50 + pageWidth, doc.y).stroke('#999');
        doc.moveDown(0.3);

        const cols = [
            { label: 'S.No', width: 35, align: 'center' },
            { label: 'Amount (₹)', width: 85, align: 'right' },
            { label: 'Nature', width: 120, align: 'left' },
            { label: 'Date', width: 75, align: 'center' },
            { label: 'TCS (₹)', width: 75, align: 'right' },
            { label: 'Rate', width: 45, align: 'center' },
        ];

        let xPos = 50;
        const headerY = doc.y;
        doc.font('Helvetica-Bold').fontSize(8);
        cols.forEach(col => {
            doc.text(col.label, xPos, headerY, { width: col.width, align: col.align });
            xPos += col.width + 5;
        });

        doc.moveDown(0.5);
        doc.moveTo(50, doc.y).lineTo(50 + pageWidth, doc.y).stroke('#ddd');
        doc.moveDown(0.3);

        // ── Table Rows ──
        doc.font('Helvetica').fontSize(8);
        invoices.forEach((inv, idx) => {
            // Check if we need a new page
            if (doc.y > doc.page.height - 120) {
                doc.addPage();
            }

            const rowY = doc.y;
            xPos = 50;
            const rowData = [
                { text: String(idx + 1), width: 35, align: 'center' },
                { text: (inv.totalAmount - (inv.tcsAmount || 0)).toLocaleString('en-IN', { minimumFractionDigits: 2 }), width: 85, align: 'right' },
                { text: inv.tcsSection || 'Sale of Goods', width: 120, align: 'left' },
                { text: new Date(inv.issueDate).toLocaleDateString('en-IN'), width: 75, align: 'center' },
                { text: (inv.tcsAmount || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 }), width: 75, align: 'right' },
                { text: `${inv.tcsRate || 0}%`, width: 45, align: 'center' },
            ];

            rowData.forEach(cell => {
                doc.text(cell.text, xPos, rowY, { width: cell.width, align: cell.align });
                xPos += cell.width + 5;
            });
            doc.moveDown(0.6);
        });

        // ── Total Row ──
        doc.moveTo(50, doc.y).lineTo(50 + pageWidth, doc.y).stroke('#999');
        doc.moveDown(0.3);
        doc.font('Helvetica-Bold').fontSize(9);
        const totalY = doc.y;
        doc.text('Total', 50, totalY, { width: 245, align: 'right' });
        doc.text(`₹${totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`, 330, totalY, { width: 75, align: 'right' });
        doc.moveDown(1.5);

        // ── Declaration ──
        doc.moveTo(50, doc.y).lineTo(50 + pageWidth, doc.y).stroke('#ddd');
        doc.moveDown(0.5);

        const signer = company.creator?.name || 'Authorized Signatory';
        doc.font('Helvetica').fontSize(9)
            .text(`I, ${signer}, working in the capacity of Director/Partner, do hereby certify that a sum of Rs. ${totalTax.toLocaleString('en-IN', { minimumFractionDigits: 2 })} has been collected at source and paid to the credit of the Central Government as per details given above.`);
        doc.moveDown(1);
        doc.text(`Place: ${company.city || 'India'}`);
        doc.text(`Date: ${todayStr}`);
        doc.moveDown(2);

        // ── Signature block ──
        const sigX = 50 + pageWidth - 200;
        doc.moveTo(sigX, doc.y).lineTo(sigX + 180, doc.y).stroke('#333');
        doc.moveDown(0.3);
        doc.font('Helvetica').fontSize(8).text('Signature of person responsible', sigX, doc.y, { width: 180, align: 'center' });
        doc.text('for collecting tax', sigX, doc.y, { width: 180, align: 'center' });
        doc.moveDown(0.3);
        doc.font('Helvetica-Bold').text(company.name, sigX, doc.y, { width: 180, align: 'center' });

        doc.end();

    } catch (err) {
        console.error("Generate Form 27D Error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};
