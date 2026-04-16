import prisma from "../../utils/prisma.js";

// --------------------------------------
// Utility Functions
// --------------------------------------

const handleError = (res, err, message = "Server error", status = 500) => {
    console.error(`[TimeTracking Error] ${message}:`, err);
    res.status(status).json({
        success: false,
        message,
        error: err?.message || err
    });
};

// Calculate duration in minutes between two times
const calculateDuration = (startTime, endTime) => {
    if (!startTime || !endTime) return 0;
    const start = new Date(startTime);
    const end = new Date(endTime);
    return Math.round((end - start) / (1000 * 60)); // Duration in minutes
};

// --------------------------------------
// Time Entry Operations
// --------------------------------------

/**
 * Create a new time entry
 */
export const createTimeEntry = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const employeeId = req.auth?.employeeId;
        const userId = req.auth?.userId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const {
            projectId,
            customerId,
            taskName,
            description,
            date,
            startTime,
            endTime,
            duration,
            isBillable,
            hourlyRate,
        } = req.body;

        if (!date) {
            return res.status(400).json({
                success: false,
                message: "Date is required",
            });
        }

        // Calculate duration if times provided, otherwise use provided duration
        let entryDuration = duration || 0;
        if (startTime && endTime) {
            entryDuration = calculateDuration(startTime, endTime);
        }

        const billableAmount = isBillable && hourlyRate
            ? (entryDuration / 60) * hourlyRate
            : 0;

        const timeEntry = await prisma.timeEntry.create({
            data: {
                companyId,
                employeeId,
                userId,
                projectId,
                customerId,
                taskName,
                description,
                date: new Date(date),
                startTime: startTime ? new Date(startTime) : null,
                endTime: endTime ? new Date(endTime) : null,
                duration: entryDuration,
                isBillable: isBillable ?? true,
                hourlyRate,
                billableAmount,
            },
            include: {
                project: true,
                customer: true,
            },
        });

        res.status(201).json({
            success: true,
            message: "Time entry created successfully",
            data: timeEntry,
        });
    } catch (err) {
        handleError(res, err, "Failed to create time entry");
    }
};

/**
 * Get all time entries for company
 */
export const getAllTimeEntries = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const {
            projectId,
            customerId,
            employeeId,
            status,
            startDate,
            endDate,
            page = 1,
            limit = 50
        } = req.query;

        const where = { companyId };
        if (projectId) where.projectId = projectId;
        if (customerId) where.customerId = customerId;
        if (employeeId) where.employeeId = employeeId;
        if (status) where.status = status;
        if (startDate || endDate) {
            where.date = {};
            if (startDate) where.date.gte = new Date(startDate);
            if (endDate) where.date.lte = new Date(endDate);
        }

        const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);

        const [entries, total] = await Promise.all([
            prisma.timeEntry.findMany({
                where,
                include: {
                    project: { select: { id: true, name: true } },
                    customer: { select: { id: true, name: true } },
                },
                orderBy: [{ date: "desc" }, { startTime: "desc" }],
                skip,
                take: parseInt(limit, 10),
            }),
            prisma.timeEntry.count({ where }),
        ]);

        // Calculate totals
        const totals = await prisma.timeEntry.aggregate({
            where,
            _sum: { duration: true, billableAmount: true },
        });

        res.json({
            success: true,
            data: entries,
            totals: {
                totalMinutes: totals._sum.duration || 0,
                totalHours: Math.round((totals._sum.duration || 0) / 60 * 100) / 100,
                totalBillable: totals._sum.billableAmount || 0,
            },
            pagination: {
                total,
                page: parseInt(page, 10),
                limit: parseInt(limit, 10),
                totalPages: Math.ceil(total / parseInt(limit, 10)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch time entries");
    }
};

/**
 * Get single time entry by ID
 */
export const getTimeEntryById = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const entry = await prisma.timeEntry.findFirst({
            where: { id, companyId },
            include: {
                project: true,
                customer: true,
            },
        });

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Time entry not found",
            });
        }

        res.json({ success: true, data: entry });
    } catch (err) {
        handleError(res, err, "Failed to fetch time entry");
    }
};

