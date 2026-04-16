/**
 * PostgreSQL-based Job Queue Service
 * Alternative to Bull/Redis for background job processing
 */

import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';

const logger = createLogger('job-queue');

class JobQueueService {
    constructor() {
        this.isProcessing = false;
        this.processingInterval = null;
    }

    /**
     * Add a job to the queue
     */
    async addJob(name, data, options = {}) {
        const {
            priority = 0,
            maxAttempts = 3,
            scheduledFor = new Date(),
        } = options;

        try {
            const job = await prisma.jobQueue.create({
                data: {
                    name,
                    data,
                    priority,
                    maxAttempts,
                    scheduledFor,
                },
            });

            logger.info('Job added to queue', {
                jobId: job.id,
                name: job.name,
                priority: job.priority,
            });

            return job;
        } catch (error) {
            logger.error('Failed to add job to queue', { error: error.message, name, data });
            throw error;
        }
    }

    /**
     * Start processing jobs
     */
    startProcessing(intervalMs = 5000) {
        if (this.isProcessing) {
            logger.warn('Job processing already started');
            return;
        }

        this.isProcessing = true;
        logger.info('Starting job queue processing', { intervalMs });

        this.processingInterval = setInterval(async () => {
            await this.processNextJobs();
        }, intervalMs);

        // Process immediately on start
        this.processNextJobs();
    }

    /**
     * Stop processing jobs
     */
    stopProcessing() {
        if (this.processingInterval) {
            clearInterval(this.processingInterval);
            this.processingInterval = null;
            this.isProcessing = false;
            logger.info('Stopped job queue processing');
        }
    }

    /**
     * Process next batch of jobs
     */
    async processNextJobs(batchSize = 5) {
        try {
            // Get pending jobs ordered by priority and scheduled time
            const jobs = await prisma.jobQueue.findMany({
                where: {
                    status: 'pending',
                    scheduledFor: { lte: new Date() },
                    attempts: { lt: prisma.jobQueue.fields.maxAttempts },
                },
                orderBy: [
                    { priority: 'desc' },
                    { scheduledFor: 'asc' },
                ],
                take: batchSize,
            });

            if (jobs.length === 0) return;

            logger.info(`Processing ${jobs.length} jobs`);

            // Process jobs in parallel
            await Promise.allSettled(
                jobs.map(job => this.processJob(job))
            );
        } catch (error) {
            logger.error('Error processing job batch', { error: error.message });
        }
    }

    /**
     * Process a single job
     */
    async processJob(job) {
        const startTime = Date.now();

        try {
            // Mark as processing
            await prisma.jobQueue.update({
                where: { id: job.id },
                data: {
                    status: 'processing',
                    startedAt: new Date(),
                    attempts: { increment: 1 },
                },
            });

            logger.info('Processing job', {
                jobId: job.id,
                name: job.name,
                attempt: job.attempts + 1,
            });

            // Execute job based on type
            const result = await this.executeJob(job);

            // Mark as completed
            await prisma.jobQueue.update({
                where: { id: job.id },
                data: {
                    status: 'completed',
                    result,
                    completedAt: new Date(),
                },
            });

            const duration = Date.now() - startTime;
            logger.info('Job completed successfully', {
                jobId: job.id,
                name: job.name,
                duration,
            });

            return result;
        } catch (error) {
            logger.error('Job failed', {
                jobId: job.id,
                name: job.name,
                error: error.message,
                attempt: job.attempts + 1,
            });

            // Check if we should retry
            const shouldRetry = job.attempts + 1 < job.maxAttempts;

            await prisma.jobQueue.update({
                where: { id: job.id },
                data: {
                    status: shouldRetry ? 'pending' : 'failed',
                    error: error.message,
                    // Exponential backoff for retry
                    scheduledFor: shouldRetry
                        ? new Date(Date.now() + Math.pow(2, job.attempts) * 1000)
                        : undefined,
                },
            });

            throw error;
        }
    }

