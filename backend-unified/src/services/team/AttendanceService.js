import prisma from '../../utils/prisma.js';
import { createLogger } from '../../common/middleware/logger.js';
import { aiInsightsService } from '../gst-ai/aiInsightsService.js';

const logger = createLogger('attendance-service');

export class AttendanceService {
    /**
     * Mark Attendance (Clock In/Out)
     */
    async markAttendance(companyId, employeeId, type, location = null) {
        const today = new Date();
        const startOfDay = new Date(today.getFullYear(), today.getMonth(), today.getDate());

        // Find existing attendance for today
        const existing = await prisma.attendance.findFirst({
            where: {
                employeeId,
                companyId,
                date: { gte: startOfDay }
            }
        });

        if (type === 'CLOCK_IN') {
            if (existing && existing.checkIn) {
                let aiMsg = "You have already clocked in for today.";
                if (aiInsightsService.enabled) {
                    const narration = await aiInsightsService.narrateEvent(
                        companyId,
                        'ATTENDANCE_ALREADY_IN',
                        {},
                        "You are a helpful office assistant. Be polite."
                    );
                    aiMsg = narration.message;
                }
                return { success: false, message: aiMsg };
            }

            return await prisma.attendance.upsert({
                where: { id: existing?.id || 'new-id' },
                update: { checkIn: today, location },
                create: {
                    employeeId,
                    companyId,
                    date: startOfDay, // Normalized to midnight for unique constraint
                    checkIn: today,
                    location,
                    status: 'Present'
                }
            });
        } else if (type === 'CLOCK_OUT') {
            if (!existing || !existing.checkIn) {
                let aiMsg = "You must clock in before you can clock out.";
                if (aiInsightsService.enabled) {
                    const narration = await aiInsightsService.narrateEvent(
                        companyId,
                        'ATTENDANCE_NEED_IN',
                        {},
                        "You are a helpful office assistant. Be directive but polite."
                    );
                    aiMsg = narration.message;
                }
                return { success: false, message: aiMsg };
            }
            if (existing.checkOut) {
                let aiMsg = "You have already clocked out for today.";
                if (aiInsightsService.enabled) {
                    const narration = await aiInsightsService.narrateEvent(
                        companyId,
                        'ATTENDANCE_ALREADY_OUT',
                        {},
                        "You are a helpful office assistant. Be polite."
                    );
                    aiMsg = narration.message;
                }
                return { success: false, message: aiMsg };
            }

            return await prisma.attendance.update({
                where: { id: existing.id },
                data: { checkOut: today }
            });
        }
    }

    /**
     * Submit Leave Request
     */
    async applyLeave(companyId, employeeId, args) {
        return await prisma.leaveRequest.create({
            data: {
                employeeId,
                companyId,
                startDate: new Date(args.startDate),
                endDate: new Date(args.endDate),
                type: args.leaveType || 'Casual',
                reason: args.reason,
                status: 'Pending'
            }
        });
    }

    /**
     * Get Attendance Summary
     */
    async getSummary(companyId, employeeId) {
        const now = new Date();
        const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

        const attendances = await prisma.attendance.findMany({
            where: {
                employeeId,
                companyId,
                date: { gte: startOfMonth }
            }
        });

        const leaveRequests = await prisma.leaveRequest.findMany({
            where: {
                employeeId,
                companyId,
                startDate: { gte: startOfMonth }
            }
        });

        return {
            presentDays: attendances.length,
            pendingLeaves: leaveRequests.filter(l => l.status === 'Pending').length,
            approvedLeaves: leaveRequests.filter(l => l.status === 'Approved').length
        };
    }
}

export const attendanceService = new AttendanceService();
export default attendanceService;
