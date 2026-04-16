import { whatsAppMultiDeviceService } from '../../services/whatsapp/WhatsAppMultiDeviceService.js';

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(message, err);
    return res.status(status).json({
        success: false,
        message,
        error: err?.message || err,
    });
};

/**
 * Initialize WhatsApp connection for the company
 */
export const initWhatsApp = async (req, res) => {
    try {
        const { companyId } = req.auth;
        await whatsAppMultiDeviceService.init(companyId);
        res.status(200).json({ success: true, message: "WhatsApp initialization started" });
    } catch (error) {
        handleError(res, error, "Failed to initialize WhatsApp");
    }
};

/**
 * Get the latest QR code for the company
 */
export const getWhatsAppQR = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const qr = whatsAppMultiDeviceService.getQR(companyId);

        if (!qr) {
            const status = await whatsAppMultiDeviceService.getStatus(companyId);
            return res.status(200).json({ success: true, qr: null, status });
        }

        res.status(200).json({ success: true, qr });
    } catch (error) {
        handleError(res, error, "Failed to get WhatsApp QR");
    }
};

/**
 * Get current connection status
 */
export const getWhatsAppStatus = async (req, res) => {
    try {
        const { companyId } = req.auth;
        const status = await whatsAppMultiDeviceService.getStatus(companyId);
        res.status(200).json({ success: true, status });
    } catch (error) {
        handleError(res, error, "Failed to get WhatsApp status");
    }
};

/**
 * Logout and remove session
 */
export const logoutWhatsApp = async (req, res) => {
    try {
        const { companyId } = req.auth;
        await whatsAppMultiDeviceService.logout(companyId);
        res.status(200).json({ success: true, message: "Logged out from WhatsApp" });
    } catch (error) {
        handleError(res, error, "Failed to logout from WhatsApp");
    }
};
