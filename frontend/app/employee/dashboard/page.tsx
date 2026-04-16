'use client';

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { FileText, Users, Shield, Calendar, CheckSquare, ChevronRight, User } from 'lucide-react';
import { TaskCard } from '@/components/task-card';
import { getTaskList } from '@/lib/permissions';
import { motion } from 'framer-motion';
import { AttendanceService } from '@/lib/services/attendance';
import { toast } from 'sonner';

export default function EmployeeDashboard() {
  const { employee, employeePermissions, loading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();

  // HR Extension States
  const [attendanceLoading, setAttendanceLoading] = useState(false);
  const [attendanceSummary, setAttendanceSummary] = useState<{ present: number; leaves: number; pending: number } | null>(null);

  const fetchAttendanceSummary = useCallback(async () => {
    try {
      const res = await AttendanceService.getSummary();
      setAttendanceSummary(res.data);
    } catch (err) {
      console.error("Failed to load attendance", err);
    }
  }, []);

  useEffect(() => { if (!loading && !employee) router.push('/employee/login'); }, [loading, employee, router]);

  useEffect(() => {
    if (employee) fetchAttendanceSummary();
  }, [employee, fetchAttendanceSummary, loading]);

  const handleClockIn = async () => {
    setAttendanceLoading(true);
    try {
      await AttendanceService.clockIn("Dashboard Web");
      toast.success("Checked in successfully!");
      fetchAttendanceSummary();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to clock in");
    } finally {
      setAttendanceLoading(false);
    }
  };

  const handleClockOut = async () => {
    setAttendanceLoading(true);
    try {
      await AttendanceService.clockOut();
      toast.success("Checked out successfully!");
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to clock out");
    } finally {
      setAttendanceLoading(false);
    }
  };

  const LeaveModal = () => {
    const [open, setOpen] = useState(false);
    const [formData, setFormData] = useState({ startDate: '', endDate: '', type: 'Casual', reason: '' });

    const submitLeave = async () => {
      try {
        await AttendanceService.applyLeave(formData);
        toast.success("Leave request submitted!");
        setOpen(false);
        fetchAttendanceSummary();
      } catch (err: any) {
        toast.error(err.response?.data?.message || "Failed to apply leave");
      }
    };

    return (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant="outline" className="w-full justify-start"><Calendar className="mr-2 h-4 w-4" /> Apply Leave</Button>
        </DialogTrigger>
        <DialogContent>
          <DialogHeader><DialogTitle>Apply for Leave</DialogTitle></DialogHeader>
          <div className="space-y-4 py-4">
            <div className="grid grid-cols-2 gap-4">
              <div><Label>Start Date</Label><Input type="date" value={formData.startDate} onChange={e => setFormData({ ...formData, startDate: e.target.value })} /></div>
              <div><Label>End Date</Label><Input type="date" value={formData.endDate} onChange={e => setFormData({ ...formData, endDate: e.target.value })} /></div>
            </div>
            <div>
              <Label>Type</Label>
              <Select value={formData.type} onValueChange={v => setFormData({ ...formData, type: v })}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent><SelectItem value="Casual">Casual</SelectItem><SelectItem value="Sick">Sick</SelectItem><SelectItem value="Annual">Annual</SelectItem></SelectContent>
              </Select>
            </div>
            <div><Label>Reason</Label><Textarea value={formData.reason} onChange={e => setFormData({ ...formData, reason: e.target.value })} /></div>
            <Button onClick={submitLeave} className="w-full">Submit Request</Button>
          </div>
        </DialogContent>
      </Dialog>
    );
  }

  if (loading) {
    return (
      <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
        <div className="text-center"><div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div><p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading dashboard...</p></div>
      </div>
    );
  }
  if (!employee) return null;

  const taskGroups = getTaskList(employeePermissions || {});
  const flattenedPermissions = Object.entries(employeePermissions || {}).flatMap(([resource, actions]) => actions.map(action => ({ resource, action })));
  const teamMembers = (employee as any).teamMembers || [];

  return (
    <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center gap-4">
            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Employee Dashboard</h1>
            <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{employee.employeeId}</Badge>
          </div>
          <div className="flex items-center gap-3"><ThemeToggle /></div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          <div className="space-y-6 max-w-6xl mx-auto">
            {/* Welcome Card */}
            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
              <div className={`p-6 rounded-xl border ${isDark ? 'bg-gradient-to-r from-blue-900/40 to-violet-900/40 border-[#2d3136]' : 'bg-gradient-to-r from-blue-50 to-violet-50 border-gray-200'}`}>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-4">
                    <div className={`w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold ${isDark ? 'bg-blue-500/30 text-blue-400' : 'bg-blue-100 text-blue-600'}`}>{employee.name?.charAt(0).toUpperCase()}</div>
                    <div>
                      <h2 className={`text-xl font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Welcome back, {employee.name}</h2>
                      <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{employee.email} • {(employee as any).role}</p>
                    </div>
                  </div>
                  {/* HR Quick Actions */}
                  <div className="flex gap-2">
                    <Button onClick={handleClockIn} disabled={attendanceLoading} className="bg-emerald-600 hover:bg-emerald-700 text-white">Clock In</Button>
                    <Button onClick={handleClockOut} disabled={attendanceLoading} variant="outline" className="border-red-200 text-red-600 hover:bg-red-50 hover:text-red-700">Clock Out</Button>
                  </div>
                </div>

                {attendanceSummary && (
                  <div className="mt-6 pt-4 border-t border-gray-200/20 grid grid-cols-4 gap-4 text-center">
                    <div><div className="text-2xl font-bold">{attendanceSummary.present || 0}</div><div className="text-xs opacity-70">Days Present</div></div>
                    <div><div className="text-2xl font-bold">{attendanceSummary.leaves || 0}</div><div className="text-xs opacity-70">Leaves Taken</div></div>
                    <div><div className="text-2xl font-bold">{attendanceSummary.pending || 0}</div><div className="text-xs opacity-70">Pending Requests</div></div>
                    <div className="flex items-center justify-center"><LeaveModal /></div>
                  </div>
                )}
              </div>
            </motion.div>

            {/* Stats Grid */}
            <div className="grid grid-cols-3 gap-4">
              {[
                { label: 'Resources', value: taskGroups.length, icon: CheckSquare, color: 'blue' },
                { label: 'Permissions', value: flattenedPermissions.length, icon: Shield, color: 'emerald' },
                { label: 'Teams', value: teamMembers.length, icon: Users, color: 'violet' },
              ].map((stat, i) => (
                <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                  <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center justify-between mb-3">
                      <span className={`text-xs font-medium uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stat.label}</span>
                      <div className={`p-1.5 rounded-lg ${stat.color === 'blue' ? 'bg-blue-500/20' : stat.color === 'emerald' ? 'bg-emerald-500/20' : 'bg-violet-500/20'}`}>
                        <stat.icon className={`w-4 h-4 ${stat.color === 'blue' ? 'text-blue-500' : stat.color === 'emerald' ? 'text-emerald-500' : 'text-violet-500'}`} />
                      </div>
                    </div>
                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                  </div>
                </motion.div>
              ))}
            </div>

            {/* Tasks Section */}
            <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
              <div className={`px-5 py-4 border-b flex items-center justify-between ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                <div><h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>My Tasks</h3><p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Based on your permissions</p></div>
              </div>
              <div className="p-5">
                {taskGroups.length > 0 ? (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    {taskGroups.map((taskGroup) => (<TaskCard key={taskGroup.resource} taskGroup={taskGroup} />))}
                  </div>
                ) : (
                  <div className="text-center py-8"><CheckSquare className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /><p className={isDark ? 'text-gray-400' : 'text-gray-500'}>No tasks available</p></div>
                )}
              </div>
            </div>

            {/* Teams Section */}
            {teamMembers.length > 0 && (
              <div className={`rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <div className={`px-5 py-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}><h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>My Teams</h3></div>
                <div className="p-5 grid grid-cols-1 md:grid-cols-3 gap-4">
                  {teamMembers.map((member: any) => (
                    <div key={member.id || member.teamId} className={`p-4 rounded-lg border ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : 'bg-gray-50 border-gray-200'}`}>
                      <div className="flex items-center gap-3"><Shield className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} /><span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{member.team?.name || 'Team'}</span></div>
                      <Badge variant="outline" className={`mt-2 ${isDark ? 'border-[#3d4148]' : ''}`}>{member.role}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Permissions Table */}
            {flattenedPermissions.length > 0 && (
              <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <div className={`px-5 py-4 border-b ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}><h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>My Permissions</h3></div>
                <Table>
                  <TableHeader><TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}><TableHead className={isDark ? 'text-gray-400' : ''}>Resource</TableHead><TableHead className={isDark ? 'text-gray-400' : ''}>Action</TableHead></TableRow></TableHeader>
                  <TableBody>
                    {flattenedPermissions.map((perm, i) => (
                      <TableRow key={i} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                        <TableCell className={`font-medium capitalize ${isDark ? 'text-white' : ''}`}>{perm.resource}</TableCell>
                        <TableCell><Badge variant="outline" className={`capitalize ${isDark ? 'border-[#3d4148]' : ''}`}>{perm.action}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </div>
        </main>
      </div>
      <ChatWidget />
    </div>
  );
}
