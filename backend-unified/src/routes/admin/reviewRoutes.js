import express from 'express';
import { adminServiceAuth } from '../../middleware/admin/adminAuth.js';
import { unifiedAuth } from '../../common/middleware/authMiddleware.js';
import {
    createReview,
    getPublicReviews,
    getAllReviews,
    updateReview,
    deleteReview
} from '../../controllers/admin/reviewController.js';

const router = express.Router();

// Public routes - no auth required
router.post('/', createReview);
router.get('/public', getPublicReviews);

// Admin routes - require authentication (unifiedAuth must be called first)
router.get('/', unifiedAuth, adminServiceAuth, getAllReviews);
router.patch('/:id', unifiedAuth, adminServiceAuth, updateReview);
router.delete('/:id', unifiedAuth, adminServiceAuth, deleteReview);

export default router;
