import express from 'express';
import { initWhatsApp, getWhatsAppQR, getWhatsAppStatus, logoutWhatsApp } from '../../controllers/whatsapp/WhatsAppLinkedDeviceController.js';
import { unifiedAuth } from '../../common/middleware/authMiddleware.js';

const router = express.Router();

/**
 * Management Routes (Private)
 * For linking your "Own Number" via Multi-Device
 */
router.post('/init', unifiedAuth, initWhatsApp);
router.get('/qr', unifiedAuth, getWhatsAppQR);
router.get('/status', unifiedAuth, getWhatsAppStatus);
router.post('/logout', unifiedAuth, logoutWhatsApp);

export default router;
