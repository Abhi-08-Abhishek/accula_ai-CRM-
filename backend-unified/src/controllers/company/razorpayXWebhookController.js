import prisma from "../../utils/prisma.js";
import crypto from "crypto";
import { createLogger } from "../../common/middleware/logger.js";
import { decrypt } from "../../services/utils/cryptoService.js";
import bankTransactionAutoService from "../../services/banking/bankTransactionAutoService.js";
import doubleEntryService from "../../services/accounting/doubleEntryService.js";

const logger = createLogger("razorpayXWebhook");

/**
 * Handle RazorpayX Webhooks - Simplified
 * Event types: payout.processed, payout.failed, payout.reversed, payout.queued
 */
export const handleRazorpayXWebhook = async (req, res) => {
    try {
        const event = req.body.event;
        const payload = req.body.payload;

        if (!payload || !payload.payout) {
            return res.status(200).json({ status: "ignored", reason: "No payout payload" });
        }

        const payout = payload.payout.entity;
        const payoutId = payout.id;
        const payoutNotes = payout.notes || {};
        const companyId = payoutNotes.companyId;

        logger.info(`RazorpayX Webhook: ${event} for payout ${payoutId}`);

        // Verify signature
        const signatureValid = await verifyWebhookSignature(req, companyId);
        if (!signatureValid) {
            logger.warn(`Invalid webhook signature for payout ${payoutId}`);
            return res.status(200).json({ status: "ignored", reason: "Invalid signature" });
        }

        // Determine new status
        let newStatus = null;
        let failureReason = null;

        switch (event) {
            case "payout.processed":
                newStatus = "Success";
                break;
            case "payout.failed":
                newStatus = "Failed";
                failureReason = payout.failure_reason || "Unknown failure";
                break;
            case "payout.reversed":
                newStatus = "Failed";
                failureReason = `Reversed: ${payout.failure_reason || "Unknown"}`;
                break;
            case "payout.queued":
                newStatus = "Pending";
                break;
            default:
                return res.status(200).json({ status: "ignored", reason: `Unknown event: ${event}` });
        }

        // Find VendorPayment by referenceNumber (Payout ID)
        const payment = await prisma.vendorPayment.findFirst({
            where: { referenceNumber: payoutId },
            include: { vendor: { select: { id: true, name: true } } }
        });

        if (!payment) {
            logger.warn(`VendorPayment not found for Payout ID: ${payoutId}. It might be a direct bank payout. Checking Banking Hub...`);

            // If it's a direct bank payout (not initiated via VendorPayment model), we can still record it in Banking Hub
            if (newStatus === "Success") {
                try {
                    await bankTransactionAutoService.createFromPayout(
                        {
                            id: payoutId,
                            amount: payout.amount / 100,
                            purpose: payout.purpose,
                            narration: payout.narration,
                            referenceId: payout.reference_id,
                            payoutDate: new Date()
                        },
                        companyId
                    );

                    // --- Ledger Integration (New) ---
                    await doubleEntryService.createPayoutJournalEntry(
                        {
                            id: payoutId,
                            amount: payout.amount / 100,
                            purpose: payout.purpose,
                            narration: payout.narration,
                            referenceId: payout.reference_id,
                            payoutDate: new Date()
                        },
                        companyId
                    );
                } catch (bankError) {
                    logger.error(`Failed to record direct bank payout ${payoutId} in Banking Hub/Ledger:`, bankError);
                }
            }

            return res.status(200).json({ status: "ok", message: "Processed as direct bank payout" });
        }

        if (payment.status === newStatus) {
            return res.status(200).json({ status: "ok", message: "No status change" });
        }

        // Update payment status
        const updatedPayment = await prisma.vendorPayment.update({
            where: { id: payment.id },
            data: {
                status: newStatus,
                failureReason: failureReason || payment.failureReason,
                completedAt: newStatus === "Success" ? new Date() : payment.completedAt,
                metadata: {
                    ...(payment.metadata || {}),
                    latestWebhookEvent: event,
                    webhookTimestamp: new Date().toISOString(),
                    payoutUtr: payout.utr || null,
                    payoutMode: payout.mode || null
                }
            },
            include: {
                vendor: true
            }
        });

        logger.info(`Updated VendorPayment ${payment.id} status: ${payment.status} -> ${newStatus}`);

        // Handle success - update Banking Hub & vendor outstanding
        if (newStatus === "Success") {
            // 1. Update Vendor Outstanding
            await prisma.vendor.update({
                where: { id: payment.vendorId },
                data: { outstandingAmount: { decrement: payment.amount } }
            });

            // 2. Integration with Banking Hub (Withdrawal)
            // Note: duplicate detection in service prevents double recording if already done in controller
            try {
                await bankTransactionAutoService.createFromVendorPayment(
                    { ...updatedPayment, paymentDate: new Date() },
                    payment.companyId
                );

                // 3. Integration with Ledger (New)
                await doubleEntryService.createVendorPaymentEntry(
                    updatedPayment,
                    payment.companyId
                );
            } catch (bankError) {
                logger.error(`Banking Hub/Ledger update failed for vendor payment ${payment.id}:`, bankError);
            }
        }

        // Handle failure - restore vendor outstanding
        if (newStatus === "Failed" && payment.status === "Pending") {
            await prisma.vendor.update({
                where: { id: payment.vendorId },
                data: { outstandingAmount: { increment: payment.amount } }
            });
        }

        // Create notification
        try {
            await prisma.vendorNotification.create({
                data: {
                    vendorId: payment.vendorId,
                    companyId: payment.companyId,
                    type: newStatus === "Success" ? "BILL_PAID" : "DOCUMENT_REJECTED",
                    title: newStatus === "Success" ? "Payment Completed" : "Payment Failed",
                    message: newStatus === "Success"
                        ? `Payment of ₹${payment.amount.toLocaleString()} has been credited. UTR: ${payout.utr || 'N/A'}`
                        : `Payment of ₹${payment.amount.toLocaleString()} failed. ${failureReason}`,
                    referenceType: "vendor_payment",
                    referenceId: payment.id
                }
            });
        } catch (notifError) {
            logger.warn("Failed to create notification:", notifError.message);
        }

        res.status(200).json({ status: "ok", paymentId: payment.id, newStatus });

    } catch (err) {
        logger.error("RazorpayX Webhook Error:", err);
        res.status(200).json({ status: "error", message: "Internal processing error" });
    }
};

/**
 * Verify webhook signature
 */
async function verifyWebhookSignature(req, companyId) {
    try {
        let secret = null;

        if (companyId) {
            const company = await prisma.company.findUnique({
                where: { id: companyId },
                select: { razorpayXWebhookSecret: true }
            });

            if (company?.razorpayXWebhookSecret) {
                try {
                    secret = decrypt(company.razorpayXWebhookSecret);
                } catch (e) {
                    logger.warn(`Failed to decrypt webhook secret for company ${companyId}`);
                }
            }
        }

        if (!secret) {
            logger.error(`No webhook secret configured for company ${companyId || 'unknown'}`);
            return false;
        }

        const signature = req.headers["x-razorpay-signature"];
        if (!signature) {
            logger.warn("Missing x-razorpay-signature header");
            return false;
        }

        const body = req.rawBody || JSON.stringify(req.body);
        const expectedSignature = crypto
            .createHmac("sha256", secret)
            .update(body)
            .digest("hex");

        return expectedSignature === signature;
    } catch (err) {
        logger.error("Signature verification error:", err);
        return false;
    }
}

export default { handleRazorpayXWebhook };
