'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { ThemeToggle } from '@/components/theme-toggle';
import { useTheme } from '@/contexts/theme-context';
import { useAuth } from '@/contexts/auth-context';
import { usePermissions } from '@/hooks/usePermissions';
import CanDisable from '@/components/CanDisable';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchTeams, fetchEmployees, fetchTeamMembers, createTeam, updateTeam, deleteTeam, updateTeamPermissions, createEmployee, updateEmployee, deleteEmployee, addEmployeeToTeam, removeEmployeeFromTeam, setSelectedTeam, setSelectedEmployee, Team, Employee, TeamMember } from '@/store/slices/teamSlice';
import { Pencil, Trash2, Users, Shield, Plus, UserPlus, RefreshCw, ChevronRight, Building2 } from 'lucide-react';
import { motion } from 'framer-motion';
import { LimitWarning } from '@/components/LimitWarning';

// Local interface for UI checkboxes, not the API/Slice type which uses Record<string, string[]>
interface Permission { resource: string; action: string; description?: string; }

const AVAILABLE_PERMISSIONS = [
  { resource: 'invoice', actions: ['view', 'edit', 'send', 'download'], description: 'Manage invoices' },
  { resource: 'customer', actions: ['view', 'create', 'edit'], description: 'Manage customers' },
  { resource: 'product', actions: ['view', 'create', 'edit'], description: 'Manage products' },
  // { resource: 'transaction', actions: ['view', 'create'], description: 'Manage transactions' },
  { resource: 'report', actions: ['view', 'send', 'download'], description: 'Access reports' },
];



