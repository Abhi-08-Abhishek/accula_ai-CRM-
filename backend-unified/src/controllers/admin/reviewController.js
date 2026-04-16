import prisma from '../../utils/prisma.js';

// Create review (public - no auth required)
export const createReview = async (req, res) => {
    try {
        const { name, email, company, rating, title, content } = req.body;

        if (!name || !email || !rating || !content) {
            return res.status(400).json({
                success: false,
                error: 'Name, email, rating and content are required'
            });
        }

        if (rating < 1 || rating > 5) {
            return res.status(400).json({
                success: false,
                error: 'Rating must be between 1 and 5'
            });
        }

        const review = await prisma.review.create({
            data: {
                name,
                email,
                company: company || null,
                rating: parseInt(rating),
                title: title || null,
                content,
                isApproved: false,
                isPublished: false
            }
        });

        res.status(201).json({
            success: true,
            message: 'Thank you for your review! It will be visible after approval.',
            data: review
        });
    } catch (error) {
        console.error('Error creating review:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to submit review'
        });
    }
};

// Get public reviews (approved and published only)
export const getPublicReviews = async (req, res) => {
    try {
        const { limit = 10 } = req.query;

        const reviews = await prisma.review.findMany({
            where: {
                isApproved: true,
                isPublished: true
            },
            select: {
                id: true,
                name: true,
                company: true,
                rating: true,
                title: true,
                content: true,
                createdAt: true
            },
            orderBy: { createdAt: 'desc' },
            take: parseInt(limit)
        });

        res.json({
            success: true,
            data: reviews
        });
    } catch (error) {
        console.error('Error fetching public reviews:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch reviews'
        });
    }
};

// Get all reviews (admin only)
export const getAllReviews = async (req, res) => {
    try {
        const { isApproved, isPublished, page = 1, limit = 20 } = req.query;
        const skip = (parseInt(page) - 1) * parseInt(limit);

        const where = {};
        if (isApproved !== undefined) {
            where.isApproved = isApproved === 'true';
        }
        if (isPublished !== undefined) {
            where.isPublished = isPublished === 'true';
        }

        const [reviews, total] = await Promise.all([
            prisma.review.findMany({
                where,
                orderBy: { createdAt: 'desc' },
                skip,
                take: parseInt(limit)
            }),
            prisma.review.count({ where })
        ]);

        res.json({
            success: true,
            data: reviews,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit))
            }
        });
    } catch (error) {
        console.error('Error fetching reviews:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to fetch reviews'
        });
    }
};

// Update review (admin only - approve/publish)
export const updateReview = async (req, res) => {
    try {
        const { id } = req.params;
        const { isApproved, isPublished } = req.body;

        const updateData = {};
        if (isApproved !== undefined) updateData.isApproved = isApproved;
        if (isPublished !== undefined) updateData.isPublished = isPublished;

        const review = await prisma.review.update({
            where: { id },
            data: updateData
        });

        res.json({
            success: true,
            message: 'Review updated successfully',
            data: review
        });
    } catch (error) {
        console.error('Error updating review:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to update review'
        });
    }
};

// Delete review (admin only)
export const deleteReview = async (req, res) => {
    try {
        const { id } = req.params;

        await prisma.review.delete({
            where: { id }
        });

        res.json({
            success: true,
            message: 'Review deleted successfully'
        });
    } catch (error) {
        console.error('Error deleting review:', error);
        res.status(500).json({
            success: false,
            error: 'Failed to delete review'
        });
    }
};
