import employeeApi from '@/lib/employee-api';

export interface AttendanceRecord {
    id: string;
    date: string;
    checkIn?: string;
    checkOut?: string;
    status: string;
}

export interface LeaveRequest {
    id: string;
    startDate: string;
    endDate: string;
    type: string;
    reason: string;
    status: 'Pending' | 'Approved' | 'Rejected';
}

export const AttendanceService = {
    async clockIn(location?: string) {
        const response = await employeeApi.post('/v1/attendance/clock-in', { location });
        return response.data;
    },

    async clockOut() {
        const response = await employeeApi.post('/v1/attendance/clock-out');
        return response.data;
    },

    async getSummary() {
        const response = await employeeApi.get('/v1/attendance/summary');
        return response.data;
    },

    async applyLeave(data: { startDate: string; endDate: string; type: string; reason: string }) {
        const response = await employeeApi.post('/v1/attendance/leave', data);
        return response.data;
    },

    async getAttendanceHistory() {
        const response = await employeeApi.get('/v1/attendance/history');
        return response.data;
    }
};
