import express from 'express';
import { getAccounts, getAccountById } from '../../controllers/accounting/accountController.js';
import { unifiedAuth } from '../../common/middleware/authMiddleware.js';

const router = express.Router();

// All routes require authentication
router.use(unifiedAuth);

router.get('/', getAccounts);
router.get('/:id', getAccountById);

export default router;
