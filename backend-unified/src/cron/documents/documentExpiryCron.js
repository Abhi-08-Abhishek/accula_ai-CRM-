import cron from "node-cron";
import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { createNotification } from "../../services/notification/notificationService.js";

const logger = createLogger("cron:document-expiry");

/**
 * Check for expiring documents and send notifications
 * Runs daily at 9:00 AM
 */
const checkDocumentExpiry = async () => {
    logger.info("Starting document expiry check...");

    try {
        const today = new Date();
        const notificationThresholds = [30, 7, 1]; // Days before expiry to notify

        // 1. Check Vendor Documents
        for (const days of notificationThresholds) {
            const targetDate = new Date(today);
            targetDate.setDate(targetDate.getDate() + days);

            // Format dates to match just the day (ignoring time)
            const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
            const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

            const expiringDocs = await prisma.vendorUploadedDocument.findMany({
                where: {
                    validUntil: {
                        gte: startOfDay,
                        lte: endOfDay
                    },
                    status: 'Verified', // Only check verified documents
                    vendor: {
                        status: 'Active'
                    }
                },
                include: {
                    vendor: {
                        select: {
                            id: true,
                            name: true,
                            email: true,
                            companyId: true
                        }
                    }
                }
            });

            for (const doc of expiringDocs) {
                // Create Notification for Company Admins
                // We'll need to find admins for this company or just notify the vendor

                // Notify Vendor via System Notification (if portal exists)
                // For now, logging and creating a system notification for the company

                await createNotification({
                    companyId: doc.vendor.companyId,
                    title: "Document Expiring Soon",
                    message: `Document "${doc.documentType}" for vendor "${doc.vendor.name}" expires in ${days} days.`,
                    type: "ALERT",
                    data: { entityId: doc.id, entityType: "vendor_document" },
                    actionUrl: `/vendors/${doc.vendor.id}/documents`
                });

                logger.info(`Created expiry notification for vendor document: ${doc.id} (${days} days left)`);
            }
        }

        // 2. Check Customer Contracts
        for (const days of notificationThresholds) {
            const targetDate = new Date(today);
            targetDate.setDate(targetDate.getDate() + days);

            const startOfDay = new Date(targetDate.setHours(0, 0, 0, 0));
            const endOfDay = new Date(targetDate.setHours(23, 59, 59, 999));

            const expiringContracts = await prisma.customerContract.findMany({
                where: {
                    endDate: {
                        gte: startOfDay,
                        lte: endOfDay
                    },
                    status: 'Active'
                },
                include: {
                    customer: {
                        select: {
                            id: true,
                            name: true,
                            companyId: true
                        }
                    }
                }
            });

            for (const contract of expiringContracts) {
                await createNotification({
                    companyId: contract.customer.companyId,
                    title: "Contract Expiring Soon",
                    message: `Contract "${contract.title}" for customer "${contract.customer.name}" expires in ${days} days.`,
                    type: "ALERT",
                    data: { entityId: contract.id, entityType: "customer_contract" },
                    actionUrl: `/customers/${contract.customer.id}`
                });

                logger.info(`Created expiry notification for contract: ${contract.id} (${days} days left)`);
            }
        }

        logger.info("Document expiry check completed.");

    } catch (error) {
        logger.error("Error in document expiry check:", error);
    }
};

// Schedule the task
// 0 9 * * * = At 09:00 AM every day
const task = cron.schedule("0 9 * * *", checkDocumentExpiry, {
    scheduled: false, // Don't start immediately on import, wait for explicit start if needed, or set true
    timezone: "Asia/Kolkata"
});

// Actually, in this project structure, files in 'cron/' usually start the job immediately or export a function
// Looking at server.js, imports are like `import "./cron/admin/..."` which implies side-effects (auto-start).
// So I will start it immediately.

task.start();

logger.info("Document expiry cron job initialized (09:00 AM IST)");

export default task;
