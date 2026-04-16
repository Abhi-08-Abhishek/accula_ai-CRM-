import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";
import { notifyTicketCreated, notifyTicketReplied } from "../../services/notification/notificationEventEmitter.js";
import DocumentNumberService from "../../services/document/documentNumberService.js";

const logger = createLogger("customerPortalTicket");


/**
 * Create ticket
 */
export const createTicket = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { subject, description, category, priority, relatedType, relatedId } = req.body;

        if (!subject || !description) {
            return res.status(400).json({
                success: false,
                message: "Subject and description are required"
            });
        }

        const ticket = await prisma.$transaction(async (tx) => {
            const ticketNumber = await DocumentNumberService.generateNextNumber(tx, companyId, 'TICKET');

            return tx.customerTicket.create({
                data: {
                    customerId,
                    companyId,
                    ticketNumber,
                    subject,
                    description,
                    category: category || 'General',
                    priority: priority || 'Medium',
                    relatedType: relatedType || null,
                    relatedId: relatedId || null
                },
                include: {
                    replies: true
                }
            });
        });

        // Trigger Internal Notification (Async)
        notifyTicketCreated({
            companyId,
            ticket: ticket,
            customerName: req.portalAuth.customerName || "Active Customer"
        }).catch(err => logger.error("Ticket creation notification failed:", err));

        res.status(201).json({
            success: true,
            message: "Ticket created successfully",
            data: { ticket }
        });
    } catch (error) {
        logger.error("Create ticket error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to create ticket",
            error: error.message
        });
    }
};

/**
 * Get customer's tickets
 */
export const getTickets = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { status, page = 1, limit = 20 } = req.query;

        const where = { customerId, companyId };
        if (status) where.status = status;

        const [tickets, total] = await Promise.all([
            prisma.customerTicket.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    _count: { select: { replies: true } }
                }
            }),
            prisma.customerTicket.count({ where })
        ]);

        res.json({
            success: true,
            data: {
                tickets,
                pagination: {
                    page: parseInt(page),
                    limit: parseInt(limit),
                    total,
                    totalPages: Math.ceil(total / parseInt(limit))
                }
            }
        });
    } catch (error) {
        logger.error("Get tickets error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch tickets",
            error: error.message
        });
    }
};

/**
 * Get ticket by ID with replies
 */
export const getTicketById = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const ticket = await prisma.customerTicket.findFirst({
            where: { id, customerId, companyId },
            include: {
                replies: {
                    orderBy: { createdAt: 'asc' }
                }
            }
        });

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found"
            });
        }

        res.json({
            success: true,
            data: { ticket }
        });
    } catch (error) {
        logger.error("Get ticket error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch ticket",
            error: error.message
        });
    }
};

/**
 * Add reply to ticket
 */
export const addReply = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;
        const { message } = req.body;

        if (!message) {
            return res.status(400).json({
                success: false,
                message: "Message is required"
            });
        }

        const ticket = await prisma.customerTicket.findFirst({
            where: { id, customerId, companyId }
        });

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found"
            });
        }

        if (ticket.status === 'Closed') {
            return res.status(400).json({
                success: false,
                message: "Cannot reply to closed ticket"
            });
        }

        const reply = await prisma.customerTicketReply.create({
            data: {
                ticketId: id,
                message,
                isStaff: false,
                createdBy: null
            }
        });

        // Trigger Internal Notification (Async)
        notifyTicketReplied({
            companyId,
            ticket: ticket,
            customerName: req.portalAuth.customerName || "Active Customer",
            messageSnippet: message
        }).catch(err => logger.error("Ticket reply notification failed:", err));

        // Update ticket status if it was waiting on customer
        if (ticket.status === 'WaitingOnCustomer') {
            await prisma.customerTicket.update({
                where: { id },
                data: { status: 'Open' }
            });
        }

        res.status(201).json({
            success: true,
            message: "Reply added",
            data: { reply }
        });
    } catch (error) {
        logger.error("Add reply error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to add reply",
            error: error.message
        });
    }
};

/**
 * Close ticket
 */
export const closeTicket = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;
        const { id } = req.params;

        const ticket = await prisma.customerTicket.findFirst({
            where: { id, customerId, companyId }
        });

        if (!ticket) {
            return res.status(404).json({
                success: false,
                message: "Ticket not found"
            });
        }

        if (ticket.status === 'Closed') {
            return res.status(400).json({
                success: false,
                message: "Ticket is already closed"
            });
        }

        await prisma.customerTicket.update({
            where: { id },
            data: {
                status: 'Closed',
                closedAt: new Date()
            }
        });

        res.json({
            success: true,
            message: "Ticket closed"
        });
    } catch (error) {
        logger.error("Close ticket error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to close ticket",
            error: error.message
        });
    }
};

/**
 * Get ticket stats
 */
export const getTicketStats = async (req, res) => {
    try {
        const { customerId, companyId } = req.portalAuth;

        const [total, open, resolved, closed] = await Promise.all([
            prisma.customerTicket.count({ where: { customerId, companyId } }),
            prisma.customerTicket.count({ where: { customerId, companyId, status: 'Open' } }),
            prisma.customerTicket.count({ where: { customerId, companyId, status: 'Resolved' } }),
            prisma.customerTicket.count({ where: { customerId, companyId, status: 'Closed' } })
        ]);

        res.json({
            success: true,
            data: {
                stats: { total, open, resolved, closed, pending: total - closed - resolved }
            }
        });
    } catch (error) {
        logger.error("Get ticket stats error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to get stats",
            error: error.message
        });
    }
};
