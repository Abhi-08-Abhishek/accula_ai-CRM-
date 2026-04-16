import prisma from "../../utils/prisma.js";
import { createLogger } from "../../common/middleware/logger.js";

const logger = createLogger("ticketAdmin");

/**
 * Get all tickets (admin view)
 */
export const getAllTickets = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { status, priority, customerId, page = 1, limit = 20 } = req.query;

        const where = { companyId };
        if (status) where.status = status;
        if (priority) where.priority = priority;
        if (customerId) where.customerId = customerId;

        const [tickets, total] = await Promise.all([
            prisma.customerTicket.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip: (parseInt(page) - 1) * parseInt(limit),
                take: parseInt(limit),
                include: {
                    customer: { select: { id: true, name: true, email: true } },
                    _count: { select: { replies: true } }
                }
            }),
            prisma.customerTicket.count({ where })
        ]);

        res.json({
            success: true,
            tickets,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        logger.error("Get all tickets error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch tickets", error: error.message });
    }
};

/**
 * Get ticket by ID with replies (admin view)
 */
export const getTicketById = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;

        const ticket = await prisma.customerTicket.findFirst({
            where: { id, companyId },
            include: {
                customer: { select: { id: true, name: true, email: true, phone: true } },
                replies: { orderBy: { createdAt: 'asc' } }
            }
        });

        if (!ticket) {
            return res.status(404).json({ success: false, message: "Ticket not found" });
        }

        res.json({ success: true, ticket });
    } catch (error) {
        logger.error("Get ticket error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch ticket", error: error.message });
    }
};

/**
 * Add staff reply to ticket
 */
export const addStaffReply = async (req, res) => {
    try {
        const { companyId, userId, employeeId } = req.auth;
        const { id } = req.params;
        const { message } = req.body;

        if (!message) {
            return res.status(400).json({ success: false, message: "Message is required" });
        }

        const ticket = await prisma.customerTicket.findFirst({
            where: { id, companyId }
        });

        if (!ticket) {
            return res.status(404).json({ success: false, message: "Ticket not found" });
        }

        if (ticket.status === 'Closed') {
            return res.status(400).json({ success: false, message: "Cannot reply to closed ticket" });
        }

        const reply = await prisma.customerTicketReply.create({
            data: {
                ticketId: id,
                message,
                isStaff: true,
                createdBy: userId || employeeId
            }
        });

        // Update ticket status to WaitingOnCustomer
        await prisma.customerTicket.update({
            where: { id },
            data: { status: 'WaitingOnCustomer', updatedAt: new Date() }
        });

        res.status(201).json({ success: true, message: "Reply added", reply });
    } catch (error) {
        logger.error("Add staff reply error:", error);
        res.status(500).json({ success: false, message: "Failed to add reply", error: error.message });
    }
};

/**
 * Update ticket status
 */
export const updateTicketStatus = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const { id } = req.params;
        const { status } = req.body;

        const validStatuses = ['Open', 'InProgress', 'WaitingOnCustomer', 'Resolved', 'Closed'];
        if (!validStatuses.includes(status)) {
            return res.status(400).json({ success: false, message: "Invalid status" });
        }

        const ticket = await prisma.customerTicket.findFirst({
            where: { id, companyId }
        });

        if (!ticket) {
            return res.status(404).json({ success: false, message: "Ticket not found" });
        }

        const updateData = { status, updatedAt: new Date() };
        if (status === 'Closed' || status === 'Resolved') {
            updateData.closedAt = new Date();
        }

        const updated = await prisma.customerTicket.update({
            where: { id },
            data: updateData
        });

        res.json({ success: true, message: `Ticket ${status.toLowerCase()}`, ticket: updated });
    } catch (error) {
        logger.error("Update ticket status error:", error);
        res.status(500).json({ success: false, message: "Failed to update ticket", error: error.message });
    }
};

/**
 * Get ticket stats for admin
 */
export const getTicketStats = async (req, res) => {
    try {
        const { companyId } = req.auth;

        const [total, open, inProgress, waitingOnCustomer, resolved, closed] = await Promise.all([
            prisma.customerTicket.count({ where: { companyId } }),
            prisma.customerTicket.count({ where: { companyId, status: 'Open' } }),
            prisma.customerTicket.count({ where: { companyId, status: 'InProgress' } }),
            prisma.customerTicket.count({ where: { companyId, status: 'WaitingOnCustomer' } }),
            prisma.customerTicket.count({ where: { companyId, status: 'Resolved' } }),
            prisma.customerTicket.count({ where: { companyId, status: 'Closed' } })
        ]);

        res.json({
            success: true,
            stats: { total, open, inProgress, waitingOnCustomer, resolved, closed }
        });
    } catch (error) {
        logger.error("Get ticket stats error:", error);
        res.status(500).json({ success: false, message: "Failed to get stats", error: error.message });
    }
};
