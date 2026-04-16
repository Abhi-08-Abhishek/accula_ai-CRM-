import prisma from '../../utils/prisma.js';
import { ReportingEngine } from '../../services/reporting/ReportingEngine.js';

/**
 * Customer Balance Summary Report
 * Shows outstanding balance, overdue amount for each customer
 */
export const getCustomerBalanceSummary = async (req, res) => {
    try {
        const { companyId } = req.context || req.auth;
        if (!companyId) return res.status(401).json({ success: false, message: 'Unauthorized' });

        const report = await ReportingEngine.getCustomerBalanceSummary(companyId);

        res.json({
            success: true,
            data: report
        });

    } catch (error) {
        console.error('Error generating customer balance summary:', error);
        res.status(500).json({
            success: false,
            message: 'Failed to generate customer balance summary',
            error: error.message
        });
    }
};