/**
 * Update time entry
 */
export const updateTimeEntry = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const existing = await prisma.timeEntry.findFirst({
            where: { id, companyId },
        });

        if (!existing) {
            return res.status(404).json({
                success: false,
                message: "Time entry not found",
            });
        }

        if (existing.status === "Invoiced") {
            return res.status(400).json({
                success: false,
                message: "Cannot update invoiced time entries",
            });
        }

        const {
            projectId,
            customerId,
            taskName,
            description,
            date,
            startTime,
            endTime,
            duration,
            isBillable,
            hourlyRate,
        } = req.body;

        let entryDuration = duration ?? existing.duration;
        if (startTime && endTime) {
            entryDuration = calculateDuration(startTime, endTime);
        }

        const rate = hourlyRate ?? existing.hourlyRate;
        const billable = isBillable ?? existing.isBillable;
        const billableAmount = billable && rate
            ? (entryDuration / 60) * rate
            : 0;

        const updated = await prisma.timeEntry.update({
            where: { id },
            data: {
                projectId: projectId ?? existing.projectId,
                customerId: customerId ?? existing.customerId,
                taskName: taskName ?? existing.taskName,
                description: description ?? existing.description,
                date: date ? new Date(date) : existing.date,
                startTime: startTime ? new Date(startTime) : existing.startTime,
                endTime: endTime ? new Date(endTime) : existing.endTime,
                duration: entryDuration,
                isBillable: billable,
                hourlyRate: rate,
                billableAmount,
            },
            include: {
                project: true,
                customer: true,
            },
        });

        res.json({
            success: true,
            message: "Time entry updated successfully",
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to update time entry");
    }
};

/**
 * Delete time entry
 */
export const deleteTimeEntry = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const entry = await prisma.timeEntry.findFirst({
            where: { id, companyId },
        });

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Time entry not found",
            });
        }

        if (entry.status === "Invoiced") {
            return res.status(400).json({
                success: false,
                message: "Cannot delete invoiced time entries",
            });
        }

        await prisma.timeEntry.delete({ where: { id } });

        res.json({
            success: true,
            message: "Time entry deleted successfully",
        });
    } catch (err) {
        handleError(res, err, "Failed to delete time entry");
    }
};

// --------------------------------------
// Timer Operations
// --------------------------------------

/**
 * Start timer for a new entry
 */
export const startTimer = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const employeeId = req.auth?.employeeId;
        const userId = req.auth?.userId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        // Check if there's already a running timer
        const runningTimer = await prisma.timeEntry.findFirst({
            where: {
                companyId,
                isRunning: true,
                OR: [
                    { employeeId: employeeId || undefined },
                    { userId: userId || undefined },
                ],
            },
        });

        if (runningTimer) {
            return res.status(400).json({
                success: false,
                message: "You already have a timer running. Please stop it first.",
                data: runningTimer,
            });
        }

        const { projectId, customerId, taskName, description } = req.body;
        const now = new Date();

        const entry = await prisma.timeEntry.create({
            data: {
                companyId,
                employeeId,
                userId,
                projectId,
                customerId,
                taskName,
                description,
                date: now,
                startTime: now,
                duration: 0,
                isRunning: true,
                timerStarted: now,
            },
            include: {
                project: true,
                customer: true,
            },
        });

        res.status(201).json({
            success: true,
            message: "Timer started",
            data: entry,
        });
    } catch (err) {
        handleError(res, err, "Failed to start timer");
    }
};

/**
 * Stop running timer
 */
export const stopTimer = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const entry = await prisma.timeEntry.findFirst({
            where: { id, companyId, isRunning: true },
        });

        if (!entry) {
            return res.status(404).json({
                success: false,
                message: "Running timer not found",
            });
        }

        const now = new Date();
        const duration = calculateDuration(entry.timerStarted, now);
        const billableAmount = entry.isBillable && entry.hourlyRate
            ? (duration / 60) * entry.hourlyRate
            : 0;

        const updated = await prisma.timeEntry.update({
            where: { id },
            data: {
                isRunning: false,
                endTime: now,
                duration,
                billableAmount,
            },
            include: {
                project: true,
                customer: true,
            },
        });

        res.json({
            success: true,
            message: "Timer stopped",
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to stop timer");
    }
};

