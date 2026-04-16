import express from 'express';
import brokerController from '../../controllers/broker/brokerController.js';
import { unifiedAuth } from '../../common/middleware/authMiddleware.js';

const router = express.Router();

router.post('/', unifiedAuth, brokerController.createBroker);
router.get('/', unifiedAuth, brokerController.getAllBrokers);
router.get('/reports', unifiedAuth, brokerController.getBrokerReports);
router.get('/:id', unifiedAuth, brokerController.getBrokerById);

export default router;