export default function TeamsPage() {
  const { toast } = useToast();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const router = useRouter();
  const { user, employee, activeCompany, loading: authLoading } = useAuth();
  const { can } = usePermissions();
  const dispatch = useAppDispatch();
  const { teams, employees, loading } = useAppSelector((state) => state.team);

  const [activeTab, setActiveTab] = useState<'teams' | 'employees'>('teams');

  // Permission check on mount
  useEffect(() => {
    if (!authLoading && !user && !employee) router.push('/login');
  }, [authLoading, user, employee]);

  useEffect(() => {
    if ((user || employee) && activeCompany) {
      // Check permission for employees
      if (employee && !can('team', 'view')) {
        toast({ title: 'Access Denied', description: 'You do not have permission to view teams.', variant: 'destructive' });
        router.push('/employee/dashboard');
        return;
      }
      fetchData();
    }
  }, [user, employee, activeCompany]);

  const [showCreateTeam, setShowCreateTeam] = useState(false);
  const [showCreateEmployee, setShowCreateEmployee] = useState(false);
  const [showEditEmployee, setShowEditEmployee] = useState(false);
  const [showEditTeam, setShowEditTeam] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showManageMembers, setShowManageMembers] = useState(false);
  const [showManagePermissions, setShowManagePermissions] = useState(false);

  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamDescription, setNewTeamDescription] = useState('');
  const [selectedMembers, setSelectedMembers] = useState<{ employeeId: string; role: string }[]>([]);
  const [selectedPermissions, setSelectedPermissions] = useState<Permission[]>([]);
  const [employeeForm, setEmployeeForm] = useState({ id: '', employeeId: '', name: '', email: '', password: '' });
  const [teamForm, setTeamForm] = useState({ id: '', name: '', description: '' });
  const [deleteTarget, setDeleteTarget] = useState<{ type: 'employee' | 'team'; id: string; name: string } | null>(null);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [memberToAdd, setMemberToAdd] = useState<{ id: string; role: string }>({ id: '', role: 'member' });

  const handleAddMember = async () => {
    if (!selectedTeam || !memberToAdd.id) return;
    try {
      await dispatch(addEmployeeToTeam({
        teamId: selectedTeam.id,
        employeeId: memberToAdd.id,
        role: memberToAdd.role
      })).unwrap();
      // Re-fetch team members to ensure UI is in sync
      await dispatch(fetchTeamMembers(selectedTeam.id));
      toast({ title: 'Success', description: 'Member added' });
      setMemberToAdd({ id: '', role: 'member' });
    } catch (err: any) {
      toast({ title: 'Error', description: err || 'Failed', variant: 'destructive' });
    }
  };

  const handleRemoveMember = async (employeeId: string) => {
    if (!selectedTeam) return;
    try {
      await dispatch(removeEmployeeFromTeam({
        teamId: selectedTeam.id,
        employeeId
      })).unwrap();
      // Re-fetch team members to ensure UI is in sync
      await dispatch(fetchTeamMembers(selectedTeam.id));
      toast({ title: 'Success', description: 'Member removed' });
    } catch (err: any) {
      toast({ title: 'Error', description: err || 'Failed', variant: 'destructive' });
    }
  };

  const availableEmployees = employees.filter(e => !selectedTeam?.members?.some(m => m.employeeId === e.id));

  useEffect(() => {
    fetchData();
  }, [dispatch]);

  const fetchData = async () => {
    await Promise.all([
      dispatch(fetchTeams({})),
      dispatch(fetchEmployees())
    ]);
  };

  const toggleMember = (employeeId: string, role: string = 'member') => { setSelectedMembers(prev => prev.some(m => m.employeeId === employeeId) ? prev.filter(m => m.employeeId !== employeeId) : [...prev, { employeeId, role }]); };
  const updateMemberRole = (employeeId: string, role: string) => { setSelectedMembers(prev => prev.map(m => (m.employeeId === employeeId ? { ...m, role } : m))); };
  const togglePermission = (resource: string, action: string) => { setSelectedPermissions(prev => prev.some(p => p.resource === resource && p.action === action) ? prev.filter(p => !(p.resource === resource && p.action === action)) : [...prev, { resource, action }]); };

  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTeamName.trim()) return toast({ title: 'Error', description: 'Team name required', variant: 'destructive' });

    try {
      await dispatch(createTeam({
        name: newTeamName,
        description: newTeamDescription,
        members: selectedMembers as any,
        permissions: selectedPermissions
      })).unwrap();
      // Re-fetch to ensure all team data is in sync
      await dispatch(fetchTeams({}));
      toast({ title: 'Success', description: 'Team created' });
      setShowCreateTeam(false);
      setNewTeamName('');
      setNewTeamDescription('');
      setSelectedMembers([]);
      setSelectedPermissions([]);
    } catch (err: any) {
      toast({ title: 'Error', description: err || 'Failed', variant: 'destructive' });
    }
  };

  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!employeeForm.name || !employeeForm.email || !employeeForm.employeeId) return toast({ title: 'Error', description: 'All fields required', variant: 'destructive' });
    try {
      await dispatch(createEmployee(employeeForm)).unwrap();
      toast({ title: 'Success', description: 'Employee created' });
      setShowCreateEmployee(false);
      setEmployeeForm({ id: '', employeeId: '', name: '', email: '', password: '' });
    } catch (err: any) {
      toast({ title: 'Error', description: err || 'Failed', variant: 'destructive' });
    }
  };

  const handleUpdateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dispatch(updateEmployee({ id: employeeForm.id, data: { name: employeeForm.name, email: employeeForm.email, password: employeeForm.password || undefined } })).unwrap();
      toast({ title: 'Success', description: 'Employee updated' });
      setShowEditEmployee(false);
      setEmployeeForm({ id: '', employeeId: '', name: '', email: '', password: '' });
    } catch (err: any) {
      toast({ title: 'Error', description: err || 'Failed', variant: 'destructive' });
    }
  };

  const handleUpdateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await dispatch(updateTeam({ id: teamForm.id, data: { name: teamForm.name, description: teamForm.description } })).unwrap();
      toast({ title: 'Success', description: 'Team updated' });
      setShowEditTeam(false);
      setTeamForm({ id: '', name: '', description: '' });
    } catch (err: any) {
      toast({ title: 'Error', description: err || 'Failed', variant: 'destructive' });
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try {
      if (deleteTarget.type === 'employee') {
        await dispatch(deleteEmployee(deleteTarget.id)).unwrap();
      } else {
        await dispatch(deleteTeam(deleteTarget.id)).unwrap();
      }
      toast({ title: 'Deleted' });
      setShowDeleteConfirm(false);
    } catch (err: any) {
      toast({ title: 'Error', description: err || 'Failed', variant: 'destructive' });
    }
  };

  const handleUpdateTeamPermissions = async () => {
    if (!selectedTeam) return;

    try {
      await dispatch(updateTeamPermissions({ id: selectedTeam.id, permissions: selectedPermissions })).unwrap();
      // Re-fetch to ensure permissions are reflected in UI
      await dispatch(fetchTeams({}));
      toast({ title: 'Success', description: 'Permissions updated' });
      setShowManagePermissions(false);
    } catch (err: any) {
      toast({ title: 'Error', description: err || 'Failed', variant: 'destructive' });
    }
  };

  if (loading) {
    return (
      <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
        <div className="text-center">
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
          <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Zoho-style Header */}
        <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
          <div className="flex items-center gap-4">
            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Teams & Employees</h1>
            <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Manage your organization</span>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="sm" onClick={fetchData} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
              <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} /> Refresh
            </Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <ThemeToggle />
            <CompanySwitcher />
          </div>
        </header>

        <div className="flex-1 flex overflow-hidden">
          {/* Left Navigation */}
          <nav className={`w-48 border-r p-3 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
            <p className={`text-xs font-medium uppercase tracking-wide mb-2 px-3 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Manage</p>
            {[
              { id: 'teams' as const, label: 'Teams', icon: Users },
              { id: 'employees' as const, label: 'Employees', icon: UserPlus },
            ].map((item) => (
              <button key={item.id} onClick={() => setActiveTab(item.id)} className={`w-full flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === item.id ? isDark ? 'bg-blue-600/20 text-blue-400' : 'bg-blue-50 text-blue-600' : isDark ? 'text-gray-300 hover:bg-[#2d3136]' : 'text-gray-700 hover:bg-gray-100'}`}>
                <item.icon className="w-4 h-4" /> {item.label}
                {activeTab === item.id && <ChevronRight className="w-4 h-4 ml-auto" />}
              </button>
            ))}
          </nav>

          <main className="flex-1 overflow-y-auto p-6">
            <div className="max-w-5xl mx-auto space-y-6">
              {/* Team Limit Warning */}
              <LimitWarning resource="teams" />

              {/* Stats Cards */}
              <div className="grid grid-cols-2 gap-4">
                {[
                  { label: 'Total Teams', value: teams.length, icon: Users, color: 'blue' },
                  { label: 'Total Employees', value: employees.length, icon: UserPlus, color: 'violet' },
                ].map((stat, i) => (
                  <motion.div key={i} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                    <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                      <div className="flex items-center justify-between mb-3">
                        <span className={`text-xs font-medium uppercase tracking-wide ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stat.label}</span>
                        <div className={`p-1.5 rounded-lg ${stat.color === 'blue' ? 'bg-blue-500/20' : 'bg-violet-500/20'}`}>
                          <stat.icon className={`w-4 h-4 ${stat.color === 'blue' ? 'text-blue-500' : 'text-violet-500'}`} />
                        </div>
                      </div>
                      <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stat.value}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              {/* Action Bar */}
              <div className={`p-4 rounded-xl border flex items-center justify-between ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                <h2 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{activeTab === 'teams' ? 'All Teams' : 'All Employees'}</h2>
                <CanDisable resource={activeTab === 'teams' ? 'team' : 'employee'} action="create">
                  {(disabled) => (
                    <Button size="sm" className="bg-blue-600 hover:bg-blue-700" disabled={disabled} onClick={() => activeTab === 'teams' ? setShowCreateTeam(true) : setShowCreateEmployee(true)}>
                      <Plus className="w-4 h-4 mr-1.5" /> {activeTab === 'teams' ? 'Create Team' : 'Add Employee'}
                    </Button>
                  )}
                </CanDisable>
              </div>

              {/* Teams Tab */}
              {activeTab === 'teams' && (
                <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <Table>
                    <TableHeader>
                      <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Team Name</TableHead>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Members</TableHead>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Permissions</TableHead>
                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {teams.map((team) => (
                        <TableRow key={team.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                          <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{team.name}</TableCell>
                          <TableCell className={isDark ? 'text-gray-400' : 'text-gray-600'}>{team.description || '-'}</TableCell>
                          <TableCell><Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{team.members?.length || 0} members</Badge></TableCell>
                          <TableCell><Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{team.permissions?.length || 0} permissions</Badge></TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="sm" onClick={() => { setTeamForm({ id: team.id, name: team.name, description: team.description || '' }); setShowEditTeam(true); }} className={isDark ? 'hover:bg-[#2d3136]' : ''}><Pencil className="w-4 h-4" /></Button>
                              <Button variant="ghost" size="sm" onClick={async () => {
                                setSelectedTeam(team);
                                await dispatch(fetchTeamMembers(team.id));
                                setShowManageMembers(true);
                              }} className={isDark ? 'hover:bg-[#2d3136]' : ''}><Users className="w-4 h-4" /></Button>
                              <Button variant="ghost" size="sm" onClick={() => {
                                setSelectedTeam(team);
                                // Load existing permissions
                                const existingPerms: Permission[] = [];
                                if (team.permissions && Array.isArray(team.permissions)) {
                                  team.permissions.forEach((p: any) => {
                                    existingPerms.push({ resource: p.resource, action: p.action });
                                  });
                                }
                                setSelectedPermissions(existingPerms);
                                setShowManagePermissions(true);
                              }} className={isDark ? 'hover:bg-[#2d3136]' : ''}><Shield className="w-4 h-4" /></Button>
                              <Button variant="ghost" size="sm" onClick={() => { setDeleteTarget({ type: 'team', id: team.id, name: team.name }); setShowDeleteConfirm(true); }} className={`${isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'}`}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {teams.length === 0 && <TableRow><TableCell colSpan={5} className={`text-center py-12 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>No teams found</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </div>
              )}

              {/* Employees Tab */}
              {activeTab === 'employees' && (
                <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                  <Table>
                    <TableHeader>
                      <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Employee ID</TableHead>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Name</TableHead>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Email</TableHead>
                        <TableHead className={isDark ? 'text-gray-400' : ''}>Teams</TableHead>
                        <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {employees.map((emp) => (
                        <TableRow key={emp.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                          <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{emp.employeeId}</TableCell>
                          <TableCell className={isDark ? 'text-gray-300' : ''}>{emp.name}</TableCell>
                          <TableCell className={isDark ? 'text-gray-400' : 'text-gray-600'}>{emp.email}</TableCell>
                          <TableCell>{emp.teamMembers?.length ? <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{emp.teamMembers.length} teams</Badge> : <span className={isDark ? 'text-gray-600' : 'text-gray-400'}>-</span>}</TableCell>
                          <TableCell className="text-right">
                            <div className="flex justify-end gap-1">
                              <Button variant="ghost" size="sm" onClick={() => { setEmployeeForm({ id: emp.id, employeeId: emp.employeeId, name: emp.name, email: emp.email, password: '' }); setShowEditEmployee(true); }} className={isDark ? 'hover:bg-[#2d3136]' : ''}><Pencil className="w-4 h-4" /></Button>
                              <Button variant="ghost" size="sm" onClick={() => { setDeleteTarget({ type: 'employee', id: emp.id, name: emp.name }); setShowDeleteConfirm(true); }} className={`${isDark ? 'hover:bg-red-500/10' : 'hover:bg-red-50'}`}><Trash2 className="w-4 h-4 text-red-500" /></Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                      {employees.length === 0 && <TableRow><TableCell colSpan={5} className={`text-center py-12 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>No employees found</TableCell></TableRow>}
                    </TableBody>
                  </Table>
                </div>
              )}
            </div>
          </main>
        </div>
      </div>
      <ChatWidget />

      {/* Dialogs - keeping them minimal */}
      <Dialog open={showCreateTeam} onOpenChange={setShowCreateTeam}>
        <DialogContent className={`max-w-4xl max-h-[90vh] overflow-y-auto ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
          <DialogHeader><DialogTitle className={isDark ? 'text-white' : ''}>Create Team</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateTeam} className="space-y-6">
            {/* Basic Info */}
            <div className="space-y-4">
              <div><Label className={isDark ? 'text-gray-300' : ''}>Team Name *</Label><Input value={newTeamName} onChange={e => setNewTeamName(e.target.value)} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} placeholder="e.g., Sales Team" /></div>
              <div><Label className={isDark ? 'text-gray-300' : ''}>Description</Label><Input value={newTeamDescription} onChange={e => setNewTeamDescription(e.target.value)} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} placeholder="Optional description" /></div>
            </div>

            {/* Employee Selection */}
            <div className="space-y-3">
              <Label className={isDark ? 'text-gray-300' : ''}>Select Team Members (Optional)</Label>
              <div className={`border rounded-lg p-4 max-h-60 overflow-y-auto ${isDark ? 'border-[#2d3136] bg-[#1a1d21]' : 'border-gray-200 bg-gray-50'}`}>
                {employees.length === 0 ? (
                  <p className={`text-sm text-center py-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>No employees available. Create employees first.</p>
                ) : (
                  <div className="space-y-2">
                    {employees.map(emp => (
                      <div key={emp.id} className={`flex items-center justify-between p-3 rounded-lg ${selectedMembers.some(m => m.employeeId === emp.id) ? isDark ? 'bg-blue-500/10 border border-blue-500/30' : 'bg-blue-50 border border-blue-200' : isDark ? 'bg-[#232629] border border-[#2d3136]' : 'bg-white border border-gray-200'}`}>
                        <label className="flex items-center gap-3 cursor-pointer flex-1">
                          <Checkbox
                            checked={selectedMembers.some(m => m.employeeId === emp.id)}
                            onCheckedChange={() => toggleMember(emp.id, 'member')}
                          />
                          <div>
                            <p className={`font-medium text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>{emp.name}</p>
                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>{emp.email}</p>
                          </div>
                        </label>
                        {selectedMembers.some(m => m.employeeId === emp.id) && (
                          <select
                            value={selectedMembers.find(m => m.employeeId === emp.id)?.role || 'member'}
                            onChange={(e) => updateMemberRole(emp.id, e.target.value)}
                            className={`text-sm px-2 py-1 rounded border ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-gray-300' : 'bg-white border-gray-300'}`}
                          >
                            <option value="member">Member</option>
                            <option value="lead">Lead</option>
                            <option value="admin">Admin</option>
                          </select>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
              <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Selected: {selectedMembers.length} member(s)</p>
            </div>

            {/* Permissions */}
            <div className="space-y-3">
              <Label className={isDark ? 'text-gray-300' : ''}>Assign Permissions (Optional)</Label>
              <div className={`border rounded-lg p-4 max-h-80 overflow-y-auto ${isDark ? 'border-[#2d3136] bg-[#1a1d21]' : 'border-gray-200 bg-gray-50'}`}>
                <div className="space-y-4">
                  {AVAILABLE_PERMISSIONS.map(g => (
                    <div key={g.resource} className={`border rounded-lg p-3 ${isDark ? 'border-[#2d3136] bg-[#232629]' : 'border-gray-200 bg-white'}`}>
                      <h4 className={`font-semibold capitalize mb-3 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                        {g.resource} <span className={`text-xs font-normal ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>- {g.description}</span>
                      </h4>
                      <div className="grid grid-cols-3 gap-2">
                        {g.actions.map(a => (
                          <label key={a} className="flex items-center gap-2 cursor-pointer">
                            <Checkbox
                              checked={selectedPermissions.some(p => p.resource === g.resource && p.action === a)}
                              onCheckedChange={() => togglePermission(g.resource, a)}
                            />
                            <span className={`text-sm capitalize ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{a}</span>
                          </label>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>Selected: {selectedPermissions.length} permission(s)</p>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => {
                setShowCreateTeam(false);
                setNewTeamName('');
                setNewTeamDescription('');
                setSelectedMembers([]);
                setSelectedPermissions([]);
              }} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
              <Button type="submit" disabled={!newTeamName.trim()}>Create Team</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={showCreateEmployee} onOpenChange={setShowCreateEmployee}>
        <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
          <DialogHeader><DialogTitle className={isDark ? 'text-white' : ''}>Create Employee</DialogTitle></DialogHeader>
          <form onSubmit={handleCreateEmployee} className="space-y-4">
            <div><Label className={isDark ? 'text-gray-300' : ''}>Employee ID</Label><Input value={employeeForm.employeeId} onChange={e => setEmployeeForm({ ...employeeForm, employeeId: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <div><Label className={isDark ? 'text-gray-300' : ''}>Name</Label><Input value={employeeForm.name} onChange={e => setEmployeeForm({ ...employeeForm, name: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <div><Label className={isDark ? 'text-gray-300' : ''}>Email</Label><Input type="email" value={employeeForm.email} onChange={e => setEmployeeForm({ ...employeeForm, email: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <div><Label className={isDark ? 'text-gray-300' : ''}>Password</Label><Input type="password" value={employeeForm.password} onChange={e => setEmployeeForm({ ...employeeForm, password: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setShowCreateEmployee(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button><Button type="submit">Create</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditEmployee} onOpenChange={setShowEditEmployee}>
        <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
          <DialogHeader><DialogTitle className={isDark ? 'text-white' : ''}>Edit Employee</DialogTitle></DialogHeader>
          <form onSubmit={handleUpdateEmployee} className="space-y-4">
            <div><Label className={isDark ? 'text-gray-300' : ''}>Name</Label><Input value={employeeForm.name} onChange={e => setEmployeeForm({ ...employeeForm, name: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <div><Label className={isDark ? 'text-gray-300' : ''}>Email</Label><Input type="email" value={employeeForm.email} onChange={e => setEmployeeForm({ ...employeeForm, email: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <div><Label className={isDark ? 'text-gray-300' : ''}>New Password</Label><Input type="password" value={employeeForm.password} onChange={e => setEmployeeForm({ ...employeeForm, password: e.target.value })} placeholder="Leave blank to keep" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setShowEditEmployee(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button><Button type="submit">Update</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={showEditTeam} onOpenChange={setShowEditTeam}>
        <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
          <DialogHeader><DialogTitle className={isDark ? 'text-white' : ''}>Edit Team</DialogTitle></DialogHeader>
          <form onSubmit={handleUpdateTeam} className="space-y-4">
            <div><Label className={isDark ? 'text-gray-300' : ''}>Team Name</Label><Input value={teamForm.name} onChange={e => setTeamForm({ ...teamForm, name: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <div><Label className={isDark ? 'text-gray-300' : ''}>Description</Label><Input value={teamForm.description} onChange={e => setTeamForm({ ...teamForm, description: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
            <DialogFooter><Button type="button" variant="outline" onClick={() => setShowEditTeam(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button><Button type="submit">Update</Button></DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
        <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
          <DialogHeader><DialogTitle className={isDark ? 'text-white' : ''}>Confirm Delete</DialogTitle><DialogDescription>Delete {deleteTarget?.type} "{deleteTarget?.name}"?</DialogDescription></DialogHeader>
          <DialogFooter><Button variant="outline" onClick={() => setShowDeleteConfirm(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button><Button variant="destructive" onClick={handleDelete}>Delete</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showManageMembers} onOpenChange={setShowManageMembers}>
        <DialogContent className={`max-w-2xl ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
          <DialogHeader><DialogTitle className={isDark ? 'text-white' : ''}>Team Members - {selectedTeam?.name}</DialogTitle></DialogHeader>

          {/* Add Member Section */}
          <div className="flex gap-2 items-end mb-4">
            <div className="flex-1 space-y-2">
              <Label className={isDark ? 'text-gray-300' : ''}>Add Member</Label>
              <div className="flex gap-2">
                <select
                  value={memberToAdd.id}
                  onChange={e => setMemberToAdd({ ...memberToAdd, id: e.target.value })}
                  className={`flex h-10 w-full items-center justify-between rounded-md border text-sm ring-offset-background px-3 ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'bg-white border-gray-200'}`}
                >
                  <option value="">Select Employee...</option>
                  {availableEmployees.map(e => (
                    <option key={e.id} value={e.id}>{e.name} ({e.email})</option>
                  ))}
                </select>
                <select
                  value={memberToAdd.role}
                  onChange={e => setMemberToAdd({ ...memberToAdd, role: e.target.value })}
                  className={`w-32 h-10 rounded-md border text-sm px-3 ${isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : 'bg-white border-gray-200'}`}
                >
                  <option value="member">Member</option>
                  <option value="lead">Lead</option>
                  <option value="admin">Admin</option>
                </select>
              </div>
            </div>
            <Button onClick={handleAddMember} disabled={!memberToAdd.id}><Plus className="w-4 h-4 mr-1.5" /> Add</Button>
          </div>

          <div className={`border rounded p-4 ${isDark ? 'border-[#2d3136]' : ''}`}>
            {selectedTeam?.members?.length ? selectedTeam.members.map(m => (
              <div key={m.id} className={`flex justify-between items-center p-2 border-b last:border-0 ${isDark ? 'border-[#2d3136]' : ''}`}>
                <div><p className={`font-medium ${isDark ? 'text-white' : ''}`}>{m.employee?.name}</p><p className={`text-sm ${isDark ? 'text-gray-500' : 'text-gray-600'}`}>{m.employee?.email}</p></div>
                <div className="flex items-center gap-2">
                  <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{m.role}</Badge>
                  <Button variant="ghost" size="sm" onClick={() => handleRemoveMember(m.employeeId)} className="text-red-500 hover:text-red-700 hover:bg-red-50 dark:hover:bg-red-900/20"><Trash2 className="w-4 h-4" /></Button>
                </div>
              </div>
            )) : <p className={isDark ? 'text-gray-500' : 'text-gray-400'}>No members in this team.</p>}
          </div>
          <DialogFooter><Button onClick={() => setShowManageMembers(false)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={showManagePermissions} onOpenChange={setShowManagePermissions}>
        <DialogContent className={`max-w-2xl max-h-[80vh] overflow-y-auto ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
          <DialogHeader><DialogTitle className={isDark ? 'text-white' : ''}>Permissions - {selectedTeam?.name}</DialogTitle></DialogHeader>
          <div className="space-y-3">
            {AVAILABLE_PERMISSIONS.map(g => (
              <div key={g.resource} className={`border rounded p-3 ${isDark ? 'border-[#2d3136]' : ''}`}>
                <h4 className={`font-semibold capitalize ${isDark ? 'text-white' : ''}`}>{g.resource}</h4>
                <div className="grid grid-cols-2 gap-2 mt-2">
                  {g.actions.map(a => (
                    <label key={a} className="flex items-center gap-2 cursor-pointer">
                      <Checkbox checked={selectedPermissions.some(p => p.resource === g.resource && p.action === a)} onCheckedChange={() => togglePermission(g.resource, a)} />
                      <span className={`text-sm capitalize ${isDark ? 'text-gray-300' : ''}`}>{a}</span>
                    </label>
                  ))}
                </div>
              </div>
            ))}
          </div>
          <DialogFooter><Button variant="outline" onClick={() => setShowManagePermissions(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button><Button onClick={handleUpdateTeamPermissions}>Update</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div >
  );
}


