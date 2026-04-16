import express from 'express';
import { adminServiceAuth } from '../../middleware/admin/adminAuth.js';
import { unifiedAuth } from '../../common/middleware/authMiddleware.js';
import {
    createEnquiry,
    getAllEnquiries,
    updateEnquiryStatus,
    deleteEnquiry
} from '../../controllers/admin/enquiryController.js';

const router = express.Router();

// Public route - no auth required
router.post('/', createEnquiry);

// Admin routes - require authentication (unifiedAuth must be called first)
router.get('/', unifiedAuth, adminServiceAuth, getAllEnquiries);
router.patch('/:id', unifiedAuth, adminServiceAuth, updateEnquiryStatus);
router.delete('/:id', unifiedAuth, adminServiceAuth, deleteEnquiry);

export default router;
