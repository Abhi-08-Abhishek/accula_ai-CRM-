// src/cron/budget/budgetAlertCron.js
// Cron job to send daily budget alert emails
import cron from "node-cron";
import budgetAlertService from "../../services/budget/budgetAlertService.js";

/**
 * Budget Alert Cron Job
 * Runs daily at 8:00 AM IST to check budgets and send alert emails
 */

// Schedule: Every day at 8:00 AM IST
const CRON_SCHEDULE = "0 8 * * *";

const job = cron.schedule(CRON_SCHEDULE, async () => {
    // console.log('📊 [Budget Alert Cron] Starting daily budget alert processing...');

    try {
        const results = await budgetAlertService.processAllCompanyAlerts();

        const successful = results.filter(r => r.success).length;
        const failed = results.filter(r => !r.success).length;
        const totalAlerts = results.reduce((sum, r) => sum + (r.alertCount || 0), 0);

        // console.log(`✅ [Budget Alert Cron] Processed ${results.length} companies:`);
        // console.log(`   - ${successful} companies checked successfully`);
        // console.log(`   - ${totalAlerts} alert emails sent`);
        // console.log(`   - ${failed} companies failed`);

        if (failed > 0) {
            console.warn('⚠️ [Budget Alert Cron] Failed companies:', results.filter(r => !r.success));
        }
    } catch (error) {
        console.error('❌ [Budget Alert Cron] Error processing budget alerts:', error);
    }
}, {
    scheduled: true,
    timezone: "Asia/Kolkata"
});

// console.log('📊 [Budget Alert Cron] Scheduled to run daily at 8:00 AM IST');

export default job;
