// src/services/vendor/vendorAcknowledgementService.js
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import doubleEntryService from '../accounting/doubleEntryService.js';
import notificationEvents from '../notification/notificationEventEmitter.js';

const logger = createLogger('vendorAcknowledgementService');

class VendorAcknowledgementService {
    /**
     * Vendor acknowledges/approves a bill created by the company
     * @param {string} billId 
     * @param {string} vendorId 
     * @param {string} companyId 
     */
    async acknowledgeBill(billId, vendorId, companyId) {
        const result = await prisma.$transaction(async (tx) => {
            // Find the bill and ensure it belongs to this vendor and company (Multi-tenancy)
            const bill = await tx.vendorTransaction.findFirst({
                where: {
                    id: billId,
                    vendorId,
                    companyId,
                    transactionType: 'Purchase',
                    status: 'AwaitingApproval'
                },
                include: { vendor: { select: { name: true } } }
            });

            if (!bill) {
                throw new Error('Bill not found or not in a state awaiting approval');
            }

            // Strict Flow: Verify PO Status if linked
            if (bill.metadata?.sourcePurchaseOrderId || bill.metadata?.poId) {
                const poId = bill.metadata.sourcePurchaseOrderId || bill.metadata.poId;
                const po = await tx.purchaseOrder.findUnique({
                    where: { id: poId },
                    select: { status: true }
                });

                // Allow if Goods are Received OR if it's already advanced (idempotency)
                // Block if only 'Sent' or 'Acknowledged'
                const allowedStatuses = ['Received', 'PartialReceived', 'Billed', 'PartialPaid', 'Closed', 'ReadyForBilling'];
                if (po && !allowedStatuses.includes(po.status)) {
                    throw new Error(`Standard Flow Required: Goods must be Received before acknowledging the bill. Current PO Status: ${po.status}`);
                }
            }

            // Update bill status to Pending (ready for payout) or Approved
            const updatedBill = await tx.vendorTransaction.update({
                where: { id: billId },
                data: {
                    status: 'Pending',
                    acknowledgedAt: new Date(),
                    acknowledgedBy: vendorId,
                    disputeReason: null // Clear any old disputes
                }
            });

            // Update vendor outstanding ONLY after acknowledgement
            await tx.vendor.update({
                where: { id: vendorId },
                data: {
                    outstandingAmount: { increment: bill.totalAmount },
                    totalPurchases: { increment: bill.totalAmount },
                    lastPurchaseDate: new Date()
                }
            });

            // Sync linked Purchase Order status if applicable
            const poId = bill.metadata?.sourcePurchaseOrderId || bill.metadata?.poId;
            if (poId) {
                await tx.purchaseOrder.update({
                    where: { id: poId },
                    data: { status: 'Billed' }
                });
            }

            // 3. Add Ledger Entry (Double Entry)
            try {
                await doubleEntryService.createVendorBillEntry({
                    id: updatedBill.id,
                    vendorId: updatedBill.vendorId,
                    totalAmount: updatedBill.totalAmount,
                    gstAmount: updatedBill.gstAmount,
                    referenceNumber: updatedBill.referenceNumber,
                    date: updatedBill.date,
                    description: updatedBill.description
                }, companyId);
            } catch (ledgerError) {
                logger.error(`❌ Failed to create ledger entry for acknowledged bill ${billId}:`, ledgerError.message);
                // We don't fail the transaction, but log the error
            }

            logger.info(`Bill ${billId} acknowledged by vendor ${vendorId} for company ${companyId}`);
            return { updatedBill, vendorName: bill.vendor.name };
        });

        // Notify Company Admins (Async)
        notificationEvents.notifyVendorBillAcknowledged({
            companyId,
            billId: result.updatedBill.id,
            referenceNumber: result.updatedBill.referenceNumber,
            vendorName: result.vendorName,
            amount: result.updatedBill.totalAmount
        }).catch(err => logger.error("Bill acknowledgement notification failed:", err));

        return result;
    }

    /**
     * Vendor disputes a bill created by the company
     * @param {string} billId 
     * @param {string} vendorId 
     * @param {string} companyId 
     * @param {string} reason 
     */
    async disputeBill(billId, vendorId, companyId, reason) {
        const bill = await prisma.vendorTransaction.findFirst({
            where: {
                id: billId,
                vendorId,
                companyId,
                transactionType: 'Purchase',
                status: 'AwaitingApproval'
            },
            include: { vendor: { select: { name: true } } }
        });

        if (!bill) {
            throw new Error('Bill not found or not eligible for dispute');
        }

        const updatedBill = await prisma.vendorTransaction.update({
            where: { id: billId },
            data: {
                status: 'Disputed',
                disputeReason: reason,
                acknowledgedAt: null,
                acknowledgedBy: null
            }
        });

        // Notify Company Admins (Async)
        notificationEvents.notifyVendorBillDisputed({
            companyId,
            billId: updatedBill.id,
            referenceNumber: updatedBill.referenceNumber,
            vendorName: bill.vendor.name,
            amount: updatedBill.totalAmount,
            reason
        }).catch(err => logger.error("Bill dispute notification failed:", err));

        return { updatedBill, vendorName: bill.vendor.name };
    }

    /**
     * Admin resolves a dispute (sets back to AwaitingApproval after correction)
     */
    async resolveDispute(billId, companyId, response) {
        return await prisma.vendorTransaction.update({
            where: { id_companyId: { id: billId, companyId } }, // Using composite if applicable, but id is enough usually
            data: {
                status: 'AwaitingApproval',
                disputeResponse: response
            }
        });
    }
}

export default new VendorAcknowledgementService();
