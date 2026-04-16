/**
 * DocumentNumberService
 * 
 * Provides centralized, atomic document numbering for SaaS multi-tenancy.
 * Backed by dedicated counters in the Company model.
 */

class DocumentNumberService {
    /**
     * Map of logical document types to their schema fields
     */
    static DOCUMENT_CONFIG = {
        INVOICE: {
            counterField: 'lastInvoiceNumber',
            prefixField: 'invoicePrefix',
            defaultPrefix: 'INV-',
            modelName: 'invoice',
            numberField: 'invoiceNumber'
        },
        SALES_ORDER: {
            counterField: 'lastSalesOrderNumber',
            prefixField: 'salesOrderPrefix',
            defaultPrefix: 'SO-',
            modelName: 'salesOrder',
            numberField: 'orderNumber'
        },
        PURCHASE_ORDER: {
            counterField: 'lastPurchaseOrderNumber',
            prefixField: 'poNumberPrefix',
            defaultPrefix: 'PO-',
            modelName: 'purchaseOrder',
            numberField: 'poNumber'
        },
        ESTIMATE: {
            counterField: 'lastEstimateNumber',
            prefixField: 'estimatePrefix',
            defaultPrefix: 'EST-',
            modelName: 'estimate',
            numberField: 'estimateNumber'
        },
        CREDIT_NOTE: {
            counterField: 'lastCreditNoteNumber',
            prefixField: 'creditNotePrefix',
            defaultPrefix: 'CN-',
            modelName: 'creditNote',
            numberField: 'creditNoteNumber'
        },
        BILL: {
            counterField: 'lastBillNumber',
            prefixField: 'billPrefix',
            defaultPrefix: 'BILL-',
            modelName: 'vendorTransaction',
            numberField: 'referenceNumber'
        },
        VENDOR_CREDIT: {
            counterField: 'lastVendorCreditNumber',
            prefixField: 'vendorCreditPrefix',
            defaultPrefix: 'VC-',
            modelName: 'vendorCredit',
            numberField: 'creditNumber'
        },
        PAYMENT_RECEIPT: {
            counterField: 'lastReceiptNumber',
            prefixField: 'receiptPrefix',
            defaultPrefix: 'RCPT-',
            modelName: 'payment',
            numberField: 'receiptNumber'
        },
        VENDOR_PAYMENT_ADVICE: {
            counterField: 'lastVendorReceiptNumber',
            prefixField: 'vendorReceiptPrefix',
            defaultPrefix: 'VPA-',
            modelName: 'vendorPayment',
            numberField: 'receiptNumber'
        },
        DELIVERY_NOTE: {
            counterField: 'lastDeliveryNoteNumber',
            prefixField: 'deliveryNotePrefix',
            defaultPrefix: 'DN-',
            modelName: 'deliveryNote',
            numberField: 'deliveryNumber'
        },
        TICKET: {
            counterField: 'lastTicketNumber',
            prefixField: 'ticketPrefix',
            defaultPrefix: 'TKT-',
            modelName: 'customerTicket',
            numberField: 'ticketNumber'
        },
        PROFORMA: {
            counterField: 'lastProformaNumber',
            prefixField: 'proformaPrefix',
            defaultPrefix: 'PI-',
            modelName: 'invoice',
            numberField: 'invoiceNumber'
        },
        GATE_PASS: {
            counterField: 'lastGatePassNumber',
            prefixField: 'gatePassPrefix',
            defaultPrefix: 'GP-',
            modelName: 'gatePass',
            numberField: 'gatePassNumber'
        },
        LOADING_ADVICE: {
            counterField: 'lastLoadingAdviceNumber',
            prefixField: 'loadingAdvicePrefix',
            defaultPrefix: 'LA-',
            modelName: 'loadingAdvice',
            numberField: 'adviceNumber'
        },
        UNLOADING_ADVICE: {
            counterField: 'lastUnloadingAdviceNumber',
            prefixField: 'unloadingAdvicePrefix',
            defaultPrefix: 'UA-',
            modelName: 'loadingAdvice',
            numberField: 'adviceNumber'
        },
        DISPATCH_ORDER: {
            counterField: 'lastDispatchOrderNumber',
            prefixField: 'dispatchOrderPrefix',
            defaultPrefix: 'DO-',
            modelName: 'dispatchOrder',
            numberField: 'dispatchOrderNumber'
        },
        PURCHASE_QUOTATION: {
            counterField: 'lastPurchaseQuotationNumber',
            prefixField: 'purchaseQuotationPrefix',
            defaultPrefix: 'PQ-',
            modelName: 'purchaseQuotation',
            numberField: 'quotationNumber'
        }

    };

    /**
     * Generates a unique, atomic document number.
     * 
     * @param {Object} tx - Prisma transaction client
     * @param {string} companyId - Target company ID
     * @param {string} type - Document type from DOCUMENT_CONFIG
     * @param {number} padding - Number of leading zeros (default 4)
     * @returns {Promise<string>} - The generated document number
     */
    static async generateNextNumber(tx, companyId, type, padding = 4) {
        const config = this.DOCUMENT_CONFIG[type];
        if (!config) throw new Error(`Unsupported document type: ${type}`);

        let isUnique = false;
        let finalNumber = '';
        const currentYear = new Date().getFullYear();

        // High-concurrency safety loop
        while (!isUnique) {
            // 1. Atomic increment of the company-specific counter
            const company = await tx.company.update({
                where: { id: companyId },
                data: { [config.counterField]: { increment: 1 } },
                select: { [config.counterField]: true, [config.prefixField]: true }
            });

            const prefix = company[config.prefixField] || config.defaultPrefix;
            const sequence = String(company[config.counterField]).padStart(padding, '0');

            // Format: PREFIX-YYYY-NNNN (e.g. INV-2026-0001)
            // If prefix already ends with hyphen, we don't add another
            const p = prefix.endsWith('-') ? prefix : `${prefix}-`;
            finalNumber = `${p}${currentYear}-${sequence}`;

            // 2. Collision check (in case of manual record insertion)
            const existing = await tx[config.modelName].findFirst({
                where: {
                    companyId,
                    [config.numberField]: finalNumber
                },
                select: { id: true }
            });

            if (!existing) {
                isUnique = true;
            }
            // If collision, the loop continues and increments again
        }

        return finalNumber;
    }
}

export default DocumentNumberService;
