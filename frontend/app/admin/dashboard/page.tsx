'use client';

import { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { AdminProvider, useAdmin } from '@/contexts/admin-context';
import { useTheme } from '@/contexts/theme-context';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import {
    fetchAdminDashboardData, activateSubscription, suspendSubscription,
    createAdminPlan, updateAdminPlan, deleteAdminPlan,
    fetchAdminUsers, fetchAdminEmployees, fetchAdminTeams, createAdminTeam, deleteAdminTeam,
    deleteAdminCompany, deleteAdminUser, deleteAdminEmployee,
    selectAdminStats, selectAdminCompanies, selectAdminTrialCompanies,
    selectAdminPaidCompanies, selectAdminPlans, selectAdminSubscriptions, selectAdminLoading,
    selectAdminUsers, selectAdminEmployees, selectAdminTeams,
    selectAdminUsersLoading, selectAdminEmployeesLoading, selectAdminTeamsLoading
} from '@/store/slices/adminSlice';
import { AdminSidebar } from '@/components/admin-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import {
    Building2, Users, UserCheck, CreditCard, TrendingUp, LogOut, RefreshCw,
    Loader2, Search, MoreHorizontal, Play, Pause, Clock, CheckCircle,
    XCircle, Crown, Sparkles, Plus, Edit, Trash2, MessageSquare, Star
} from 'lucide-react';
import Link from 'next/link';
import {
    Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table';
import {
    DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

interface Stats {
    totalCompanies: number;
    totalUsers: number;
    totalEmployees: number;
    trialCompanies: number;
    paidCompanies: number;
    activeSubscriptions: number;
}

interface Company {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    userCount: number;
    employeeCount: number;
    invoiceCount: number;
    poCount: number;
    subscription: {
        id: string;
        status: string;
        planName: string;
        planType: string;
        currentPeriodEnd: string;
    } | null;
}

interface Plan {
    id: string;
    name: string;
    displayName?: string;
    description: string;
    price: number;
    planType: string;
    billingCycle?: string;
    features: any; // Can be array, object, or JSON
    maxUsers: number;
    maxCompanies?: number;
    maxEmployees?: number;
    isActive: boolean;
}

interface Subscription {
    id: string;
    companyId: string;
    companyName: string;
    planName: string;
    planType: string;
    status: string;
    currentPeriodStart: string;
    currentPeriodEnd: string;
    price: number;
}

interface AdminUser {
    id: string;
    name: string;
    email: string;
    createdAt: string;
    companyCount: number;
    companies: { id: string; name: string; role: string }[];
    primaryCompany: string;
}

interface AdminEmployee {
    id: string;
    name: string;
    email: string;
    employeeId?: string;
    createdAt: string;
    companyId: string;
    companyName: string;
    teams: string[];
    teamCount: number;
}

function AdminDashboardContent() {
    const { admin, logout, isLoading, isAuthenticated } = useAdmin();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const dispatch = useAppDispatch();

    // Redux selectors
    const stats = useAppSelector(selectAdminStats);
    const companies = useAppSelector(selectAdminCompanies);
    const trialCompanies = useAppSelector(selectAdminTrialCompanies);
    const paidCompanies = useAppSelector(selectAdminPaidCompanies);
    const plans = useAppSelector(selectAdminPlans);
    const subscriptions = useAppSelector(selectAdminSubscriptions);
    const users = useAppSelector(selectAdminUsers);
    const employees = useAppSelector(selectAdminEmployees);
    const teams = useAppSelector(selectAdminTeams);
    const usersLoading = useAppSelector(selectAdminUsersLoading);
    const employeesLoading = useAppSelector(selectAdminEmployeesLoading);
    const teamsLoading = useAppSelector(selectAdminTeamsLoading);
    const loading = useAppSelector(selectAdminLoading);

    const [activeTab, setActiveTab] = useState('overview');
    const searchParams = useSearchParams();

    // Sync activeTab with URL params
    useEffect(() => {
        const tabFromUrl = searchParams.get('tab');
        if (tabFromUrl) {
            setActiveTab(tabFromUrl);
        }
    }, [searchParams]);
    const [search, setSearch] = useState('');
    const [userSearch, setUserSearch] = useState('');
    const [employeeSearch, setEmployeeSearch] = useState('');
    const [teamSearch, setTeamSearch] = useState('');
    const [planDialogOpen, setPlanDialogOpen] = useState(false);
    const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
    const [planForm, setPlanForm] = useState({
        name: '', displayName: '', description: '', price: 0, planType: 'Monthly',
        billingCycle: 'Monthly', features: '', maxUsers: 5, maxCompanies: 1,
    });

    useEffect(() => {
        if (!isLoading && !isAuthenticated) {
            router.push('/admin');
        }
    }, [isLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            dispatch(fetchAdminDashboardData());
        }
    }, [isAuthenticated, dispatch]);

    // Load users/employees/teams when tabs are activated
    useEffect(() => {
        if (activeTab === 'users' && users.length === 0 && isAuthenticated) {
            dispatch(fetchAdminUsers({}));
        }
        if (activeTab === 'employees' && employees.length === 0 && isAuthenticated) {
            dispatch(fetchAdminEmployees({}));
        }
        if (activeTab === 'teams' && teams.length === 0 && isAuthenticated) {
            dispatch(fetchAdminTeams({}));
        }
    }, [activeTab, isAuthenticated, dispatch, users.length, employees.length, teams.length]);

    const loadData = () => {
        dispatch(fetchAdminDashboardData());
        if (activeTab === 'users') dispatch(fetchAdminUsers({}));
        if (activeTab === 'employees') dispatch(fetchAdminEmployees({}));
        if (activeTab === 'teams') dispatch(fetchAdminTeams({}));
    };

    const handleDeleteCompany = async (id: string, name: string) => {
        if (confirm(`Are you sure you want to delete company "${name}" and ALL its data? This action cannot be undone.`)) {
            try {
                await dispatch(deleteAdminCompany(id)).unwrap();
                loadData();
            } catch (error) {
                console.error('Failed to delete company:', error);
            }
        }
    };

    const handleDeleteUser = async (id: string, name: string) => {
        if (confirm(`Are you sure you want to delete user "${name}"? This action cannot be undone.`)) {
            try {
                await dispatch(deleteAdminUser(id)).unwrap();
            } catch (error) {
                console.error('Failed to delete user:', error);
            }
        }
    };

    const handleDeleteEmployee = async (id: string, name: string) => {
        if (confirm(`Are you sure you want to delete employee "${name}"? This action cannot be undone.`)) {
            try {
                await dispatch(deleteAdminEmployee(id)).unwrap();
            } catch (error) {
                console.error('Failed to delete employee:', error);
            }
        }
    };

    const handleLogout = async () => {
        await logout();
        router.push('/admin');
    };

    const handleSubscriptionAction = async (subId: string, action: 'activate' | 'suspend') => {
        try {
            if (action === 'activate') {
                await dispatch(activateSubscription(subId)).unwrap();
            } else {
                await dispatch(suspendSubscription(subId)).unwrap();
            }
            loadData();
        } catch (error) {
            console.error(`Failed to ${action} subscription:`, error);
        }
    };

    const openPlanDialog = (plan?: Plan) => {
        if (plan) {
            setEditingPlan(plan);
            // Handle features - could be JSON object, array, or string
            let featuresStr = '';
            if (plan.features) {
                if (Array.isArray(plan.features)) {
                    featuresStr = plan.features.join('\n');
                } else if (typeof plan.features === 'object') {
                    featuresStr = JSON.stringify(plan.features, null, 2);
                } else {
                    featuresStr = String(plan.features);
                }
            }
            setPlanForm({
                name: plan.name,
                displayName: plan.displayName || plan.name,
                description: plan.description || '',
                price: plan.price,
                planType: plan.planType,
                billingCycle: plan.billingCycle || 'Monthly',
                features: featuresStr,
                maxUsers: plan.maxUsers || 5,
                maxCompanies: plan.maxCompanies || 1,
            });
        } else {
            setEditingPlan(null);
            setPlanForm({
                name: '', displayName: '', description: '', price: 0, planType: 'Monthly',
                billingCycle: 'Monthly', features: '', maxUsers: 5, maxCompanies: 1,
            });
        }
        setPlanDialogOpen(true);
    };

    const handleSavePlan = async () => {
        try {
            // Parse features - could be either newline separated list or JSON
            let featuresData: any = {};
            if (planForm.features) {
                try {
                    featuresData = JSON.parse(planForm.features);
                } catch {
                    // If not JSON, treat as newline-separated feature list
                    const featureList = planForm.features.split('\n').filter(f => f.trim());
                    featuresData = { list: featureList };
                }
            }

            const data = {
                name: planForm.name,
                displayName: planForm.displayName || planForm.name,
                description: planForm.description,
                planType: planForm.planType,
                billingCycle: planForm.billingCycle,
                price: planForm.price,
                features: featuresData,
                maxUsers: planForm.maxUsers,
                maxCompanies: planForm.maxCompanies,
            };
            if (editingPlan) {
                await dispatch(updateAdminPlan({ id: editingPlan.id, data })).unwrap();
            } else {
                await dispatch(createAdminPlan(data)).unwrap();
            }
            setPlanDialogOpen(false);
            loadData();
        } catch (error) {
            console.error('Failed to save plan:', error);
        }
    };

    const handleDeletePlan = async (id: string) => {
        if (confirm('Are you sure you want to delete this plan?')) {
            try {
                await dispatch(deleteAdminPlan(id)).unwrap();
                loadData();
            } catch (error) {
                console.error('Failed to delete plan:', error);
            }
        }
    };

    const filteredCompanies = companies.filter(c =>
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.email.toLowerCase().includes(search.toLowerCase())
    );

    const getStatusBadge = (status: string | undefined) => {
        if (!status) return <Badge variant="outline">No Subscription</Badge>;
        switch (status) {
            case 'Active':
                return <Badge className="bg-green-500/20 text-green-400 border-green-500/30"><CheckCircle className="w-3 h-3 mr-1" />Active</Badge>;
            case 'Suspended':
                return <Badge className="bg-red-500/20 text-red-400 border-red-500/30"><XCircle className="w-3 h-3 mr-1" />Suspended</Badge>;
            case 'Expired':
                return <Badge className="bg-yellow-500/20 text-yellow-400 border-yellow-500/30"><Clock className="w-3 h-3 mr-1" />Expired</Badge>;
            default:
                return <Badge variant="outline">{status}</Badge>;
        }
    };

    const getPlanBadge = (planType: string | undefined) => {
        if (!planType) return null;
        switch (planType) {
            case 'Trial':
                return <Badge className="bg-blue-500/20 text-blue-400 border-blue-500/30"><Sparkles className="w-3 h-3 mr-1" />Trial</Badge>;
            case 'Monthly':
            case 'Annual':
                return <Badge className="bg-purple-500/20 text-purple-400 border-purple-500/30"><Crown className="w-3 h-3 mr-1" />{planType}</Badge>;
            default:
                return <Badge variant="outline">{planType}</Badge>;
        }
    };

    if (isLoading || loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <div className="text-center">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-500 mx-auto" />
                    <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading dashboard...</p>
                </div>
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <AdminSidebar activeTab={activeTab} onTabChange={setActiveTab} />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Admin Dashboard</h1>
                        <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Platform Management</span>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button variant="ghost" size="sm" onClick={loadData} disabled={loading} className={`h-8 ${isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}`}>
                            <RefreshCw className={`w-4 h-4 mr-1.5 ${loading ? 'animate-spin' : ''}`} />
                            Refresh
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <span className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{admin?.email}</span>
                        <Badge className={isDark ? 'bg-blue-600/20 text-blue-400' : 'bg-blue-100 text-blue-600'}>{admin?.role}</Badge>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {/* Stats Cards */}
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4 mb-6">
                        <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/20 rounded-lg"><Building2 className="h-5 w-5 text-blue-500" /></div>
                                <div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stats?.totalCompanies || 0}</p>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Companies</p>
                                </div>
                            </div>
                        </div>
                        <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-green-500/20 rounded-lg"><Users className="h-5 w-5 text-green-500" /></div>
                                <div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stats?.totalUsers || 0}</p>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Users</p>
                                </div>
                            </div>
                        </div>
                        <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-purple-500/20 rounded-lg"><UserCheck className="h-5 w-5 text-purple-500" /></div>
                                <div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stats?.totalEmployees || 0}</p>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Employees</p>
                                </div>
                            </div>
                        </div>
                        <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-cyan-500/20 rounded-lg"><Sparkles className="h-5 w-5 text-cyan-500" /></div>
                                <div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stats?.trialCompanies || 0}</p>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Trial</p>
                                </div>
                            </div>
                        </div>
                        <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-yellow-500/20 rounded-lg"><Crown className="h-5 w-5 text-yellow-500" /></div>
                                <div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stats?.paidCompanies || 0}</p>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Paid</p>
                                </div>
                            </div>
                        </div>
                        <div className={`p-4 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-emerald-500/20 rounded-lg"><CreditCard className="h-5 w-5 text-emerald-500" /></div>
                                <div>
                                    <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{stats?.activeSubscriptions || 0}</p>
                                    <p className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Active Subs</p>
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Tabs */}
                    <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
                        <TabsList className={isDark ? 'bg-[#232629] border border-[#2d3136]' : 'bg-gray-100 border border-gray-200'}>
                            <TabsTrigger value="overview" className="data-[state=active]:bg-blue-600">All Companies</TabsTrigger>
                            <TabsTrigger value="subscriptions" className="data-[state=active]:bg-blue-600">Subscriptions</TabsTrigger>
                            <TabsTrigger value="users" className="data-[state=active]:bg-blue-600">Users</TabsTrigger>
                            <TabsTrigger value="employees" className="data-[state=active]:bg-blue-600">Employees</TabsTrigger>
                            <TabsTrigger value="teams" className="data-[state=active]:bg-blue-600">Teams</TabsTrigger>
                            <TabsTrigger value="trial" className="data-[state=active]:bg-blue-600">Trial</TabsTrigger>
                            <TabsTrigger value="paid" className="data-[state=active]:bg-blue-600">Paid</TabsTrigger>
                            <TabsTrigger value="plans" className="data-[state=active]:bg-blue-600">Plans</TabsTrigger>
                        </TabsList>

                        {/* All Companies */}
                        <TabsContent value="overview">
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className={isDark ? 'text-white' : 'text-gray-900'}>All Companies</CardTitle>
                                            <CardDescription className={isDark ? 'text-gray-400' : 'text-gray-500'}>Manage all registered companies</CardDescription>
                                        </div>
                                        <div className="relative w-64">
                                            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-400' : 'text-gray-400'}`} />
                                            <Input
                                                placeholder="Search companies..."
                                                value={search}
                                                onChange={(e) => setSearch(e.target.value)}
                                                className={isDark ? 'pl-9 bg-[#1a1d21] border-[#2d3136] text-white' : 'pl-9 bg-gray-50 border-gray-200 text-gray-900'}
                                            />
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Company</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>Users</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>Employees</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>Invoices</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>POs</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Plan</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Status</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {filteredCompanies.map((company) => (
                                                <TableRow key={company.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                    <TableCell>
                                                        <div>
                                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{company.name}</p>
                                                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{company.email}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{company.userCount}</TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{company.employeeCount}</TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        <Badge variant="outline" className="font-mono">{company.invoiceCount || 0}</Badge>
                                                    </TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        <Badge variant="outline" className="font-mono">{company.poCount || 0}</Badge>
                                                    </TableCell>
                                                    <TableCell>{getPlanBadge(company.subscription?.planType)}</TableCell>
                                                    <TableCell>{getStatusBadge(company.subscription?.status)}</TableCell>
                                                    <TableCell>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="ghost" size="sm"><MoreHorizontal className="h-4 w-4" /></Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent className="bg-slate-800 border-slate-700">
                                                                {company.subscription?.status === 'Active' ? (
                                                                    <DropdownMenuItem onClick={() => handleSubscriptionAction(company.subscription!.id, 'suspend')} className="text-red-400">
                                                                        <Pause className="h-4 w-4 mr-2" />Suspend
                                                                    </DropdownMenuItem>
                                                                ) : company.subscription?.id && (
                                                                    <DropdownMenuItem onClick={() => handleSubscriptionAction(company.subscription!.id, 'activate')} className="text-green-400">
                                                                        <Play className="h-4 w-4 mr-2" />Activate
                                                                    </DropdownMenuItem>
                                                                )}
                                                                <DropdownMenuItem onClick={() => handleDeleteCompany(company.id, company.name)} className="text-red-400">
                                                                    <Trash2 className="h-4 w-4 mr-2" />Delete Company
                                                                </DropdownMenuItem>
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Subscriptions */}
                        <TabsContent value="subscriptions">
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                                <CardHeader>
                                    <CardTitle className={`flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        <CreditCard className="h-5 w-5 text-emerald-400" />All Subscriptions
                                    </CardTitle>
                                    <CardDescription className={isDark ? 'text-gray-400' : 'text-gray-500'}>Manage all active and inactive subscriptions</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Company</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Plan</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Type</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Price</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Start Date</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>End Date</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Status</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Actions</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {subscriptions.map((sub) => (
                                                <TableRow key={sub.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                    <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{sub.companyName || 'N/A'}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{sub.planName}</TableCell>
                                                    <TableCell>{getPlanBadge(sub.planType)}</TableCell>
                                                    <TableCell className="text-emerald-500 font-medium">₹{sub.price || 0}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                        {sub.currentPeriodStart ? new Date(sub.currentPeriodStart).toLocaleDateString() : '-'}
                                                    </TableCell>
                                                    <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                        {sub.currentPeriodEnd ? new Date(sub.currentPeriodEnd).toLocaleDateString() : '-'}
                                                    </TableCell>
                                                    <TableCell>{getStatusBadge(sub.status)}</TableCell>
                                                    <TableCell>
                                                        <DropdownMenu>
                                                            <DropdownMenuTrigger asChild>
                                                                <Button variant="ghost" size="sm"><MoreHorizontal className="h-4 w-4" /></Button>
                                                            </DropdownMenuTrigger>
                                                            <DropdownMenuContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                                                                {sub.status === 'Active' ? (
                                                                    <DropdownMenuItem onClick={() => handleSubscriptionAction(sub.id, 'suspend')} className="text-red-400">
                                                                        <Pause className="h-4 w-4 mr-2" />Suspend
                                                                    </DropdownMenuItem>
                                                                ) : (
                                                                    <DropdownMenuItem onClick={() => handleSubscriptionAction(sub.id, 'activate')} className="text-green-400">
                                                                        <Play className="h-4 w-4 mr-2" />Activate
                                                                    </DropdownMenuItem>
                                                                )}
                                                            </DropdownMenuContent>
                                                        </DropdownMenu>
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                            {subscriptions.length === 0 && (
                                                <TableRow><TableCell colSpan={8} className={`text-center py-8 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No subscriptions found</TableCell></TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Users Tab */}
                        <TabsContent value="users">
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className={`flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                <Users className="h-5 w-5 text-green-400" />All Users
                                            </CardTitle>
                                            <CardDescription className={isDark ? 'text-gray-400' : 'text-gray-500'}>View all users across all companies</CardDescription>
                                        </div>
                                        <div className="relative w-64">
                                            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-400' : 'text-gray-400'}`} />
                                            <Input
                                                placeholder="Search users..."
                                                value={userSearch}
                                                onChange={(e) => setUserSearch(e.target.value)}
                                                className={isDark ? 'pl-9 bg-[#1a1d21] border-[#2d3136] text-white' : 'pl-9 bg-gray-50 border-gray-200 text-gray-900'}
                                            />
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    {usersLoading ? (
                                        <div className="flex justify-center py-8">
                                            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                                        </div>
                                    ) : (
                                        <Table>
                                            <TableHeader>
                                                <TableRow className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Name</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Email</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Company</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Companies</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Created</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Actions</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {users
                                                    .filter(u =>
                                                        u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
                                                        u.email.toLowerCase().includes(userSearch.toLowerCase())
                                                    )
                                                    .map((user) => (
                                                        <TableRow key={user.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{user.name}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{user.email}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{user.primaryCompany}</TableCell>
                                                            <TableCell>
                                                                <Badge className="bg-blue-500/20 text-blue-400">{user.companyCount}</Badge>
                                                            </TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                                {new Date(user.createdAt).toLocaleDateString()}
                                                            </TableCell>
                                                            <TableCell>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="text-red-400 hover:text-red-300"
                                                                    onClick={() => handleDeleteUser(user.id, user.name)}
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                {users.length === 0 && (
                                                    <TableRow><TableCell colSpan={6} className={`text-center py-8 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No users found</TableCell></TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Employees Tab */}
                        <TabsContent value="employees">
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className={`flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                <UserCheck className="h-5 w-5 text-purple-400" />All Employees
                                            </CardTitle>
                                            <CardDescription className={isDark ? 'text-gray-400' : 'text-gray-500'}>View all employees across all companies</CardDescription>
                                        </div>
                                        <div className="relative w-64">
                                            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-400' : 'text-gray-400'}`} />
                                            <Input
                                                placeholder="Search employees..."
                                                value={employeeSearch}
                                                onChange={(e) => setEmployeeSearch(e.target.value)}
                                                className={isDark ? 'pl-9 bg-[#1a1d21] border-[#2d3136] text-white' : 'pl-9 bg-gray-50 border-gray-200 text-gray-900'}
                                            />
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    {employeesLoading ? (
                                        <div className="flex justify-center py-8">
                                            <Loader2 className="h-6 w-6 animate-spin text-blue-500" />
                                        </div>
                                    ) : (
                                        <Table>
                                            <TableHeader>
                                                <TableRow className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Name</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Email</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Employee ID</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Company</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Teams</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Created</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Actions</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {employees
                                                    .filter(e =>
                                                        e.name.toLowerCase().includes(employeeSearch.toLowerCase()) ||
                                                        e.email.toLowerCase().includes(employeeSearch.toLowerCase())
                                                    )
                                                    .map((emp) => (
                                                        <TableRow key={emp.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{emp.name}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{emp.email}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>{emp.employeeId || '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{emp.companyName}</TableCell>
                                                            <TableCell>
                                                                <div className="flex gap-1 flex-wrap">
                                                                    {emp.teams.slice(0, 2).map((team, i) => (
                                                                        <Badge key={i} variant="outline" className="text-xs">{team}</Badge>
                                                                    ))}
                                                                    {emp.teams.length > 2 && (
                                                                        <Badge variant="outline" className="text-xs">+{emp.teams.length - 2}</Badge>
                                                                    )}
                                                                    {emp.teams.length === 0 && <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>-</span>}
                                                                </div>
                                                            </TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                                {new Date(emp.createdAt).toLocaleDateString()}
                                                            </TableCell>
                                                            <TableCell>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="text-red-400 hover:text-red-300"
                                                                    onClick={() => handleDeleteEmployee(emp.id, emp.name)}
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                {employees.length === 0 && (
                                                    <TableRow><TableCell colSpan={7} className={`text-center py-8 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No employees found</TableCell></TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Teams Tab */}
                        <TabsContent value="teams">
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className={isDark ? 'text-white' : 'text-gray-900'}>All Teams</CardTitle>
                                            <CardDescription className={isDark ? 'text-gray-400' : 'text-gray-500'}>View and manage all teams across all companies</CardDescription>
                                        </div>
                                        <div className="relative w-64">
                                            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-400' : 'text-gray-400'}`} />
                                            <Input
                                                placeholder="Search teams..."
                                                value={teamSearch}
                                                onChange={(e) => setTeamSearch(e.target.value)}
                                                className={isDark ? 'pl-9 bg-[#1a1d21] border-[#2d3136] text-white' : 'pl-9 bg-gray-50 border-gray-200 text-gray-900'}
                                            />
                                        </div>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    {teamsLoading ? (
                                        <div className="flex justify-center py-8"><Loader2 className="h-8 w-8 animate-spin text-blue-500" /></div>
                                    ) : (
                                        <Table>
                                            <TableHeader>
                                                <TableRow className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Team Name</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Description</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Company</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Members</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Created By</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Created</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Actions</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {teams
                                                    .filter((team: any) =>
                                                        team.name?.toLowerCase().includes(teamSearch.toLowerCase()) ||
                                                        team.companyName?.toLowerCase().includes(teamSearch.toLowerCase())
                                                    )
                                                    .map((team: any) => (
                                                        <TableRow key={team.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{team.name}</TableCell>
                                                            <TableCell className={`max-w-[200px] truncate ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{team.description || '-'}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{team.companyName}</TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                                <Badge variant="outline" className="border-blue-500 text-blue-400">
                                                                    {team.memberCount} members
                                                                </Badge>
                                                            </TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>{team.createdBy}</TableCell>
                                                            <TableCell className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                                {new Date(team.createdAt).toLocaleDateString()}
                                                            </TableCell>
                                                            <TableCell>
                                                                <Button
                                                                    variant="ghost"
                                                                    size="sm"
                                                                    className="text-red-400 hover:text-red-300 hover:bg-red-900/20"
                                                                    onClick={() => {
                                                                        if (confirm(`Delete team "${team.name}"?`)) {
                                                                            dispatch(deleteAdminTeam(team.id));
                                                                        }
                                                                    }}
                                                                >
                                                                    <Trash2 className="h-4 w-4" />
                                                                </Button>
                                                            </TableCell>
                                                        </TableRow>
                                                    ))}
                                                {teams.length === 0 && (
                                                    <TableRow><TableCell colSpan={7} className={`text-center py-8 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No teams found</TableCell></TableRow>
                                                )}
                                            </TableBody>
                                        </Table>
                                    )}
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Trial Users */}
                        <TabsContent value="trial">
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                                <CardHeader>
                                    <CardTitle className={`flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        <Sparkles className="h-5 w-5 text-cyan-400" />Trial Companies
                                    </CardTitle>
                                    <CardDescription className={isDark ? 'text-gray-400' : 'text-gray-500'}>Companies currently on trial plans</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Company</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>Users</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>Employees</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>Invoices</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>POs</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Trial Ends</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Status</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {trialCompanies.map((company) => (
                                                <TableRow key={company.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                    <TableCell>
                                                        <div>
                                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{company.name}</p>
                                                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{company.email}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{company.userCount}</TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{company.employeeCount}</TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        <Badge variant="outline" className="font-mono">{company.invoiceCount || 0}</Badge>
                                                    </TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        <Badge variant="outline" className="font-mono">{company.poCount || 0}</Badge>
                                                    </TableCell>
                                                    <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                        {company.subscription?.currentPeriodEnd
                                                            ? new Date(company.subscription.currentPeriodEnd).toLocaleDateString()
                                                            : '-'}
                                                    </TableCell>
                                                    <TableCell>{getStatusBadge(company.subscription?.status)}</TableCell>
                                                </TableRow>
                                            ))}
                                            {trialCompanies.length === 0 && (
                                                <TableRow><TableCell colSpan={5} className={`text-center py-8 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No trial companies</TableCell></TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Paid Users */}
                        <TabsContent value="paid">
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                                <CardHeader>
                                    <CardTitle className={`flex items-center gap-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        <Crown className="h-5 w-5 text-yellow-400" />Paid Companies
                                    </CardTitle>
                                    <CardDescription className={isDark ? 'text-gray-400' : 'text-gray-500'}>Companies on paid subscription plans</CardDescription>
                                </CardHeader>
                                <CardContent>
                                    <Table>
                                        <TableHeader>
                                            <TableRow className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Company</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>Users</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>Employees</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>Invoices</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600 text-center'}>POs</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Plan</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Renews</TableHead>
                                                <TableHead className={isDark ? 'text-gray-300' : 'text-gray-600'}>Status</TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {paidCompanies.map((company) => (
                                                <TableRow key={company.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'border-gray-200 hover:bg-gray-50'}>
                                                    <TableCell>
                                                        <div>
                                                            <p className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{company.name}</p>
                                                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{company.email}</p>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{company.userCount}</TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{company.employeeCount}</TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        <Badge variant="outline" className="font-mono">{company.invoiceCount || 0}</Badge>
                                                    </TableCell>
                                                    <TableCell className={`text-center ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        <Badge variant="outline" className="font-mono">{company.poCount || 0}</Badge>
                                                    </TableCell>
                                                    <TableCell>{getPlanBadge(company.subscription?.planType)}</TableCell>
                                                    <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                        {company.subscription?.currentPeriodEnd
                                                            ? new Date(company.subscription.currentPeriodEnd).toLocaleDateString()
                                                            : '-'}
                                                    </TableCell>
                                                    <TableCell>{getStatusBadge(company.subscription?.status)}</TableCell>
                                                </TableRow>
                                            ))}
                                            {paidCompanies.length === 0 && (
                                                <TableRow><TableCell colSpan={6} className={`text-center py-8 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No paid companies</TableCell></TableRow>
                                            )}
                                        </TableBody>
                                    </Table>
                                </CardContent>
                            </Card>
                        </TabsContent>

                        {/* Plans */}
                        <TabsContent value="plans">
                            <Card className={isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}>
                                <CardHeader>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <CardTitle className={isDark ? 'text-white' : 'text-gray-900'}>Subscription Plans</CardTitle>
                                            <CardDescription className={isDark ? 'text-gray-400' : 'text-gray-500'}>Manage available subscription plans</CardDescription>
                                        </div>
                                        <Button onClick={() => openPlanDialog()} variant="info">
                                            <Plus className="h-4 w-4 mr-2" />Add Plan
                                        </Button>
                                    </div>
                                </CardHeader>
                                <CardContent>
                                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                        {plans.map((plan) => (
                                            <Card key={plan.id} className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : 'bg-gray-50 border-gray-200'}>
                                                <CardHeader className="pb-2">
                                                    <div className="flex items-center justify-between">
                                                        <CardTitle className={`text-lg ${isDark ? 'text-white' : 'text-gray-900'}`}>{plan.name}</CardTitle>
                                                        {getPlanBadge(plan.planType)}
                                                    </div>
                                                    <p className={isDark ? 'text-2xl font-bold text-white' : 'text-2xl font-bold text-gray-900'}>₹{plan.price}<span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>/{plan.planType === 'Annual' ? 'year' : 'month'}</span></p>
                                                </CardHeader>
                                                <CardContent className="space-y-3">
                                                    <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{plan.description}</p>
                                                    <div className={`text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>
                                                        <p>• Max {plan.maxUsers} users</p>
                                                        {plan.maxCompanies && <p>• Max {plan.maxCompanies} companies</p>}
                                                    </div>
                                                    <div className="flex gap-2 pt-2">
                                                        <Button size="sm" variant="outline" onClick={() => openPlanDialog(plan)} className="flex-1">
                                                            <Edit className="h-3 w-3 mr-1" />Edit
                                                        </Button>
                                                        <Button size="sm" variant="destructive" onClick={() => handleDeletePlan(plan.id)} className="flex-1">
                                                            <Trash2 className="h-3 w-3 mr-1" />Delete
                                                        </Button>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        ))}
                                        {plans.length === 0 && (
                                            <div className={`col-span-full text-center py-8 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                No plans available. Create one to get started.
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        </TabsContent>
                    </Tabs>

                    {/* Plan Dialog */}
                    <Dialog open={planDialogOpen} onOpenChange={setPlanDialogOpen}>
                        <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136] text-white' : 'bg-white border-gray-200 text-gray-900'}>
                            <DialogHeader>
                                <DialogTitle className={isDark ? 'text-white' : 'text-gray-900'}>{editingPlan ? 'Edit Plan' : 'Create Plan'}</DialogTitle>
                                <DialogDescription className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                    {editingPlan ? 'Update the subscription plan details.' : 'Create a new subscription plan.'}
                                </DialogDescription>
                            </DialogHeader>
                            <div className="space-y-4">
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : 'text-gray-700'}>Plan Name</Label>
                                        <Input
                                            value={planForm.name}
                                            onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : 'text-gray-700'}>Plan Type</Label>
                                        <select
                                            value={planForm.planType}
                                            onChange={(e) => setPlanForm({ ...planForm, planType: e.target.value })}
                                            className={`w-full h-10 rounded-md px-3 border ${isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}`}
                                        >
                                            <option value="FreeTrial">Free Trial</option>
                                            <option value="Monthly">Monthly</option>
                                            <option value="Annual">Annual</option>
                                            <option value="Enterprise">Enterprise</option>
                                        </select>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : 'text-gray-700'}>Display Name</Label>
                                        <Input
                                            value={planForm.displayName}
                                            onChange={(e) => setPlanForm({ ...planForm, displayName: e.target.value })}
                                            placeholder="e.g. Professional Annual"
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : 'text-gray-700'}>Billing Cycle</Label>
                                        <select
                                            value={planForm.billingCycle}
                                            onChange={(e) => setPlanForm({ ...planForm, billingCycle: e.target.value })}
                                            className={`w-full h-10 rounded-md px-3 border ${isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}`}
                                        >
                                            <option value="Monthly">Monthly</option>
                                            <option value="Yearly">Yearly</option>
                                            <option value="OneTime">One Time</option>
                                        </select>
                                    </div>
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-300' : 'text-gray-700'}>Price (₹)</Label>
                                    <Input
                                        type="number"
                                        value={planForm.price}
                                        onChange={(e) => setPlanForm({ ...planForm, price: parseFloat(e.target.value) })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}
                                    />
                                </div>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : 'text-gray-700'}>Max Users</Label>
                                        <Input
                                            type="number"
                                            value={planForm.maxUsers}
                                            onChange={(e) => setPlanForm({ ...planForm, maxUsers: parseInt(e.target.value) })}
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}
                                        />
                                    </div>
                                    <div>
                                        <Label className={isDark ? 'text-gray-300' : 'text-gray-700'}>Max Companies</Label>
                                        <Input
                                            type="number"
                                            value={planForm.maxCompanies}
                                            onChange={(e) => setPlanForm({ ...planForm, maxCompanies: parseInt(e.target.value) })}
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}
                                        />
                                    </div>
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-300' : 'text-gray-700'}>Description</Label>
                                    <Textarea
                                        value={planForm.description}
                                        onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}
                                        rows={2}
                                    />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-300' : 'text-gray-700'}>Features (one per line)</Label>
                                    <Textarea
                                        value={planForm.features}
                                        onChange={(e) => setPlanForm({ ...planForm, features: e.target.value })}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136] text-white' : 'bg-gray-50 border-gray-200 text-gray-900'}
                                        rows={4}
                                        placeholder="Unlimited invoices&#10;Email reminders&#10;Reports"
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button variant="outline" onClick={() => setPlanDialogOpen(false)}>Cancel</Button>
                                <Button onClick={handleSavePlan} variant="info">
                                    {editingPlan ? 'Update' : 'Create'}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </main>
            </div>
        </div>
    );
}

export default function AdminDashboardPage() {
    return (
        <AdminProvider>
            <Suspense fallback={<div className="flex items-center justify-center min-h-screen"><div className="h-8 w-8 animate-spin rounded-full border-4 border-blue-500 border-t-transparent"></div></div>}>
                <AdminDashboardContent />
            </Suspense>
        </AdminProvider>
    );
}
