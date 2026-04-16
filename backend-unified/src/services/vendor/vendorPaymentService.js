/**
 * Vendor Payment Service - Simplified
 * Direct payment with Success status (no approval workflow)
 */

import Razorpay from 'razorpay';
import crypto from 'crypto';
import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import bankTransactionAutoService from '../banking/bankTransactionAutoService.js';
import doubleEntryService from '../accounting/doubleEntryService.js';
import DocumentNumberService from '../document/documentNumberService.js';
import { generateVendorPaymentAdvicePDFBuffer } from '../../utils/invoice/pdfGenerator.js';
import { uploadBufferToS3 } from '../../utils/invoice/s3Upload.js';
import dotenv from 'dotenv';
dotenv.config();

const logger = createLogger('vendorPaymentService');

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

export class VendorPaymentService {
    /**
     * Create payment - goes directly to Success status
     * Updates vendor outstanding immediately
     */
    async createPayment(data, companyId, createdById) {
        const { vendorId, amount, method, referenceNumber, notes, purchaseOrderId, billId, chequeNumber, chequeDate, bankName, paymentDate } = data;

        // Validate vendor
        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId },
            include: { restrictions: true }
        });
        if (!vendor) throw new Error('Vendor not found');

        // PAYMENT RESTRICTIONS CHECK (Per-Vendor SaaS Policy)
        if (vendor.restrictions) {
            const { allowedMethods, maxPaymentAmount, requireApprovalAbove } = vendor.restrictions;

            // Check if method is allowed (if list is not empty)
            if (allowedMethods && allowedMethods.length > 0) {
                if (!allowedMethods.includes(method)) {
                    throw new Error(`Payment failed: ${method} is not an allowed payment method for ${vendor.name} as per company policy.`);
                }
            }

            // Check max payment amount
            if (maxPaymentAmount && amount > maxPaymentAmount) {
                throw new Error(`Payment failed: Amount (₹${amount}) exceeds the maximum allowed payment limit (₹${maxPaymentAmount}) for ${vendor.name}.`);
            }

            // NOTE: requireApprovalAbove could be used here to switch to a 'Pending' status,
            // but the current simplified service is direct-to-success.
            // For now, we warn or block based on strictness if needed.
        }

        // STRICT: Check bank account exists BEFORE processing payment (multi-tenant SaaS)
        await bankTransactionAutoService.getPrimaryBankAccount(companyId, prisma, true);

        // Validate method
        const validMethods = ['Cash', 'Cheque', 'BankTransfer', 'UPI'];
        if (!validMethods.includes(method)) {
            throw new Error(`Invalid payment method. Use: ${validMethods.join(', ')}`);
        }

        // Validate PO if provided
        if (purchaseOrderId) {
            const po = await prisma.purchaseOrder.findFirst({
                where: { id: purchaseOrderId, companyId, vendorId },
                include: {
                    goodsReceipts: { select: { id: true, status: true } }
                }
            });
            if (!po) throw new Error('Purchase order not found or vendor mismatch');

            // STRICT P2P ENFORCEMENT: Block payment if no GRN exists
            const hasGRN = po.goodsReceipts && po.goodsReceipts.length > 0;
            if (!hasGRN) {
                throw new Error('Cannot make payment: Goods Receipt (GRN) must be created first. Please receive the goods before making payment.');
            }
        }

        // Validate Standalone Bill if provided
        if (billId) {
            const bill = await prisma.vendorTransaction.findFirst({
                where: { id: billId, companyId, vendorId, transactionType: 'Purchase' }
            });
            if (!bill) throw new Error('Bill not found or vendor mismatch');

            // SaaS Flow Enrichment: Ensure bill is approved/ready
            if (bill.status === 'AwaitingApproval') {
                throw new Error('Cannot pay bill: Vendor has not acknowledged/approved this bill yet.');
            }
            if (bill.status === 'Disputed') {
                throw new Error(`Cannot pay bill: This bill is currently disputed by the vendor. Reason: ${bill.disputeReason}`);
            }
        } else if (purchaseOrderId) {
            // SaaS Flow Enrichment: If paying PO directly, we MUST ensure a Bill (Liability) exists first.
            // Check if PO has a converted bill
            const po = await prisma.purchaseOrder.findUnique({ where: { id: purchaseOrderId } });

            if (po && !po.convertedToBillId) {
                // Determine if we should auto-create a bill
                // For SaaS seamlessness: Yes, auto-create a "Purchase" transaction to record the liability

                logger.info(`Auto-creating Purchase Bill for PO ${po.poNumber} before payment...`);

                const newBillRaw = await prisma.vendorTransaction.create({
                    data: {
                        vendorId,
                        companyId,
                        transactionType: 'Purchase',
                        referenceNumber: `BILL-${po.poNumber}`, // Link explicitly
                        date: new Date(),
                        dueDate: new Date(), // Due immediately as we are paying it
                        amount: po.totalAmount, // Base amount (approx)
                        totalAmount: po.totalAmount,
                        balanceAmount: po.totalAmount, // Will be paid immediately below
                        status: 'Pending',
                        description: `Auto-generated bill for PO ${po.poNumber}`,
                        metadata: {
                            poNumber: po.poNumber
                        },
                        createdBy: createdById || 'SYSTEM'
                    }
                });

                // Link PO to this new Bill
                await prisma.purchaseOrder.update({
                    where: { id: purchaseOrderId },
                    data: { convertedToBillId: newBillRaw.id }
                });

                // Auto-create journal entry for the Bill (Liability)
                await doubleEntryService.createVendorBillEntry(newBillRaw, companyId);

                logger.info(`Auto-created Bill ${newBillRaw.referenceNumber} for PO Payment`);
            }
        }

        // Create payment with Success status directly
        const payment = await prisma.vendorPayment.create({
            data: {
                vendorId,
                companyId,
                purchaseOrderId: purchaseOrderId || null,
                billId: billId || null,
                amount,
                currency: 'INR',
                status: 'Success',
                method,
                referenceNumber: referenceNumber || null,
                notes,
                vendorName: vendor.name,
                vendorEmail: vendor.email,
                paymentType: 'General',
                completedAt: paymentDate ? new Date(paymentDate) : new Date(),
                metadata: {
                    chequeNumber: chequeNumber || null,
                    chequeDate: chequeDate || null,
                    bankName: bankName || null,
                    createdById
                }
            },
            include: {
                vendor: true,
                purchaseOrder: true,
                company: true
            }
        });

        // NEW: Generate and save Payment Advice
        try {
            await this.generateAndSaveAdvice(payment.id, companyId);
            logger.info(`Generated Payment Advice for ${payment.id}`);
        } catch (adviceError) {
            logger.error(`Failed to generate advice for ${payment.id}: ${adviceError.message}`);
        }

        // Re-fetch payment to get the updated receiptNumber/Url
        const updatedPayment = await prisma.vendorPayment.findUnique({
            where: { id: payment.id },
            include: { vendor: true, purchaseOrder: true, company: true }
        });

        // Update vendor outstanding
        await prisma.vendor.update({
            where: { id: vendorId, companyId }, // Multi-tenant safety
            data: { outstandingAmount: { decrement: amount } }
        });

        // Sync with linked bills (via Bill Submission or metadata)
        if (purchaseOrderId) {
            await this.syncPoBills(purchaseOrderId, amount, companyId, vendorId);
        }

        // Sync standalone bill if provided
        if (billId) {
            await this.syncBillPayment(billId, amount, companyId);
        }

        // Update PO status
        if (purchaseOrderId) {
            await this.updatePOStatus(purchaseOrderId, companyId);
        }

        // Create Ledger Entry (VendorTransaction - Payment)
        // This ensures the payment shows up in Vendor Portal statement and Admin Vendor Details
        await prisma.vendorTransaction.create({
            data: {
                vendorId,
                companyId,
                transactionType: 'Payment',
                amount: amount,
                totalAmount: amount,
                paidAmount: amount,
                balanceAmount: 0,
                status: 'Paid',
                date: new Date(),
                referenceNumber: referenceNumber || payment.id.split('-').pop(), // Use ref or short ID
                description: `Payment via ${method}`,
                metadata: {
                    paymentId: payment.id,
                    purchaseOrderId,
                    billId
                },
                createdBy: createdById
            }
        });

        // Send confirmation
        await this.sendPaymentConfirmation(updatedPayment, 'success');

        // Auto-create bank withdrawal transaction
        try {
            await bankTransactionAutoService.createFromVendorPayment(
                { ...payment, paymentDate: payment.completedAt },
                companyId
            );
            logger.info(`Bank transaction created for vendor payment ${payment.id}`);
        } catch (bankError) {
            logger.error('Failed to auto-create bank transaction:', bankError.message);
        }

        // Auto-create journal entry for double-entry accounting
        try {
            await doubleEntryService.createVendorPaymentEntry(updatedPayment, companyId);
            logger.info(`Journal entry created for vendor payment ${payment.id}`);
        } catch (journalError) {
            logger.error('Failed to create journal entry:', journalError.message);
        }
        return updatedPayment;
    }

    /**
     * Sync payment to linked bills (VendorTransactions)
     * Handles both direct conversion (convertedToBillId) and Bill Submission flow (metadata linkage)
     */
    async syncPoBills(purchaseOrderId, amount, companyId, vendorId) {
        try {
            // 1. Get PO number
            const po = await prisma.purchaseOrder.findUnique({
                where: { id: purchaseOrderId },
                select: { poNumber: true, convertedToBillId: true }
            });

            if (!po) return;

            let remainingAmount = amount;

            // 2. Find all pending 'Purchase' transactions linked to this PO
            // We search by metadata.poNumber OR by direct link
            const transactions = await prisma.vendorTransaction.findMany({
                where: {
                    companyId,
                    vendorId,
                    transactionType: 'Purchase',
                    status: { not: 'Paid' }
                },
                orderBy: { date: 'asc' } // Pay oldest first
            });

            // Filter in memory to be safe with JSON support across DBs
            const linkedTransactions = transactions.filter(t => {
                const metaPo = t.metadata?.poNumber;
                const isMetaLinked = metaPo === po.poNumber;
                const isDirectLinked = po.convertedToBillId === t.id;

                // Also check if reference number contains "INV-PO-{poNumber}" pattern
                const isRefLinked = t.referenceNumber && t.referenceNumber.includes(`INV-${po.poNumber}`);

                return isMetaLinked || isDirectLinked || isRefLinked;
            });

            if (linkedTransactions.length === 0) {
                logger.info(`No direct linked bills found for PO ${po.poNumber}. Trying heuristic match...`);

                // Heuristic: Same Vendor, Same Amount, Pending Status
                const heuristicMatch = transactions.find(t =>
                    t.transactionType === 'Purchase' &&
                    t.status !== 'Paid' &&
                    Math.abs(t.totalAmount - remainingAmount) < 1.0 // Match against current payment chunk
                );

                if (heuristicMatch) {
                    logger.info(`Heuristic match found! PO ${po.poNumber} matches Bill ${heuristicMatch.referenceNumber} (${heuristicMatch.totalAmount})`);
                    linkedTransactions.push(heuristicMatch);
                } else {
                    logger.info(`No heuristic match found for PO ${po.poNumber}`);
                    return;
                }
            }

            logger.info(`Found ${linkedTransactions.length} linked bills for PO ${po.poNumber}. Syncing payment...`);

            // 3. Apply payment to transactions
            for (const bill of linkedTransactions) {
                if (remainingAmount <= 0) break;

                const billBalance = bill.balanceAmount;
                const payAmount = Math.min(remainingAmount, billBalance);

                const newPaid = (bill.paidAmount || 0) + payAmount;
                const newBalance = bill.totalAmount - newPaid;
                const newStatus = newBalance <= 1.0 ? 'Paid' : 'Partial'; // 1.0 tolerance

                await prisma.vendorTransaction.update({
                    where: { id: bill.id },
                    data: {
                        paidAmount: newPaid,
                        balanceAmount: newBalance,
                        status: newStatus
                    }
                });

                remainingAmount -= payAmount;
                logger.info(`Synced ₹${payAmount} to bill ${bill.referenceNumber}. New Status: ${newStatus}`);
            }

        } catch (error) {
            logger.error(`Error syncing PO bills: ${error.message}`);
        }
    }

    /**
     * Deprecated: Use syncPoBills instead
     */
    async syncBillPayment(billId, amount, companyId) {
        try {
            const bill = await prisma.vendorTransaction.findFirst({
                where: { id: billId, companyId, transactionType: 'Purchase' }
            });
            if (!bill) return;

            const newPaid = (bill.paidAmount || 0) + amount;
            const newBalance = bill.totalAmount - newPaid;
            const newStatus = newBalance <= 1.0 ? 'Paid' : 'Partial';

            await prisma.vendorTransaction.update({
                where: { id: billId },
                data: {
                    paidAmount: newPaid,
                    balanceAmount: newBalance,
                    status: newStatus
                }
            });
            logger.info(`Synced payout of ₹${amount} to standalone bill ${bill.referenceNumber} for company ${companyId}`);
        } catch (error) {
            logger.error(`Error syncing standalone bill: ${error.message}`);
        }
    }

    /**
     * Update PO status after payment
     * FIXED: Only close PO if goods have been received (GRN exists)
     */
    async updatePOStatus(purchaseOrderId, companyId) {
        try {
            const po = await prisma.purchaseOrder.findFirst({
                where: { id: purchaseOrderId, companyId },
                include: {
                    vendorPayments: {
                        where: { status: 'Success' },
                        select: { amount: true }
                    },
                    goodsReceipts: {
                        select: { id: true, status: true }
                    }
                }
            });

            if (!po) return null;

            const totalPaid = po.vendorPayments.reduce((sum, p) => sum + p.amount, 0);
            const outstanding = po.totalAmount - totalPaid;

            // Check if goods have been received
            const hasGoodsReceipt = po.goodsReceipts && po.goodsReceipts.length > 0;
            const fullyReceived = po.goodsReceipts?.some(gr => gr.status === 'FullyReceived');

            let newStatus = po.status;

            // Only close if BOTH fully paid AND goods received
            if (outstanding <= 1.0 && fullyReceived) {
                newStatus = 'Closed';
            } else if (outstanding <= 1.0 && !hasGoodsReceipt) {
                // Fully paid but no GRN - move to ReadyForBilling to prompt GRN creation
                // Keep as Billed or PartialPaid but add flag to show "GRN Required"
                newStatus = 'Billed'; // Indicates payment done, needs goods
                logger.warn(`PO ${po.poNumber} fully paid but no GRN - awaiting goods receipt`);
            } else if (outstanding <= 1.0 && hasGoodsReceipt && !fullyReceived) {
                // Paid but partial goods received
                newStatus = 'PartialPaid';
            } else if (totalPaid > 0) {
                newStatus = 'PartialPaid';
            }

            if (newStatus !== po.status) {
                await prisma.purchaseOrder.update({
                    where: { id: purchaseOrderId },
                    data: { status: newStatus }
                });
                logger.info(`PO ${po.poNumber} status: ${po.status} -> ${newStatus}`);
            }

            return {
                newStatus,
                hasGoodsReceipt,
                fullyReceived,
                warning: (outstanding <= 1.0 && !hasGoodsReceipt)
                    ? 'Payment complete but Goods Receipt required before closing'
                    : null
            };
        } catch (error) {
            logger.error("Update PO status error:", error);
            return null;
        }
    }

    /**
     * Get payment by ID
     */
    async getPaymentById(paymentId, companyId) {
        return prisma.vendorPayment.findFirst({
            where: { id: paymentId, companyId },
            include: {
                vendor: true,
                purchaseOrder: true,
            }
        });
    }

    /**
    * Send payment confirmation email
    */
    async sendPaymentConfirmation(payment, type = 'success') {
        try {
            const { companyId } = payment;
            const vendor = payment.vendor;
            const company = payment.company || await prisma.company.findUnique({
                where: { id: companyId }
            });

            // SaaS CONFIG CHECK: Check if seller has enabled vendor notifications
            const config = await prisma.paymentAutomationConfig.findUnique({
                where: { companyId }
            });

            if (type === 'success' && config && config.notifyVendorOnSuccess === false) {
                logger.info(`Vendor notification skipped for company ${companyId}: notifyVendorOnSuccess is disabled.`);
                return;
            }
            if (type === 'failure' && config && config.notifyVendorOnFailure === false) {
                logger.info(`Vendor notification skipped for company ${companyId}: notifyVendorOnFailure is disabled.`);
                return;
            }

            // Get a fresh signed URL if receiptUrl exists
            let signedReceiptUrl = null;
            if (payment.receiptUrl) {
                try {
                    signedReceiptUrl = await getPresignedUrl(payment.receiptUrl);
                } catch (err) {
                    logger.warn("Failed to sign receipt URL for email", err);
                }
            }

            if (!vendor?.email) {
                logger.warn(`No email for vendor ${payment.vendorId}`);
                return;
            }

            const emailHtml = `
<!DOCTYPE html>
<html>
<head>
    <style>
        body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
        .container { max-width: 600px; margin: 0 auto; padding: 20px; }
        .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 30px; text-align: center; border-radius: 10px 10px 0 0; }
        .content { background: #f9f9f9; padding: 30px; border-radius: 0 0 10px 10px; }
        .amount { font-size: 36px; font-weight: bold; color: #10b981; margin: 20px 0; }
        .details { background: white; padding: 20px; border-radius: 8px; margin: 20px 0; }
        .detail-row { display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px solid #eee; }
        .footer { text-align: center; margin-top: 30px; color: #666; font-size: 14px; }
    </style>
</head>
<body>
    <div class="container">
        <div class="header">
            <div style="font-size: 60px; margin-bottom: 20px;">✅</div>
            <h1>Payment Successful!</h1>
        </div>
        <div class="content">
            <div class="amount">₹${payment.amount.toFixed(2)}</div>
            <div class="details">
                <div class="detail-row">
                    <span>Payment ID</span>
                    <span style="font-weight: bold;">${payment.id}</span>
                </div>
                <div class="detail-row">
                    <span>Method</span>
                    <span style="font-weight: bold;">${payment.method}</span>
                </div>
                <div class="detail-row">
                    <span>Date</span>
                    <span style="font-weight: bold;">${new Date().toLocaleDateString()}</span>
                </div>
                ${payment.referenceNumber ? `
                <div class="detail-row">
                    <span>Reference</span>
                    <span style="font-weight: bold;">${payment.referenceNumber}</span>
                </div>
                ` : ''}
                ${payment.receiptNumber ? `
                <div class="detail-row">
                    <span>Advice Number</span>
                    <span style="font-weight: bold;">${payment.receiptNumber}</span>
                </div>
                ` : ''}
            </div>
            ${signedReceiptUrl ? `
            <div style="text-align: center; margin-top: 30px;">
                <a href="${signedReceiptUrl}" style="background: #10b981; color: white; padding: 12px 25px; text-decoration: none; border-radius: 5px; font-weight: bold; display: inline-block;">Download Remittance Advice</a>
            </div>
            ` : ''}
        </div>
        <div class="footer">
            <p>This is an automated notification from ${company?.name || 'the company'}</p>
        </div>
    </div>
</body>
</html>
            `;

            const nodemailer = await import('nodemailer');
            const transporter = nodemailer.default.createTransport({
                host: process.env.EMAIL_HOST,
                port: parseInt(process.env.EMAIL_PORT || '465'),
                secure: true,
                auth: {
                    user: process.env.EMAIL_USER,
                    pass: process.env.EMAIL_PASS,
                },
            });

            await transporter.sendMail({
                from: `"${company?.name || 'Payment System'}" <${process.env.EMAIL_USER}>`,
                to: vendor.email,
                subject: `✅ Payment Successful - ₹${payment.amount.toFixed(2)}`,
                html: emailHtml,
            });

            logger.info(`Payment email sent to ${vendor.email}`);
        } catch (error) {
            logger.error('Error sending payment email:', error);
        }
    }

    // ==================== GATEWAY PAYMENT METHODS ====================

    /**
     * Create gateway payment (BankTransfer/UPI) - Creates pending payment with Razorpay order
     * @param {Object} data - Payment data
     * @param {string} companyId - Company ID (multi-tenant)
     * @param {string} createdById - User/Employee ID who created the payment
     * @returns {Object} Payment with paymentLink
     */
    async createGatewayPayment(data, companyId, createdById) {
        const { vendorId, amount, method, notes, purchaseOrderId, billId, paymentDate } = data; // Added billId

        // Validate vendor (multi-tenant check)
        const vendor = await prisma.vendor.findFirst({
            where: { id: vendorId, companyId }
        });
        if (!vendor) throw new Error('Vendor not found');

        // Validate method is gateway type
        const gatewayMethods = ['BankTransfer', 'UPI'];
        if (!gatewayMethods.includes(method)) {
            throw new Error(`Invalid gateway method. Use: ${gatewayMethods.join(', ')}`);
        }

        // Validate PO if provided (multi-tenant check)
        let purchaseOrder = null;
        if (purchaseOrderId) {
            purchaseOrder = await prisma.purchaseOrder.findFirst({
                where: { id: purchaseOrderId, companyId, vendorId }
            });
            if (!purchaseOrder) throw new Error('Purchase order not found or vendor mismatch');
        }

        // Validate Bill if provided
        let bill = null;
        if (billId) {
            bill = await prisma.vendorTransaction.findFirst({
                where: { id: billId, companyId, vendorId, transactionType: 'Purchase' }
            });
            if (!bill) throw new Error('Bill not found or vendor mismatch');
        }

        // Check for existing pending gateway payment
        // We check for PO OR Bill match
        const duplicateCheckWhere = {
            companyId,
            status: { in: ['Pending', 'Processing'] },
            method: { in: gatewayMethods }
        };
        if (purchaseOrderId) duplicateCheckWhere.purchaseOrderId = purchaseOrderId;
        if (billId) duplicateCheckWhere.billId = billId;

        if (purchaseOrderId || billId) {
            const existingPending = await prisma.vendorPayment.findFirst({
                where: duplicateCheckWhere
            });
            if (existingPending) {
                // Return existing payment link instead of creating duplicate
                const existingToken = existingPending.metadata?.paymentToken;
                if (existingToken) {
                    logger.info(`Returning existing pending payment for Bill/PO`);
                    return {
                        payment: existingPending,
                        paymentLink: `${process.env.FRONTEND_URL}/vendor/pay/${existingToken}`,
                        orderId: existingPending.metadata?.gatewayOrderId, // Get from metadata
                        isExisting: true
                    };
                }
            }
        }

        // Get company for Razorpay notes
        const company = await prisma.company.findUnique({
            where: { id: companyId },
            select: { name: true }
        });

        // Create Razorpay order
        const order = await razorpay.orders.create({
            amount: Math.round(amount * 100), // Convert to paise
            currency: 'INR',
            receipt: `VP_${billId ? bill.referenceNumber : (purchaseOrder?.poNumber || vendorId.slice(-8))}`,
            notes: {
                type: 'vendor_payment',
                vendorId,
                vendorName: vendor.name,
                companyId,
                companyName: company?.name,
                purchaseOrderId: purchaseOrderId || null,
                poNumber: purchaseOrder?.poNumber || null,
                billId: billId || null,
                billRef: bill?.referenceNumber || null
            }
        });

        // Generate unique payment token
        const paymentToken = crypto.randomBytes(32).toString('hex');
        const paymentLink = `${process.env.FRONTEND_URL}/vendor/pay/${paymentToken}`;
        const expiryDate = new Date();
        expiryDate.setDate(expiryDate.getDate() + 7); // 7 days validity

        // Create pending payment
        const payment = await prisma.vendorPayment.create({
            data: {
                vendorId,
                companyId,
                purchaseOrderId: purchaseOrderId || null,
                billId: billId || null, // Store billId
                amount,
                currency: 'INR',
                status: 'Pending',
                method,
                notes,
                vendorName: vendor.name,
                vendorEmail: vendor.email,
                paymentType: 'General',
                metadata: {
                    gatewayOrderId: order.id,
                    paymentToken,
                    paymentLink,
                    paymentLinkExpiry: expiryDate.toISOString(),
                    razorpayKeyId: process.env.RAZORPAY_KEY_ID,
                    createdById
                }
            },
            include: {
                vendor: true,
                purchaseOrder: { select: { id: true, poNumber: true } },
                company: true
            }
        });

        logger.info(`Gateway payment created: ${payment.id} - ${method} ₹${amount} for vendor ${vendor.name}`);

        return {
            payment,
            paymentLink,
            orderId: order.id,
            razorpayKeyId: process.env.RAZORPAY_KEY_ID
        };
    }

    async getPaymentDetailsByToken(token) {
        // SECURE & EFFICIENT: Use targeted metadata query instead of global findMany
        const payment = await prisma.vendorPayment.findFirst({
            where: {
                status: { in: ['Pending', 'Processing'] },
                metadata: {
                    path: ['paymentToken'],
                    equals: token
                }
            },
            include: {
                vendor: { select: { id: true, name: true, email: true } },
                purchaseOrder: { select: { id: true, poNumber: true } },
                company: { select: { id: true, name: true, logoUrl: true } }
            }
        });
        if (!payment) {
            throw new Error('Payment not found or link has expired');
        }

        // Check if link is expired
        const expiry = payment.metadata?.paymentLinkExpiry;
        if (expiry && new Date() > new Date(expiry)) {
            throw new Error('Payment link has expired');
        }

        // Check if already paid
        if (payment.status === 'Success') {
            throw new Error('Payment already completed');
        }

        return {
            payment: {
                id: payment.id,
                amount: payment.amount,
                status: payment.status,
                method: payment.method,
                vendorName: payment.vendorName,
                vendorEmail: payment.vendorEmail,
                notes: payment.notes,
                purchaseOrder: payment.purchaseOrder,
                company: payment.company
            },
            orderId: payment.metadata?.gatewayOrderId, // Get from metadata
            razorpayKeyId: payment.metadata?.razorpayKeyId || process.env.RAZORPAY_KEY_ID
        };
    }

    /**
     * Verify Razorpay payment signature
     */
    verifyPaymentSignature(orderId, paymentId, signature) {
        const text = `${orderId}|${paymentId}`;
        const generated_signature = crypto
            .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
            .update(text)
            .digest('hex');

        return generated_signature === signature;
    }

    /**
     * Generate Razorpay Payment Link for a Bill
     */
    async generatePaymentLink(billId, companyId, createdById) {
        try {
            const bill = await prisma.vendorTransaction.findFirst({
                where: { id: billId, companyId, transactionType: 'Purchase' },
                include: { vendor: true }
            });

            if (!bill) throw new Error('Bill not found');
            if (bill.status === 'Paid') throw new Error('Bill is already paid');
            if (bill.status === 'AwaitingApproval') throw new Error('Bill must be acknowledged by vendor first');
            if (bill.status === 'Disputed') throw new Error('Cannot pay a disputed bill');

            const amountInPaise = Math.round(bill.balanceAmount * 100);

            const paymentLink = await razorpay.paymentLink.create({
                amount: amountInPaise,
                currency: "INR",
                accept_partial: false,
                description: `Payment for Bill ${bill.referenceNumber}`,
                customer: {
                    name: bill.vendor.name,
                    email: bill.vendor.email,
                    contact: bill.vendor.phone || ""
                },
                notify: {
                    sms: true,
                    email: true
                },
                reminder_enable: true,
                notes: {
                    billId: bill.id,
                    companyId: companyId,
                    createdById: createdById
                },
                callback_url: `${process.env.FRONTEND_URL}/vendor-portal/payments/callback`,
                callback_method: "get"
            });

            // Create a pending payment record
            const payment = await prisma.vendorPayment.create({
                data: {
                    vendorId: bill.vendorId,
                    companyId,
                    billId: bill.id,
                    amount: bill.balanceAmount,
                    currency: 'INR',
                    status: 'Pending',
                    method: 'Razorpay',
                    referenceNumber: paymentLink.id,
                    vendorName: bill.vendor.name,
                    vendorEmail: bill.vendor.email,
                    paymentType: 'General',
                    metadata: {
                        gatewayOrderId: paymentLink.order_id,
                        paymentLinkId: paymentLink.id,
                        paymentLinkUrl: paymentLink.short_url,
                        createdById
                    }
                }
            });

            return { paymentLink: paymentLink.short_url, paymentId: payment.id };
        } catch (error) {
            logger.error(`Error generating payment link: ${error.message}`);
            throw error;
        }
    }

    /**
     * Handle gateway payment success callback
     * @param {Object} paymentData - Razorpay callback data
     * @returns {Object} Updated payment
     */
    async handlePaymentSuccess(paymentData) {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = paymentData;

        // Verify signature
        const isValid = this.verifyPaymentSignature(
            razorpay_order_id,
            razorpay_payment_id,
            razorpay_signature
        );

        if (!isValid) {
            throw new Error('Invalid payment signature');
        }

        // SECURE & EFFICIENT: Find payment directly by gateway order ID
        const payment = await prisma.vendorPayment.findFirst({
            where: {
                status: { in: ['Pending', 'Processing'] },
                metadata: {
                    path: ['gatewayOrderId'],
                    equals: razorpay_order_id
                }
            },
            include: {
                vendor: true,
                purchaseOrder: true,
                company: true
            }
        });

        if (!payment) {
            throw new Error('Payment record not found');
        }

        // Prevent double processing
        if (payment.status === 'Success') {
            logger.warn(`Payment ${payment.id} already processed - skipping`);
            return payment;
        }

        // Update payment status to Success
        const updatedPayment = await prisma.vendorPayment.update({
            where: { id: payment.id },
            data: {
                status: 'Success',
                referenceNumber: razorpay_payment_id, // Store payment ID as reference
                completedAt: new Date(),
                metadata: {
                    ...Object(payment.metadata),
                    gatewayPaymentId: razorpay_payment_id,
                    gatewaySignature: razorpay_signature,
                    verifiedAt: new Date().toISOString(),
                    verificationMethod: 'razorpay_signature'
                }
            },
            include: {
                vendor: true,
                purchaseOrder: true
            }
        });

        // Update vendor outstanding
        await prisma.vendor.update({
            where: { id: payment.vendorId, companyId: payment.companyId }, // Multi-tenant safety
            data: { outstandingAmount: { decrement: payment.amount } }
        });

        // Sync with linked bills if PO exists
        if (payment.purchaseOrderId) {
            await this.syncPoBills(payment.purchaseOrderId, payment.amount, payment.companyId, payment.vendorId);
        }

        // Sync standalone bill if provided
        if (payment.billId) {
            await this.syncBillPayment(payment.billId, payment.amount, payment.companyId);
        }

        // Update PO status if applicable
        if (payment.purchaseOrderId) {
            await this.updatePOStatus(payment.purchaseOrderId, payment.companyId);
        }

        // Create Ledger Entry (VendorTransaction - Payment)
        await prisma.vendorTransaction.create({
            data: {
                vendorId: payment.vendorId,
                companyId: payment.companyId,
                transactionType: 'Payment',
                amount: payment.amount,
                totalAmount: payment.amount,
                paidAmount: payment.amount,
                balanceAmount: 0,
                status: 'Paid',
                date: new Date(),
                referenceNumber: razorpay_payment_id,
                description: `Gateway Payment via ${payment.method}`,
                createdBy: payment.metadata?.createdById || 'SYSTEM', // Required field
                metadata: {
                    ...Object(payment.metadata),
                    paymentId: updatedPayment.id,
                    purchaseOrderId: payment.purchaseOrderId,
                    billId: payment.billId,
                    gatewayPaymentId: razorpay_payment_id,
                    gatewayOrderId: razorpay_order_id
                }
            }
        });

        // NEW: Generate and save Payment Advice
        try {
            await this.generateAndSaveAdvice(updatedPayment.id, payment.companyId);
        } catch (adviceError) {
            logger.error(`Failed to generate advice for gateway payment ${payment.id}: ${adviceError.message}`);
        }

        // Re-fetch for final response
        const finalPayment = await prisma.vendorPayment.findUnique({
            where: { id: updatedPayment.id },
            include: { vendor: true, purchaseOrder: true, company: true }
        });

        // Send confirmation email
        await this.sendPaymentConfirmation(finalPayment, 'success');

        // NEW: Auto-create bank withdrawal transaction
        try {
            await bankTransactionAutoService.createFromVendorPayment(
                { ...finalPayment, paymentDate: new Date() },
                payment.companyId
            );
        } catch (bankError) {
            logger.error('Failed to auto-create bank transaction:', bankError);
        }

        // NEW: Auto-create journal entry for ledger
        try {
            await doubleEntryService.createVendorPaymentEntry(
                finalPayment,
                payment.companyId
            );
        } catch (journalError) {
            logger.error('Failed to auto-create journal entry:', journalError);
        }

        logger.info(`Gateway payment completed: ${payment.id} - ₹${payment.amount} for vendor ${payment.vendor?.name}`);

        return finalPayment;
    }

    /**
     * Generate and save Vendor Payment Advice (Enterprise Grade)
     */
    async generateAndSaveAdvice(paymentId, companyId) {
        return prisma.$transaction(async (tx) => {
            const payment = await tx.vendorPayment.findUnique({
                where: { id: paymentId, companyId },
                include: { vendor: true, purchaseOrder: true, company: true }
            });

            if (!payment) throw new Error('Payment not found');
            if (payment.status !== 'Success') throw new Error('Payment must be successful to generate advice');

            // 1. Generate sequential receipt number
            const receiptNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'VENDOR_PAYMENT_ADVICE');

            // 2. Generate PDF Buffer
            const pdfBuffer = await generateVendorPaymentAdvicePDFBuffer(
                { ...payment, receiptNumber },
                payment.company,
                payment.vendor,
                payment.purchaseOrder
            );

            // 3. Upload to S3
            const s3Folder = `companies/${companyId}/vendor-payments/${paymentId}`;
            const fileName = `PaymentAdvice_${receiptNumber.replace(/\//g, '-')}.pdf`;
            const s3Result = await uploadBufferToS3(pdfBuffer, s3Folder, fileName, 'application/pdf');

            // 4. Update core record
            return tx.vendorPayment.update({
                where: { id: paymentId },
                data: {
                    receiptNumber,
                    receiptUrl: s3Result.url,
                    receiptS3Key: s3Result.key
                }
            });
        });
    }
}

export default new VendorPaymentService();
