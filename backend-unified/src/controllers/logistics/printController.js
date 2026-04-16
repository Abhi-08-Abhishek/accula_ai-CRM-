import prisma from "../../utils/prisma.js";
import { generateLogisticsPDFBuffer } from "../../utils/invoice/pdfGenerator.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger('logistics-print-controller');

/**
 * PrintController
 * Generates official PDF documents for SMF SOP stages.
 */

export const generateSOPDocument = async (req, res) => {
    try {
        const { companyId } = req.context;
        const { type, id } = req.params;

        let data = null;
        let displayType = "";

        // Fetch company with branding
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: {
                name: true, addressLine1: true, addressLine2: true, city: true,
                state: true, zipcode: true, gstin: true, phone: true, logoUrl: true
            }
        });

        // Fetch data based on type
        switch (type) {
            case "gate-pass":
                data = await prisma.gatePass.findUnique({
                    where: { id, companyId },
                    include: { salesOrder: true, purchaseOrder: true }
                });
                displayType = "Gate Pass";
                break;
            case "loading-advice":
            case "unloading-advice":
                data = await prisma.loadingAdvice.findUnique({
                    where: { id, companyId },
                    include: { 
                        salesOrder: { select: { orderNumber: true } }, 
                        purchaseOrder: { select: { poNumber: true } },
                        items: { include: { item: { select: { title: true } } } }
                    }
                });
                displayType = type === "unloading-advice" ? "Unloading Advice" : "Loading Advice";
                break;
            case "dispatch-order":
                data = await prisma.dispatchOrder.findUnique({
                    where: { id, companyId },
                    include: { 
                        salesOrder: { select: { orderNumber: true } }, 
                        loadingAdvice: { include: { items: { include: { item: { select: { title: true } } } } } } 
                    }
                });
                displayType = "Dispatch Order";
                break;
            case "quality-verification":
                data = await prisma.qualityVerification.findUnique({
                    where: { id, companyId },
                    include: { 
                        purchaseOrder: { select: { poNumber: true } },
                        loadingAdvice: { include: { items: { include: { item: { select: { title: true } } } } } }
                    }
                });
                displayType = "Quality Verification";
                break;
            default:
                return res.status(400).json({ success: false, message: "Invalid document type" });
        }

        if (!data) {
            return res.status(404).json({ success: false, message: "Document not found" });
        }

        // Generate PDF Buffer
        const pdfBuffer = await generateLogisticsPDFBuffer({ ...data, company }, displayType);

        res.setHeader("Content-Type", "application/pdf");
        res.setHeader("Content-Disposition", `inline; filename=${type}-${id}.pdf`);
        res.send(pdfBuffer);

    } catch (err) {
        logger.error("Print error:", err);
        res.status(500).json({ success: false, message: err.message });
    }
};

export default {
    generateSOPDocument
};
