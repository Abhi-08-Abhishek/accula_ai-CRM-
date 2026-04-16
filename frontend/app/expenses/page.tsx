'use client';

import { useEffect, useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/use-toast';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { expenseApi } from '@/lib/api-client';
import { formatINR, formatCompact } from '@/lib/currency';
import {
    Plus, Search, Receipt, Building2, Trash2, Clock, CheckCircle2,
    XCircle, IndianRupee, FolderOpen, Edit, Eye, Filter,
    TrendingUp, Calendar, Tag
} from 'lucide-react';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip, Legend } from 'recharts';

const COLORS = ['#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#10b981', '#ef4444', '#06b6d4'];

interface Expense {
    id: string;
    description: string;
    amount: number;
    gstAmount: number;
    totalAmount: number;
    date: string;
    vendor?: string;
    status: 'Pending' | 'Approved' | 'Rejected' | 'Paid';
    category?: { id: string; name: string; color?: string };
    categoryId?: string;
    invoiceNumber?: string;
    paymentMethod?: string;
}

interface Category {
    id: string;
    name: string;
    color?: string;
    _count?: { expenses: number };
}

export default function ExpensesPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const [loading, setLoading] = useState(true);
    const [expenses, setExpenses] = useState<Expense[]>([]);
    const [categories, setCategories] = useState<Category[]>([]);
    const [search, setSearch] = useState('');
    const [statusFilter, setStatusFilter] = useState('all');
    const [categoryFilter, setCategoryFilter] = useState('all');

    // New expense modal
    const [showExpenseModal, setShowExpenseModal] = useState(false);
    const [editingExpense, setEditingExpense] = useState<Expense | null>(null);
    const [expenseForm, setExpenseForm] = useState({
        description: '',
        amount: '',
        gstAmount: '',
        date: new Date().toISOString().split('T')[0],
        vendor: '',
        categoryId: '',
        invoiceNumber: '',
        paymentMethod: '',
        notes: ''
    });

    // Category modal
    const [showCategoryModal, setShowCategoryModal] = useState(false);
    const [categoryForm, setCategoryForm] = useState({ name: '', color: '#3b82f6', description: '' });

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            fetchExpenses();
            fetchCategories();
        }
    }, [user, employee, activeCompany]);

    const fetchExpenses = async () => {
        setLoading(true);
        try {
            const res = await expenseApi.getAll();
            setExpenses(res.data?.expenses || []);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load expenses', variant: 'destructive' });
        } finally { setLoading(false); }
    };

    const fetchCategories = async () => {
        try {
            const res = await expenseApi.getCategories();
            setCategories(res.data?.categories || []);
        } catch (err) {
            console.error('Failed to load categories');
        }
    };

    const handleSubmitExpense = async () => {
        if (!expenseForm.description || !expenseForm.amount) {
            toast({ title: 'Error', description: 'Description and amount are required', variant: 'destructive' });
            return;
        }
        try {
            const data = {
                ...expenseForm,
                amount: parseFloat(expenseForm.amount),
                gstAmount: parseFloat(expenseForm.gstAmount || '0'),
                categoryId: expenseForm.categoryId || undefined
            };
            if (editingExpense) {
                await expenseApi.update(editingExpense.id, data);
                toast({ title: 'Success', description: 'Expense updated' });
            } else {
                await expenseApi.create(data);
                toast({ title: 'Success', description: 'Expense created' });
            }
            setShowExpenseModal(false);
            setEditingExpense(null);
            resetExpenseForm();
            fetchExpenses();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleEditExpense = (expense: Expense) => {
        setEditingExpense(expense);
        setExpenseForm({
            description: expense.description,
            amount: expense.amount.toString(),
            gstAmount: expense.gstAmount?.toString() || '0',
            date: expense.date?.split('T')[0] || new Date().toISOString().split('T')[0],
            vendor: expense.vendor || '',
            categoryId: expense.categoryId || '',
            invoiceNumber: expense.invoiceNumber || '',
            paymentMethod: expense.paymentMethod || '',
            notes: ''
        });
        setShowExpenseModal(true);
    };

    const handleApprove = async (id: string) => {
        try {
            await expenseApi.approve(id);
            toast({ title: 'Success', description: 'Expense approved' });
            fetchExpenses();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleReject = async (id: string) => {
        try {
            await expenseApi.reject(id);
            toast({ title: 'Success', description: 'Expense rejected' });
            fetchExpenses();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm('Delete this expense?')) return;
        try {
            await expenseApi.delete(id);
            toast({ title: 'Success', description: 'Expense deleted' });
            fetchExpenses();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const handleCreateCategory = async () => {
        if (!categoryForm.name) {
            toast({ title: 'Error', description: 'Category name is required', variant: 'destructive' });
            return;
        }
        try {
            await expenseApi.createCategory(categoryForm);
            toast({ title: 'Success', description: 'Category created' });
            setShowCategoryModal(false);
            setCategoryForm({ name: '', color: '#3b82f6', description: '' });
            fetchCategories();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        }
    };

    const resetExpenseForm = () => {
        setExpenseForm({
            description: '',
            amount: '',
            gstAmount: '',
            date: new Date().toISOString().split('T')[0],
            vendor: '',
            categoryId: '',
            invoiceNumber: '',
            paymentMethod: '',
            notes: ''
        });
    };

    const formatDate = (date: string) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const getStatusConfig = (status: string) => {
        switch (status?.toLowerCase()) {
            case 'approved': return { color: 'bg-green-500', icon: CheckCircle2, text: 'Approved' };
            case 'rejected': return { color: 'bg-red-500', icon: XCircle, text: 'Rejected' };
            case 'paid': return { color: 'bg-blue-500', icon: CheckCircle2, text: 'Paid' };
            default: return { color: 'bg-amber-500', icon: Clock, text: 'Pending' };
        }
    };

    // Filters
    const filteredExpenses = useMemo(() => {
        return expenses.filter(e => {
            const matchesSearch = e.description?.toLowerCase().includes(search.toLowerCase()) ||
                e.vendor?.toLowerCase().includes(search.toLowerCase());
            const matchesStatus = statusFilter === 'all' || e.status?.toLowerCase() === statusFilter.toLowerCase();
            const matchesCategory = categoryFilter === 'all' || e.categoryId === categoryFilter;
            return matchesSearch && matchesStatus && matchesCategory;
        });
    }, [expenses, search, statusFilter, categoryFilter]);

    // Stats
    const stats = useMemo(() => ({
        total: expenses.length,
        pending: expenses.filter(e => e.status === 'Pending').length,
        approved: expenses.filter(e => e.status === 'Approved').length,
        rejected: expenses.filter(e => e.status === 'Rejected').length,
        totalAmount: expenses.reduce((sum, e) => sum + (e.totalAmount || 0), 0),
        pendingAmount: expenses.filter(e => e.status === 'Pending').reduce((sum, e) => sum + (e.totalAmount || 0), 0),
        approvedAmount: expenses.filter(e => e.status === 'Approved').reduce((sum, e) => sum + (e.totalAmount || 0), 0),
    }), [expenses]);

    // Category breakdown for chart
    const categoryData = useMemo(() => {
        const byCategory: Record<string, number> = {};
        expenses.forEach(e => {
            const catName = e.category?.name || 'Uncategorized';
            byCategory[catName] = (byCategory[catName] || 0) + e.totalAmount;
        });
        return Object.entries(byCategory).map(([name, value], i) => ({
            name,
            value,
            color: COLORS[i % COLORS.length]
        }));
    }, [expenses]);

    if (authLoading) return <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}><div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-600 border-t-transparent"></div></div>;
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Expenses</h1>
                        <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{expenses.length} expenses</Badge>
                        {stats.pending > 0 && <Badge className="bg-amber-500">{stats.pending} Pending Approval</Badge>}
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button size="sm" variant="outline" onClick={() => setShowCategoryModal(true)} className={isDark ? 'border-[#3d4148]' : ''}>
                            <Tag className="w-4 h-4 mr-1.5" />Categories
                        </Button>
                        <Button size="sm" onClick={() => { resetExpenseForm(); setEditingExpense(null); setShowExpenseModal(true); }} className="bg-orange-600 hover:bg-orange-700">
                            <Plus className="w-4 h-4 mr-1.5" />New Expense
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    {!activeCompany ? (
                        <div className="flex items-center justify-center h-full"><Building2 className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} /></div>
                    ) : (
                        <div className="max-w-7xl mx-auto space-y-6">
                            {/* Stats Cards */}
                            <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="grid grid-cols-4 gap-4">
                                <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Expenses</p>
                                            <p className={`text-2xl font-bold mt-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatCompact(stats.totalAmount)}</p>
                                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stats.total} expenses</p>
                                        </div>
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-orange-600/20' : 'bg-orange-100'}`}>
                                            <Receipt className="w-6 h-6 text-orange-600" />
                                        </div>
                                    </div>
                                </div>
                                <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Pending</p>
                                            <p className="text-2xl font-bold mt-1 text-amber-600">{formatCompact(stats.pendingAmount)}</p>
                                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stats.pending} awaiting</p>
                                        </div>
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-amber-600/20' : 'bg-amber-100'}`}>
                                            <Clock className="w-6 h-6 text-amber-600" />
                                        </div>
                                    </div>
                                </div>
                                <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Approved</p>
                                            <p className="text-2xl font-bold mt-1 text-emerald-600">{formatCompact(stats.approvedAmount)}</p>
                                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>{stats.approved} approved</p>
                                        </div>
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-emerald-600/20' : 'bg-emerald-100'}`}>
                                            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                                        </div>
                                    </div>
                                </div>
                                <div className={`rounded-xl p-5 border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    <div className="flex items-center justify-between">
                                        <div>
                                            <p className={`text-xs font-medium uppercase tracking-wider ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Rejected</p>
                                            <p className="text-2xl font-bold mt-1 text-red-600">{stats.rejected}</p>
                                            <p className={`text-xs mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>declined</p>
                                        </div>
                                        <div className={`w-12 h-12 rounded-xl flex items-center justify-center ${isDark ? 'bg-red-600/20' : 'bg-red-100'}`}>
                                            <XCircle className="w-6 h-6 text-red-600" />
                                        </div>
                                    </div>
                                </div>
                            </motion.div>

                            {/* Category Chart + Table */}
                            <div className="grid grid-cols-3 gap-6">
                                {/* Category Breakdown */}
                                {categoryData.length > 0 && (
                                    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className={`col-span-1 rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>By Category</h3>
                                        <div className="h-48">
                                            <ResponsiveContainer width="100%" height="100%">
                                                <PieChart>
                                                    <Pie data={categoryData} dataKey="value" cx="50%" cy="50%" outerRadius={70} innerRadius={45}>
                                                        {categoryData.map((entry, i) => <Cell key={i} fill={entry.color} />)}
                                                    </Pie>
                                                    <Tooltip formatter={(v: number) => `₹${v.toLocaleString('en-IN')}`} />
                                                </PieChart>
                                            </ResponsiveContainer>
                                        </div>
                                        <div className="mt-3 space-y-1.5">
                                            {categoryData.slice(0, 5).map((cat, i) => (
                                                <div key={i} className="flex items-center justify-between text-sm">
                                                    <div className="flex items-center gap-2">
                                                        <div className="w-2.5 h-2.5 rounded-full" style={{ background: cat.color }}></div>
                                                        <span className={isDark ? 'text-gray-300' : 'text-gray-600'}>{cat.name}</span>
                                                    </div>
                                                    <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{formatINR(cat.value)}</span>
                                                </div>
                                            ))}
                                        </div>
                                    </motion.div>
                                )}

                                {/* Table */}
                                <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`${categoryData.length > 0 ? 'col-span-2' : 'col-span-3'} rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                    {/* Filters */}
                                    <div className={`p-4 border-b flex items-center gap-4 ${isDark ? 'border-[#2d3136]' : ''}`}>
                                        <div className="relative flex-1 max-w-md">
                                            <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                            <Input placeholder="Search expenses..." value={search} onChange={(e) => setSearch(e.target.value)} className={`pl-9 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`} />
                                        </div>
                                        <Select value={statusFilter} onValueChange={setStatusFilter}>
                                            <SelectTrigger className={`w-36 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`}>
                                                <SelectValue placeholder="Status" />
                                            </SelectTrigger>
                                            <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                                <SelectItem value="all">All Status</SelectItem>
                                                <SelectItem value="pending">Pending</SelectItem>
                                                <SelectItem value="approved">Approved</SelectItem>
                                                <SelectItem value="rejected">Rejected</SelectItem>
                                            </SelectContent>
                                        </Select>
                                        <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                                            <SelectTrigger className={`w-40 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`}>
                                                <SelectValue placeholder="Category" />
                                            </SelectTrigger>
                                            <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                                <SelectItem value="all">All Categories</SelectItem>
                                                {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                            </SelectContent>
                                        </Select>
                                    </div>

                                    {loading ? (
                                        <div className="p-8 text-center"><div className="animate-spin rounded-full h-8 w-8 border-2 border-orange-600 border-t-transparent mx-auto"></div></div>
                                    ) : filteredExpenses.length > 0 ? (
                                        <Table>
                                            <TableHeader>
                                                <TableRow className={isDark ? 'border-[#2d3136]' : ''}>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Date</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Description</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Category</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Vendor</TableHead>
                                                    <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                                    <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Amount</TableHead>
                                                    <TableHead className={`w-32 ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                                </TableRow>
                                            </TableHeader>
                                            <TableBody>
                                                {filteredExpenses.map((e) => {
                                                    const statusConfig = getStatusConfig(e.status);
                                                    return (
                                                        <TableRow key={e.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                            <TableCell className={isDark ? 'text-gray-400' : ''}>{formatDate(e.date)}</TableCell>
                                                            <TableCell className={`font-medium ${isDark ? 'text-white' : ''}`}>{e.description}</TableCell>
                                                            <TableCell>
                                                                {e.category ? (
                                                                    <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''} style={{ borderColor: e.category.color }}>
                                                                        {e.category.name}
                                                                    </Badge>
                                                                ) : <span className={isDark ? 'text-gray-500' : 'text-gray-400'}>-</span>}
                                                            </TableCell>
                                                            <TableCell className={isDark ? 'text-gray-300' : ''}>{e.vendor || '-'}</TableCell>
                                                            <TableCell>
                                                                <Badge className={statusConfig.color}>{statusConfig.text}</Badge>
                                                            </TableCell>
                                                            <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : ''}`}>{formatINR(e.totalAmount)}</TableCell>
                                                            <TableCell>
                                                                <div className="flex items-center gap-1">
                                                                    {e.status === 'Pending' && !employee && (
                                                                        <>
                                                                            <Button variant="ghost" size="sm" onClick={() => handleApprove(e.id)} className="text-green-500 hover:bg-green-500/10 h-8 w-8 p-0">
                                                                                <CheckCircle2 className="w-4 h-4" />
                                                                            </Button>
                                                                            <Button variant="ghost" size="sm" onClick={() => handleReject(e.id)} className="text-red-500 hover:bg-red-500/10 h-8 w-8 p-0">
                                                                                <XCircle className="w-4 h-4" />
                                                                            </Button>
                                                                        </>
                                                                    )}
                                                                    <Button variant="ghost" size="sm" onClick={() => handleEditExpense(e)} className={`h-8 w-8 p-0 ${isDark ? 'hover:bg-[#2d3136]' : ''}`}>
                                                                        <Edit className="w-4 h-4" />
                                                                    </Button>
                                                                    <Button variant="ghost" size="sm" onClick={() => handleDelete(e.id)} className="text-red-500 hover:bg-red-500/10 h-8 w-8 p-0">
                                                                        <Trash2 className="w-4 h-4" />
                                                                    </Button>
                                                                </div>
                                                            </TableCell>
                                                        </TableRow>
                                                    );
                                                })}
                                            </TableBody>
                                        </Table>
                                    ) : (
                                        <div className="p-12 text-center">
                                            <Receipt className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                            <p className={`font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>No expenses found</p>
                                            <Button onClick={() => setShowExpenseModal(true)} size="sm" className="mt-3 bg-orange-600 hover:bg-orange-700">
                                                <Plus className="w-4 h-4 mr-1.5" />Add Expense
                                            </Button>
                                        </div>
                                    )}
                                </motion.div>
                            </div>
                        </div>
                    )}
                </main>
            </div>
            <ChatWidget />

            {/* New/Edit Expense Modal */}
            <Dialog open={showExpenseModal} onOpenChange={setShowExpenseModal}>
                <DialogContent className={`max-w-lg max-h-[90vh] overflow-y-auto ${isDark ? 'bg-[#232629] border-[#2d3136] text-white' : ''}`}>
                    <DialogHeader>
                        <DialogTitle>{editingExpense ? 'Edit Expense' : 'New Expense'}</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Description *</Label>
                            <Input
                                placeholder="What was this expense for?"
                                value={expenseForm.description}
                                onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Amount *</Label>
                                <Input
                                    type="number"
                                    placeholder="0.00"
                                    value={expenseForm.amount}
                                    onChange={(e) => setExpenseForm({ ...expenseForm, amount: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>GST Amount</Label>
                                <Input
                                    type="number"
                                    placeholder="0.00"
                                    value={expenseForm.gstAmount}
                                    onChange={(e) => setExpenseForm({ ...expenseForm, gstAmount: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Date</Label>
                                <Input
                                    type="date"
                                    value={expenseForm.date}
                                    onChange={(e) => setExpenseForm({ ...expenseForm, date: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Category</Label>
                                <Select value={expenseForm.categoryId} onValueChange={(v) => setExpenseForm({ ...expenseForm, categoryId: v })}>
                                    <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                        <SelectValue placeholder="Select category" />
                                    </SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                        {categories.map(c => <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>)}
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Vendor/Paid To</Label>
                            <Input
                                placeholder="Vendor name"
                                value={expenseForm.vendor}
                                onChange={(e) => setExpenseForm({ ...expenseForm, vendor: e.target.value })}
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>
                        <div className="grid grid-cols-2 gap-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Invoice #</Label>
                                <Input
                                    placeholder="Invoice number"
                                    value={expenseForm.invoiceNumber}
                                    onChange={(e) => setExpenseForm({ ...expenseForm, invoiceNumber: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Payment Method</Label>
                                <Select value={expenseForm.paymentMethod} onValueChange={(v) => setExpenseForm({ ...expenseForm, paymentMethod: v })}>
                                    <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}>
                                        <SelectValue placeholder="Select" />
                                    </SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                        <SelectItem value="cash">Cash</SelectItem>
                                        <SelectItem value="card">Card</SelectItem>
                                        <SelectItem value="upi" disabled>UPI</SelectItem>
                                        <SelectItem value="bank_transfer" disabled>Bank Transfer</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowExpenseModal(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button onClick={handleSubmitExpense} className="bg-orange-600 hover:bg-orange-700">
                            {editingExpense ? 'Update' : 'Create'} Expense
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Category Modal */}
            <Dialog open={showCategoryModal} onOpenChange={setShowCategoryModal}>
                <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136] text-white' : ''}`}>
                    <DialogHeader>
                        <DialogTitle>Expense Categories</DialogTitle>
                    </DialogHeader>
                    <div className="py-4">
                        {/* Existing categories */}
                        <div className="space-y-2 mb-4 max-h-[300px] overflow-y-auto pr-2">
                            {categories.map(c => (
                                <div key={c.id} className={`flex items-center justify-between p-3 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                                    <div className="flex items-center gap-3">
                                        <div className="w-3 h-3 rounded-full" style={{ background: c.color || '#3b82f6' }}></div>
                                        <span className={isDark ? 'text-white' : ''}>{c.name}</span>
                                    </div>
                                    <Badge variant="outline" className={isDark ? 'border-[#3d4148]' : ''}>{c._count?.expenses || 0}</Badge>
                                </div>
                            ))}
                        </div>
                        {/* New category form */}
                        <div className={`p-4 rounded-lg border ${isDark ? 'border-[#3d4148] bg-[#2d3136]' : 'border-gray-200 bg-gray-50'}`}>
                            <p className={`text-sm font-medium mb-3 ${isDark ? 'text-gray-300' : 'text-gray-600'}`}>Add New Category</p>
                            <div className="space-y-3">
                                <Input
                                    placeholder="Category name"
                                    value={categoryForm.name}
                                    onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
                                    className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}
                                />
                                <div className="flex gap-3">
                                    <Input
                                        type="color"
                                        value={categoryForm.color}
                                        onChange={(e) => setCategoryForm({ ...categoryForm, color: e.target.value })}
                                        className="w-14 h-10 p-1"
                                    />
                                    <Button onClick={handleCreateCategory} className="flex-1 bg-orange-600 hover:bg-orange-700">
                                        <Plus className="w-4 h-4 mr-1.5" />Add Category
                                    </Button>
                                </div>
                            </div>
                        </div>
                    </div>
                </DialogContent>
            </Dialog>
        </div>
    );
}


