import express from 'express';
import {
    createJournalVoucher,
    getJournalVouchers,
    getJournalVoucherById,
    voidJournalVoucher
} from '../../controllers/accounting/journalController.js';
import { unifiedAuth } from '../../common/middleware/authMiddleware.js';

const router = express.Router();

// All routes require authentication
router.use(unifiedAuth);

// Journal Voucher CRUD
router.post('/', createJournalVoucher);
router.get('/', getJournalVouchers);
router.get('/:id', getJournalVoucherById);
router.delete('/:id', voidJournalVoucher);

export default router;