    /**
     * Execute job based on type
     */
    async executeJob(job) {
        const handlers = {
            'pdf-generation': this.handlePdfGeneration.bind(this),
            'email-sending': this.handleEmailSending.bind(this),
            'invoice-reminder': this.handleInvoiceReminder.bind(this),
        };

        const handler = handlers[job.name];
        if (!handler) {
            throw new Error(`Unknown job type: ${job.name}`);
        }

        return await handler(job.data);
    }

    /**
     * Handle PDF generation job
     */
    async handlePdfGeneration(data) {
        const { invoiceId } = data;
        const { generateInvoicePDFBuffer } = await import('../../utils/invoice/pdfGenerator.js');
        const { uploadToS3 } = await import('../../utils/invoice/s3Upload.js');

        // Fetch invoice with relations
        const invoice = await prisma.invoice.findUnique({
            where: { id: invoiceId },
            include: {
                items: true,
                customer: true,
                company: true,
            },
        });

        if (!invoice) {
            throw new Error(`Invoice not found: ${invoiceId}`);
        }

        // Generate PDF
        const pdfBuffer = await generateInvoicePDFBuffer(invoice);

        // Upload to S3
        const pdfUrl = await uploadToS3(
            pdfBuffer,
            `invoices/${invoice.companyId}/${invoice.invoiceNumber}.pdf`
        );

        // Update invoice
        await prisma.invoice.update({
            where: { id: invoiceId },
            data: {
                pdfUrl,
                pdfStatus: 'completed',
                pdfGeneratedAt: new Date(),
                pdfError: null,
            },
        });

        return { pdfUrl };
    }

    /**
     * Handle email sending job
     */
    async handleEmailSending(data) {
        const { invoiceId, recipientEmail } = data;
        const { sendInvoiceEmail } = await import('../../utils/invoice/email.js');

        const invoice = await prisma.invoice.findUnique({
            where: { id: invoiceId },
            include: {
                items: true,
                customer: true,
                company: true,
            },
        });

        if (!invoice) {
            throw new Error(`Invoice not found: ${invoiceId}`);
        }

        await sendInvoiceEmail(recipientEmail, invoice);

        // Update invoice status
        await prisma.invoice.update({
            where: { id: invoiceId },
            data: {
                sentAt: new Date(),
                status: invoice.status === 'draft' ? 'sent' : invoice.status,
            },
        });

        return { sent: true, email: recipientEmail };
    }

    /**
     * Handle invoice reminder job
     */
    async handleInvoiceReminder(data) {
        const { invoiceId } = data;
        // Implementation for reminder logic
        logger.info('Processing invoice reminder', { invoiceId });
        return { reminded: true };
    }

    /**
     * Get job status
     */
    async getJobStatus(jobId) {
        return await prisma.jobQueue.findUnique({
            where: { id: jobId },
        });
    }

    /**
     * Cancel a job
     */
    async cancelJob(jobId) {
        return await prisma.jobQueue.update({
            where: { id: jobId },
            data: { status: 'cancelled' },
        });
    }

    /**
     * Clean up old completed jobs
     */
    async cleanupOldJobs(daysToKeep = 7) {
        const cutoffDate = new Date();
        cutoffDate.setDate(cutoffDate.getDate() - daysToKeep);

        const result = await prisma.jobQueue.deleteMany({
            where: {
                status: { in: ['completed', 'failed'] },
                completedAt: { lt: cutoffDate },
            },
        });

        logger.info('Cleaned up old jobs', { deleted: result.count });
        return result;
    }
}

// Singleton instance
const jobQueueService = new JobQueueService();

// Cleanup on process exit
process.on('SIGINT', () => {
    jobQueueService.stopProcessing();
    process.exit();
});

process.on('SIGTERM', () => {
    jobQueueService.stopProcessing();
    process.exit();
});

export default jobQueueService;
