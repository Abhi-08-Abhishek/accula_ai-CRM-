import attendanceService from '../../services/team/AttendanceService.js';

export const clockIn = async (req, res, next) => {
    try {
        const { companyId, employeeId } = req.context;
        const { location } = req.body;

        if (!employeeId) {
            return res.status(401).json({ success: false, message: 'Employee context required' });
        }

        const result = await attendanceService.markAttendance(companyId, employeeId, 'CLOCK_IN', location);

        if (result && result.success === false) {
            return res.status(400).json(result);
        }

        res.json({ success: true, data: result, message: 'Clocked in successfully' });
    } catch (error) {
        next(error);
    }
};

export const clockOut = async (req, res, next) => {
    try {
        const { companyId, employeeId } = req.context;

        if (!employeeId) {
            return res.status(401).json({ success: false, message: 'Employee context required' });
        }

        const result = await attendanceService.markAttendance(companyId, employeeId, 'CLOCK_OUT');

        if (result && result.success === false) {
            return res.status(400).json(result);
        }

        res.json({ success: true, data: result, message: 'Clocked out successfully' });
    } catch (error) {
        next(error);
    }
};

export const getAttendanceSummary = async (req, res, next) => {
    try {
        const { companyId, employeeId } = req.context;

        if (!employeeId) {
            return res.status(401).json({ success: false, message: 'Employee context required' });
        }

        const summary = await attendanceService.getSummary(companyId, employeeId);
        res.json({ success: true, data: { present: summary.presentDays, leaves: summary.approvedLeaves, pending: summary.pendingLeaves } });
    } catch (error) {
        next(error);
    }
};

export const applyLeave = async (req, res, next) => {
    try {
        const { companyId, employeeId } = req.context;
        const { startDate, endDate, type, reason } = req.body;

        if (!employeeId) {
            return res.status(401).json({ success: false, message: 'Employee context required' });
        }

        const leave = await attendanceService.applyLeave(companyId, employeeId, { startDate, endDate, leaveType: type, reason });
        res.json({ success: true, data: leave, message: 'Leave applied successfully' });
    } catch (error) {
        next(error);
    }
};
