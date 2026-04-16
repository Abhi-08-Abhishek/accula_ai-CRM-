// src/routes/gst-ai/dailyDigestRoutes.js
import express from "express";
import prisma from "../../utils/prisma.js";
import { digestLimiter } from "../../middleware/gst-ai/rateLimiter.js";
import { DailyDigestService } from "../../services/gst-ai/DailyDigestService.js";
import { requirePermission } from "../../middleware/gst-ai/permissionMiddleware.js";
import { runDailyDigestJob } from "../../cron/gst-ai/dailyDigestSender.js";

const router = express.Router();
const service = new DailyDigestService();

// Apply auth context to all routes

// Generate digest
router.post("/generate", digestLimiter, requirePermission('digest', 'create'), async (req, res) => {
    const { companyId, userId, employeeId } = req.body;

    if (!companyId)
        return res.status(400).json({ success: false, message: "companyId required" });

    try {
        let result;
        if (userId) result = await service.generateUserDigest(companyId, userId);
        else if (employeeId) result = await service.generateEmployeeDigest(companyId, employeeId);
        else result = await service.generateCompanyDigest(companyId);

        res.json({ success: true, data: result });
    } catch (error) {
        console.error("Generate digest error:", error);
        res.status(500).json({ success: false, message: "Failed to generate digest", error: error.message });
    }
});

// Get today digest
router.get("/today", requirePermission('digest', 'view'), async (req, res) => {
    const { companyId, userId, employeeId } = req.query;

    try {
        const digest = await service.getTodayDigest(companyId, userId, employeeId);
        res.json({ success: true, data: digest });
    } catch (error) {
        console.error("Get digest error:", error);
        res.status(500).json({ success: false, message: "Failed to fetch digest", error: error.message });
    }
});

// Get digest history
router.get("/history", requirePermission('digest', 'view'), async (req, res) => {
    try {
        const { companyId, userId, employeeId, days = 7 } = req.query;

        if (!companyId) {
            return res.status(400).json({ success: false, message: "companyId required" });
        }

        const startDate = new Date();
        startDate.setDate(startDate.getDate() - parseInt(days));
        startDate.setHours(0, 0, 0, 0);

        const where = {
            companyId,
            date: { gte: startDate }
        };

        if (userId) where.userId = userId;
        if (employeeId) where.employeeId = employeeId;

        const digests = await prisma.dailyWorkDigest.findMany({
            where,
            orderBy: { date: 'desc' },
            include: {
                workItems: true
            }
        });

        res.json({
            success: true,
            data: digests
        });
    } catch (error) {
        console.error("Get history error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to fetch history",
            error: error.message
        });
    }
});

// Mark digest as viewed
router.patch("/:digestId/view", requirePermission('digest', 'edit'), async (req, res) => {
    try {
        const { digestId } = req.params;

        const digest = await prisma.dailyWorkDigest.update({
            where: { id: digestId },
            data: {
                viewed: true,
                viewedAt: new Date()
            }
        });

        res.json({
            success: true,
            data: digest
        });
    } catch (error) {
        console.error("Mark viewed error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to mark as viewed",
            error: error.message
        });
    }
});

// Send digest email
router.post("/send-email", requirePermission('digest', 'create'), async (req, res) => {
    try {
        const { companyId, userId, employeeId, recipientEmail, recipientName } = req.body;

        if (!companyId) {
            return res.status(400).json({
                success: false,
                message: "companyId required"
            });
        }

        if (!recipientEmail) {
            return res.status(400).json({
                success: false,
                message: "recipientEmail required"
            });
        }

        let result;
        if (userId) {
            result = await service.sendUserDigestEmail(
                companyId,
                userId,
                recipientEmail,
                recipientName || "there"
            );
        } else if (employeeId) {
            result = await service.sendEmployeeDigestEmail(
                companyId,
                employeeId,
                recipientEmail,
                recipientName || "there"
            );
        } else {
            return res.status(400).json({
                success: false,
                message: "Either userId or employeeId must be provided"
            });
        }

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        console.error("Send email error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to send digest email",
            error: error.message
        });
    }
});

// Send digest email by digest ID
router.post("/:digestId/send-email", requirePermission('digest', 'create'), async (req, res) => {
    try {
        const { digestId } = req.params;
        const { recipientEmail, recipientName } = req.body;

        if (!recipientEmail) {
            return res.status(400).json({
                success: false,
                message: "recipientEmail required"
            });
        }

        const result = await service.sendDigestEmail(
            digestId,
            recipientEmail,
            recipientName || "there"
        );

        res.json({
            success: true,
            data: result
        });
    } catch (error) {
        console.error("Send email error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to send digest email",
            error: error.message
        });
    }
});

// ============================================
// TEST ENDPOINT - Trigger daily digest job for all companies
// ============================================
router.post("/trigger-all", requirePermission('digest', 'create'), async (req, res) => {
    try {
        // console.log("🧪 Manually triggering daily digest job...");

        // Run the daily digest job
        await runDailyDigestJob();

        res.json({
            success: true,
            message: "Daily digest job triggered successfully. Check server logs for details.",
        });
    } catch (error) {
        console.error("Trigger digest job error:", error);
        res.status(500).json({
            success: false,
            message: "Failed to trigger daily digest job",
            error: error.message
        });
    }
});

export default router;