/**
 * Get running timer for current user
 */
export const getRunningTimer = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const employeeId = req.auth?.employeeId;
        const userId = req.auth?.userId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const timer = await prisma.timeEntry.findFirst({
            where: {
                companyId,
                isRunning: true,
                OR: [
                    { employeeId: employeeId || undefined },
                    { userId: userId || undefined },
                ],
            },
            include: {
                project: true,
                customer: true,
            },
        });

        res.json({
            success: true,
            data: timer,
            hasRunningTimer: !!timer,
        });
    } catch (err) {
        handleError(res, err, "Failed to get running timer");
    }
};

// --------------------------------------
// Reports
// --------------------------------------

/**
 * Get time summary by project
 */
export const getTimeByProject = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { startDate, endDate } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const where = { companyId, projectId: { not: null } };
        if (startDate || endDate) {
            where.date = {};
            if (startDate) where.date.gte = new Date(startDate);
            if (endDate) where.date.lte = new Date(endDate);
        }

        const entries = await prisma.timeEntry.groupBy({
            by: ['projectId'],
            where,
            _sum: { duration: true, billableAmount: true },
            _count: true,
        });

        // Get project names
        const projectIds = entries.map(e => e.projectId).filter(Boolean);
        const projects = await prisma.project.findMany({
            where: { id: { in: projectIds } },
            select: { id: true, name: true },
        });

        const projectMap = Object.fromEntries(projects.map(p => [p.id, p.name]));

        const data = entries.map(e => ({
            projectId: e.projectId,
            projectName: projectMap[e.projectId] || 'Unknown',
            totalMinutes: e._sum.duration || 0,
            totalHours: Math.round((e._sum.duration || 0) / 60 * 100) / 100,
            totalBillable: e._sum.billableAmount || 0,
            entryCount: e._count,
        }));

        res.json({
            success: true,
            data: data.sort((a, b) => b.totalMinutes - a.totalMinutes),
        });
    } catch (err) {
        handleError(res, err, "Failed to get time by project");
    }
};

// --------------------------------------
// Timesheet Management
// --------------------------------------

/**
 * Get timesheets with filtering
 */
