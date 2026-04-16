import express from 'express';
import { clockIn, clockOut, getAttendanceSummary, applyLeave } from '../../controllers/team/attendanceController.js';
import { buildContext } from '../../middleware/team/permissionMiddleware.js';

const router = express.Router();

// Apply context builder (requires unifiedAuth to have run before this)
router.use(buildContext);

router.post('/clock-in', clockIn);
router.post('/clock-out', clockOut);
router.get('/summary', getAttendanceSummary);
router.post('/leave', applyLeave);

export default router;
