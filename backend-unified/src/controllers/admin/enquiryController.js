import prisma from '../../utils/prisma.js';

// Create enquiry (public - no auth required)
export const createEnquiry = async (req, res) => {
    try {
        const { name, email, phone, company, message } = req.body;

        if (!name || !email || !message) {
            return res.status(400).json({
                success: false,
                error: 'Name, email and message are required'
            });
        }

        const enquiry = await prisma.enquiry.create({
            data: {
                name,
                email,
                phone: phone || null,
                company: company || null,
                message
            }
        });

        res.status(201).json({
            success: true,
            message: 'Enquiry submitted successfully! We will contact you soon.',
            data: enquiry
        });
    } catch (error) {
        console.error('Error creating enquiry:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to submit enquiry'
        });
    }
};

// Get all enquiries (admin only)
export const getAllEnquiries = async (req, res) => {
    try {
        const { status, page = 1, limit = 20 } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const where = {};
        if (status) {
            where.status = status;
        }

        const [enquiries, total] = await Promise.all([
            prisma.enquiry.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip,
                take: parseInt(limit)
            }),
            prisma.enquiry.count({ where })
        ]);

        res.json({
            success: true,
            data: enquiries,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        console.error('Error fetching enquiries:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch enquiries'
        });
    }
};

// Update enquiry status (admin only)
export const updateEnquiryStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!['New', 'Contacted', 'Resolved', 'Closed'].includes(status)) {
            return res.status(400).json({
                success: false,
                error: 'Invalid status. Must be New, Contacted, Resolved, or Closed'
            });
        }

        const enquiry = await prisma.enquiry.update({
            where: { id },
            data: { status }
        });

        res.json({
            success: true,
            message: 'Enquiry status updated',
            data: enquiry
        });
    } catch (error) {
        console.error('Error updating enquiry:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update enquiry'
        });
    }
};

// Delete enquiry (admin only)
export const deleteEnquiry = async (req, res) => {
    try {
        const { id } = req.params;

        await prisma.enquiry.delete({
            where: { id }
        });

        res.json({
            success: true,
            message: 'Enquiry deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting enquiry:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete enquiry'
        });
    }
};