export const getTimesheets = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { employeeId, status, startDate, endDate, page = 1, limit = 20 } = req.query;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const where = { companyId };
        if (employeeId) where.employeeId = employeeId;
        if (status) where.status = status;
        if (startDate) where.weekStarting = { gte: new Date(startDate) };
        if (endDate) where.weekEnding = { lte: new Date(endDate) };

        const skip = (parseInt(page) - 1) * parseInt(limit);

        const [timesheets, total] = await Promise.all([
            prisma.timesheet.findMany({
                where,
                orderBy: { weekStarting: 'desc' },
                skip,
                take: parseInt(limit),
            }),
            prisma.timesheet.count({ where }),
        ]);

        res.json({
            success: true,
            data: timesheets,
            pagination: {
                page: parseInt(page),
                limit: parseInt(limit),
                total,
                totalPages: Math.ceil(total / parseInt(limit)),
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to fetch timesheets");
    }
};

/**
 * Get or create current week timesheet for employee
 */
export const getCurrentTimesheet = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const employeeId = req.auth?.employeeId || req.query.employeeId;

        if (!companyId || !employeeId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        // Get current week boundaries (Monday to Sunday)
        const now = new Date();
        const dayOfWeek = now.getDay();
        const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        const weekStarting = new Date(now);
        weekStarting.setDate(now.getDate() + mondayOffset);
        weekStarting.setHours(0, 0, 0, 0);

        const weekEnding = new Date(weekStarting);
        weekEnding.setDate(weekStarting.getDate() + 6);
        weekEnding.setHours(23, 59, 59, 999);

        // Find or create timesheet
        let timesheet = await prisma.timesheet.findFirst({
            where: { companyId, employeeId, weekStarting },
        });

        if (!timesheet) {
            timesheet = await prisma.timesheet.create({
                data: {
                    companyId,
                    employeeId,
                    weekStarting,
                    weekEnding,
                },
            });
        }

        // Get time entries for this week
        const entries = await prisma.timeEntry.findMany({
            where: {
                companyId,
                employeeId,
                date: { gte: weekStarting, lte: weekEnding },
            },
            include: { project: { select: { id: true, name: true } } },
            orderBy: [{ date: 'asc' }, { startTime: 'asc' }],
        });

        // Calculate totals
        const totalMinutes = entries.reduce((sum, e) => sum + (e.duration || 0), 0);
        const billableMinutes = entries.filter(e => e.isBillable).reduce((sum, e) => sum + (e.duration || 0), 0);

        res.json({
            success: true,
            data: {
                timesheet,
                entries,
                summary: {
                    totalHours: Math.round(totalMinutes / 60 * 100) / 100,
                    billableHours: Math.round(billableMinutes / 60 * 100) / 100,
                    nonBillableHours: Math.round((totalMinutes - billableMinutes) / 60 * 100) / 100,
                    entryCount: entries.length,
                },
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get current timesheet");
    }
};

/**
 * Submit timesheet for approval
 */
export const submitTimesheet = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const timesheet = await prisma.timesheet.findFirst({
            where: { id, companyId },
        });

        if (!timesheet) {
            return res.status(404).json({ success: false, message: "Timesheet not found" });
        }

        if (timesheet.status !== 'Draft') {
            return res.status(400).json({
                success: false,
                message: `Cannot submit timesheet with status: ${timesheet.status}`,
            });
        }

        // Calculate totals from time entries
        const entries = await prisma.timeEntry.findMany({
            where: {
                companyId,
                employeeId: timesheet.employeeId,
                date: { gte: timesheet.weekStarting, lte: timesheet.weekEnding },
            },
        });

        const totalMinutes = entries.reduce((sum, e) => sum + (e.duration || 0), 0);
        const billableMinutes = entries.filter(e => e.isBillable).reduce((sum, e) => sum + (e.duration || 0), 0);

        // Update timesheet
        const updated = await prisma.timesheet.update({
            where: { id },
            data: {
                status: 'Submitted',
                submittedAt: new Date(),
                totalHours: Math.round(totalMinutes / 60 * 100) / 100,
                billableHours: Math.round(billableMinutes / 60 * 100) / 100,
            },
        });

        // Update time entries status
        await prisma.timeEntry.updateMany({
            where: {
                companyId,
                employeeId: timesheet.employeeId,
                date: { gte: timesheet.weekStarting, lte: timesheet.weekEnding },
                status: 'Draft',
            },
            data: { status: 'Submitted' },
        });

        res.json({
            success: true,
            message: "Timesheet submitted for approval",
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to submit timesheet");
    }
};

/**
 * Approve timesheet (manager action)
 */
export const approveTimesheet = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const approverId = req.auth?.userId || req.auth?.employeeId;
        const { id } = req.params;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const timesheet = await prisma.timesheet.findFirst({
            where: { id, companyId },
        });

        if (!timesheet) {
            return res.status(404).json({ success: false, message: "Timesheet not found" });
        }

        if (timesheet.status !== 'Submitted') {
            return res.status(400).json({
                success: false,
                message: `Cannot approve timesheet with status: ${timesheet.status}`,
            });
        }

        const updated = await prisma.timesheet.update({
            where: { id },
            data: {
                status: 'Approved',
                approvedBy: approverId,
                approvedAt: new Date(),
            },
        });

        // Update time entries status
        await prisma.timeEntry.updateMany({
            where: {
                companyId,
                employeeId: timesheet.employeeId,
                date: { gte: timesheet.weekStarting, lte: timesheet.weekEnding },
                status: 'Submitted',
            },
            data: { status: 'Approved' },
        });

        res.json({
            success: true,
            message: "Timesheet approved",
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to approve timesheet");
    }
};

/**
 * Reject timesheet (manager action)
 */
export const rejectTimesheet = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const { id } = req.params;
        const { reason } = req.body;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        const timesheet = await prisma.timesheet.findFirst({
            where: { id, companyId },
        });

        if (!timesheet) {
            return res.status(404).json({ success: false, message: "Timesheet not found" });
        }

        if (timesheet.status !== 'Submitted') {
            return res.status(400).json({
                success: false,
                message: `Cannot reject timesheet with status: ${timesheet.status}`,
            });
        }

        const updated = await prisma.timesheet.update({
            where: { id },
            data: {
                status: 'Rejected',
                rejectedReason: reason || 'No reason provided',
            },
        });

        // Revert time entries to draft so they can be edited
        await prisma.timeEntry.updateMany({
            where: {
                companyId,
                employeeId: timesheet.employeeId,
                date: { gte: timesheet.weekStarting, lte: timesheet.weekEnding },
                status: 'Submitted',
            },
            data: { status: 'Rejected' },
        });

        res.json({
            success: true,
            message: "Timesheet rejected",
            data: updated,
        });
    } catch (err) {
        handleError(res, err, "Failed to reject timesheet");
    }
};

/**
 * Get employee time tracking dashboard
 */
export const getTimeDashboard = async (req, res) => {
    try {
        const companyId = req.auth?.companyId || req.context?.companyId;
        const employeeId = req.auth?.employeeId || req.query.employeeId;

        if (!companyId) {
            return res.status(401).json({ success: false, message: "Unauthorized" });
        }

        // Get current week boundaries
        const now = new Date();
        const dayOfWeek = now.getDay();
        const mondayOffset = dayOfWeek === 0 ? -6 : 1 - dayOfWeek;
        const weekStart = new Date(now);
        weekStart.setDate(now.getDate() + mondayOffset);
        weekStart.setHours(0, 0, 0, 0);

        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        weekEnd.setHours(23, 59, 59, 999);

        // Get month boundaries
        const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
        const monthEnd = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);

        const baseWhere = { companyId };
        if (employeeId) baseWhere.employeeId = employeeId;

        // Parallel queries
        const [weekEntries, monthEntries, runningTimer, pendingTimesheets] = await Promise.all([
            prisma.timeEntry.aggregate({
                where: { ...baseWhere, date: { gte: weekStart, lte: weekEnd } },
                _sum: { duration: true, billableAmount: true },
                _count: true,
            }),
            prisma.timeEntry.aggregate({
                where: { ...baseWhere, date: { gte: monthStart, lte: monthEnd } },
                _sum: { duration: true, billableAmount: true },
            }),
            employeeId ? prisma.timeEntry.findFirst({
                where: { ...baseWhere, isRunning: true },
                include: { project: { select: { name: true } } },
            }) : null,
            employeeId ? prisma.timesheet.count({
                where: { ...baseWhere, status: 'Submitted' },
            }) : prisma.timesheet.count({
                where: { companyId, status: 'Submitted' },
            }),
        ]);

        res.json({
            success: true,
            data: {
                thisWeek: {
                    totalHours: Math.round((weekEntries._sum.duration || 0) / 60 * 100) / 100,
                    billableAmount: weekEntries._sum.billableAmount || 0,
                    entryCount: weekEntries._count,
                },
                thisMonth: {
                    totalHours: Math.round((monthEntries._sum.duration || 0) / 60 * 100) / 100,
                    billableAmount: monthEntries._sum.billableAmount || 0,
                },
                runningTimer: runningTimer ? {
                    id: runningTimer.id,
                    taskName: runningTimer.taskName,
                    projectName: runningTimer.project?.name,
                    startedAt: runningTimer.timerStarted,
                } : null,
                pendingApprovals: pendingTimesheets,
            },
        });
    } catch (err) {
        handleError(res, err, "Failed to get time dashboard");
    }
};

export default {
    createTimeEntry,
    getAllTimeEntries,
    getTimeEntryById,
    updateTimeEntry,
    deleteTimeEntry,
    startTimer,
    stopTimer,
    getRunningTimer,
    getTimeByProject,
    // Timesheet management
    getTimesheets,
    getCurrentTimesheet,
    submitTimesheet,
    approveTimesheet,
    rejectTimesheet,
    getTimeDashboard,
};
