'use client';

import React, { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { budgetApi } from '@/lib/api-client';
import api from '@/lib/api';
import { useToast } from '@/components/ui/use-toast';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import {
    ArrowLeft, Plus, Trash2, Loader2, Save, Wallet, AlertCircle
} from 'lucide-react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { cn } from '@/lib/utils';

interface ExpenseCategory {
    id: string;
    name: string;
    description?: string;
}

interface BudgetItem {
    categoryId: string;
    categoryName: string;
    budgetedAmount: string;
    notes: string;
}

export default function NewBudgetPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();

    const [submitting, setSubmitting] = useState(false);
    const [categories, setCategories] = useState<ExpenseCategory[]>([]);
    const [categoriesLoading, setCategoriesLoading] = useState(true);

    const [formData, setFormData] = useState({
        name: '',
        fiscalYear: new Date().getFullYear(),
        description: '',
        startDate: '',
        endDate: '',
    });
    const [items, setItems] = useState<BudgetItem[]>([
        { categoryId: '', categoryName: '', budgetedAmount: '', notes: '' }
    ]);

    const currentYear = new Date().getFullYear();
    const yearOptions = Array.from({ length: 5 }, (_, i) => currentYear + i);

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    // Fetch expense categories on mount
    useEffect(() => {
        const fetchCategories = async () => {
            if (!activeCompany) return;
            setCategoriesLoading(true);
            try {
                const res = await api.get('/v1/companies/expense-category');
                // Handle different response structures and ensure result is an array
                const data = res.data?.data || res.data?.categories || res.data;
                setCategories(Array.isArray(data) ? data : []);
            } catch (err) {
                console.error('Failed to fetch expense categories:', err);
                toast({
                    title: 'Warning',
                    description: 'Could not load expense categories. You may need to create categories first.',
                    variant: 'destructive'
                });
            } finally {
                setCategoriesLoading(false);
            }
        };

        if (user && activeCompany) {
            fetchCategories();
        }
    }, [user, activeCompany, toast]);

    const handleAddItem = () => {
        setItems([...items, { categoryId: '', categoryName: '', budgetedAmount: '', notes: '' }]);
    };

    const handleRemoveItem = (index: number) => {
        if (items.length === 1) return;
        setItems(items.filter((_, i) => i !== index));
    };

    const handleCategoryChange = (index: number, categoryId: string) => {
        const category = categories.find(c => c.id === categoryId);
        const updated = [...items];
        updated[index] = {
            ...updated[index],
            categoryId: categoryId,
            categoryName: category?.name || ''
        };
        setItems(updated);
    };

    const handleItemChange = (index: number, field: 'budgetedAmount' | 'notes', value: string) => {
        const updated = [...items];
        updated[index][field] = value;
        setItems(updated);
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();

        if (!formData.name.trim()) {
            toast({ title: 'Error', description: 'Budget name is required', variant: 'destructive' });
            return;
        }

        if (!formData.startDate || !formData.endDate) {
            toast({ title: 'Error', description: 'Start date and end date are required', variant: 'destructive' });
            return;
        }

        const validItems = items.filter(item => item.categoryId && item.budgetedAmount);
        if (validItems.length === 0) {
            toast({ title: 'Error', description: 'At least one budget category with amount is required', variant: 'destructive' });
            return;
        }

        // Check for duplicate categories
        const categoryIds = validItems.map(i => i.categoryId);
        const hasDuplicates = categoryIds.length !== new Set(categoryIds).size;
        if (hasDuplicates) {
            toast({ title: 'Error', description: 'Each category can only be added once per budget', variant: 'destructive' });
            return;
        }

        setSubmitting(true);
        try {
            const payload = {
                ...formData,
                items: validItems.map(item => ({
                    categoryType: 'expense_category',
                    categoryId: item.categoryId,
                    categoryName: item.categoryName,
                    budgetedAmount: parseFloat(item.budgetedAmount) || 0,
                    notes: item.notes || undefined,
                })),
            };

            await budgetApi.create(payload);
            toast({ title: 'Success', description: 'Budget created successfully' });
            router.push('/budgets');
        } catch (err: any) {
            console.error('Failed to create budget:', err);
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to create budget',
                variant: 'destructive'
            });
        } finally {
            setSubmitting(false);
        }
    };

    const totalBudgeted = items.reduce((sum, item) => sum + (parseFloat(item.budgetedAmount) || 0), 0);

    const formatAmount = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0,
        }).format(amount);
    };

    // Get available categories (exclude already selected ones)
    const getAvailableCategories = (currentCategoryId: string) => {
        const usedCategoryIds = items.map(i => i.categoryId).filter(id => id !== currentCategoryId);
        return categories.filter(c => !usedCategoryIds.includes(c.id));
    };

    if (authLoading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Link href="/budgets">
                            <Button variant="ghost" size="sm" className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                                <ArrowLeft className="w-4 h-4 mr-1.5" />Back
                            </Button>
                        </Link>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>New Budget</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-6">
                        {/* Budget Details Card */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                            className={cn("p-6 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="flex items-center gap-3 mb-6">
                                <div className={cn("p-3 rounded-lg", isDark ? "bg-blue-900/30" : "bg-blue-100")}>
                                    <Wallet className="text-blue-500" size={20} />
                                </div>
                                <div>
                                    <h2 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>Budget Details</h2>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Enter the basic information for your budget</p>
                                </div>
                            </div>

                            <div className="grid grid-cols-2 gap-4">
                                <div className="col-span-2">
                                    <Label className={isDark ? 'text-gray-300' : ''}>Budget Name *</Label>
                                    <Input
                                        value={formData.name}
                                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                                        placeholder="e.g., Annual Operating Budget 2025"
                                        className={cn("mt-1.5", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "")}
                                    />
                                </div>

                                <div>
                                    <Label className={isDark ? 'text-gray-300' : ''}>Fiscal Year</Label>
                                    <Select value={String(formData.fiscalYear)} onValueChange={(val) => setFormData({ ...formData, fiscalYear: parseInt(val) })}>
                                        <SelectTrigger className={cn("mt-1.5", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "")}>
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {yearOptions.map(year => (
                                                <SelectItem key={year} value={String(year)}>FY {year}</SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                </div>

                                <div>
                                    <Label className={isDark ? 'text-gray-300' : ''}>Start Date *</Label>
                                    <Input
                                        type="date"
                                        value={formData.startDate}
                                        onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                                        className={cn("mt-1.5", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "")}
                                    />
                                </div>

                                <div>
                                    <Label className={isDark ? 'text-gray-300' : ''}>End Date *</Label>
                                    <Input
                                        type="date"
                                        value={formData.endDate}
                                        onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                                        className={cn("mt-1.5", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "")}
                                    />
                                </div>

                                <div className="col-span-2">
                                    <Label className={isDark ? 'text-gray-300' : ''}>Description</Label>
                                    <Textarea
                                        value={formData.description}
                                        onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                                        placeholder="Optional description for this budget"
                                        rows={2}
                                        className={cn("mt-1.5", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "")}
                                    />
                                </div>
                            </div>
                        </motion.div>

                        {/* Budget Items Card */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }}
                            className={cn("p-6 rounded-xl border", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}>
                            <div className="flex items-center justify-between mb-6">
                                <div>
                                    <h3 className={cn("text-lg font-semibold", isDark ? "text-white" : "text-gray-900")}>Budget Categories</h3>
                                    <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                        Select expense categories and set budgeted amounts
                                    </p>
                                </div>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleAddItem}
                                    disabled={items.length >= categories.length}
                                    className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]' : ''}
                                >
                                    <Plus className="w-4 h-4 mr-1.5" />Add Category
                                </Button>
                            </div>

                            {/* Warning if no categories */}
                            {!categoriesLoading && categories.length === 0 && (
                                <div className={cn("p-4 rounded-lg border mb-4 flex items-start gap-3",
                                    isDark ? "bg-amber-900/20 border-amber-700" : "bg-amber-50 border-amber-200")}>
                                    <AlertCircle className="text-amber-500 mt-0.5" size={18} />
                                    <div>
                                        <p className={cn("font-medium", isDark ? "text-amber-300" : "text-amber-800")}>
                                            No Expense Categories Found
                                        </p>
                                        <p className={cn("text-sm mt-1", isDark ? "text-amber-400" : "text-amber-700")}>
                                            Please create expense categories first before creating a budget.
                                            <Link href="/expenses" className="underline ml-1">Go to Expenses</Link>
                                        </p>
                                    </div>
                                </div>
                            )}

                            <div className="space-y-3">
                                {items.map((item, index) => (
                                    <div key={index} className={cn("p-4 rounded-lg border", isDark ? "bg-[#1a1d21] border-[#2d3136]" : "bg-gray-50 border-gray-200")}>
                                        <div className="flex gap-3 items-start">
                                            <div className="flex-1">
                                                <Label className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>Category *</Label>
                                                <Select
                                                    value={item.categoryId}
                                                    onValueChange={(val) => handleCategoryChange(index, val)}
                                                    disabled={categoriesLoading || categories.length === 0}
                                                >
                                                    <SelectTrigger className={cn("mt-1", isDark ? "bg-[#232629] border-[#2d3136]" : "")}>
                                                        <SelectValue placeholder={categoriesLoading ? "Loading..." : "Select category"} />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        {getAvailableCategories(item.categoryId).map(cat => (
                                                            <SelectItem key={cat.id} value={cat.id}>
                                                                {cat.name}
                                                            </SelectItem>
                                                        ))}
                                                    </SelectContent>
                                                </Select>
                                            </div>
                                            <div className="w-40">
                                                <Label className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>Amount (₹) *</Label>
                                                <Input
                                                    type="number"
                                                    value={item.budgetedAmount}
                                                    onChange={(e) => handleItemChange(index, 'budgetedAmount', e.target.value)}
                                                    placeholder="0"
                                                    className={cn("mt-1", isDark ? "bg-[#232629] border-[#2d3136]" : "")}
                                                />
                                            </div>
                                            <div className="flex-1">
                                                <Label className={cn("text-xs", isDark ? "text-gray-400" : "text-gray-500")}>Notes</Label>
                                                <Input
                                                    value={item.notes}
                                                    onChange={(e) => handleItemChange(index, 'notes', e.target.value)}
                                                    placeholder="Optional notes"
                                                    className={cn("mt-1", isDark ? "bg-[#232629] border-[#2d3136]" : "")}
                                                />
                                            </div>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="sm"
                                                onClick={() => handleRemoveItem(index)}
                                                disabled={items.length === 1}
                                                className="mt-5"
                                            >
                                                <Trash2 className="w-4 h-4 text-red-500" />
                                            </Button>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            {/* Total */}
                            <div className={cn("mt-4 pt-4 border-t flex items-center justify-between", isDark ? "border-[#2d3136]" : "border-gray-200")}>
                                <span className={cn("text-sm font-medium", isDark ? "text-gray-300" : "text-gray-600")}>Total Budgeted Amount</span>
                                <span className={cn("text-xl font-bold", isDark ? "text-white" : "text-gray-900")}>{formatAmount(totalBudgeted)}</span>
                            </div>
                        </motion.div>

                        {/* Actions */}
                        <div className="flex items-center justify-end gap-3">
                            <Link href="/budgets">
                                <Button type="button" variant="outline" className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]' : ''}>
                                    Cancel
                                </Button>
                            </Link>
                            <Button type="submit" disabled={submitting || categories.length === 0}>
                                {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                                Create Budget
                            </Button>
                        </div>
                    </form>
                </main>
            </div>
        </div>
    );
}
