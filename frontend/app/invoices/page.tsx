'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { usePermissions } from '@/hooks/usePermissions';
import CanDisable from '@/components/CanDisable';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from '@/components/ai-chat/ChatWidget';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchInvoices, deleteInvoice, setFilters } from '@/store/slices/invoiceSlice';
import { useToast } from '@/components/ui/use-toast';
import {
  Plus, FileText, Eye, Download, Send, Trash2, Edit, Search, RefreshCw,
  IndianRupee, Clock, CheckCircle2, AlertCircle, MoreHorizontal, Bell,
  ArrowUpDown, ArrowUp, ArrowDown, ChevronLeft, ChevronRight, Import, Printer
} from 'lucide-react';
import { ShareInvoiceModal } from '@/components/invoices/ShareInvoiceModal';
import { format } from 'date-fns';
import { sendInvoice, downloadInvoice } from '@/store/slices/invoiceSlice';
import { motion } from 'framer-motion';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger, DropdownMenuSeparator } from '@/components/ui/dropdown-menu';
import { LimitWarning } from '@/components/LimitWarning';
import { reminderApi } from '@/lib/api-client';
import { cn } from '@/lib/utils';

// Helper to calculate status dynamically
const getInvoiceStatus = (invoice: any) => {
  if (!invoice) return 'Draft';
  let status = invoice.status || 'Draft';
  if (status && /^[a-z]/.test(status)) {
    status = status.charAt(0).toUpperCase() + status.slice(1);
  }
  if (status === 'Paid' || status === 'PartiallyPaid') return status;
  if (invoice.paidAmount > 0 && invoice.paidAmount < invoice.totalAmount) return 'PartiallyPaid';
  if ((status === 'Unpaid' || status === 'Sent') && invoice.dueDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const due = new Date(invoice.dueDate);
    due.setHours(0, 0, 0, 0);
    if (due < today) return 'Overdue';
  }
  return status;
};

// Status tabs configuration
const statusTabs = [
  { value: 'all', label: 'All Invoices' },
  { value: 'Draft', label: 'Draft' },
  { value: 'Sent', label: 'Sent' },
  { value: 'Unpaid', label: 'Unpaid' },
  { value: 'Paid', label: 'Paid' },
  { value: 'Overdue', label: 'Overdue' },
];

type SortField = 'invoiceNumber' | 'customer' | 'issueDate' | 'dueDate' | 'totalAmount' | 'balance' | 'status';
type SortDirection = 'asc' | 'desc';

export default function InvoicesPage() {
  const { user, employee, activeCompany, loading: authLoading } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const { can } = usePermissions();
  const router = useRouter();
  const { toast } = useToast();

  const dispatch = useAppDispatch();
  const invoices = useAppSelector((state) => state.invoices.invoices);
  const loading = useAppSelector((state) => state.invoices.loading);
  const filters = useAppSelector((state) => state.invoices.filters);

  const [searchInput, setSearchInput] = useState("");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [sendingInvoiceId, setSendingInvoiceId] = useState<string | null>(null);
  const [sortField, setSortField] = useState<SortField>('issueDate');
  const [sortDirection, setSortDirection] = useState<SortDirection>('desc');
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedInvoices, setSelectedInvoices] = useState<Set<string>>(new Set());
  const [bulkActionLoading, setBulkActionLoading] = useState(false);
  const [sharingInvoice, setSharingInvoice] = useState<any>(null);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const itemsPerPage = 15;

  useEffect(() => {
    if (!authLoading && !user && !employee) router.push("/login");
  }, [authLoading, user, employee]);

  useEffect(() => {
    if ((user || employee) && activeCompany) {
      if (employee && !can("invoice", "view")) {
        toast({ title: "Access Denied", description: "You do not have permission to view invoices.", variant: "destructive" });
        router.push("/employee/dashboard");
        return;
      }
      dispatch(fetchInvoices({}));
    }
  }, [user, employee, activeCompany]);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await dispatch(fetchInvoices({ force: true })).unwrap();
      toast({ title: "Refreshed", description: "Invoice list updated!" });
    } catch (error: any) {
      toast({ title: "Error", description: error || "Failed to refresh", variant: "destructive" });
    } finally {
      setIsRefreshing(false);
    }
  };

  const handleSearch = (value: string) => {
    setSearchInput(value);
    dispatch(setFilters({ search: value }));
    setCurrentPage(1);
  };

  const handleStatusFilter = (value: string) => {
    dispatch(setFilters({ status: value }));
    setCurrentPage(1);
  };

  const handleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDirection(sortDirection === 'asc' ? 'desc' : 'asc');
    } else {
      setSortField(field);
      setSortDirection('desc');
    }
  };

  const handleDelete = async (id: string) => {
    // Use setTimeout to allow dropdown to close before showing confirm
    setTimeout(async () => {
      if (!window.confirm("Delete this invoice?")) return;
      try {
        await dispatch(deleteInvoice(id)).unwrap();
        toast({ title: "Deleted", description: "Invoice deleted!" });
      } catch (error: any) {
        toast({ title: "Error", description: error || "Failed", variant: "destructive" });
      }
    }, 100);
  };

  const handleOpenShare = (invoice: any) => {
    setSharingInvoice(invoice);
    setShareModalOpen(true);
  };

  const handleDownload = async (id: string) => {
    try { await dispatch(downloadInvoice(id)).unwrap(); }
    catch (error: any) { toast({ title: "Error", description: "Failed to download", variant: "destructive" }); }
  };

  const handleSendReminder = async (id: string) => {
    try {
      await reminderApi.remindInvoice(id, { channel: 'call' });
      toast({ title: "Reminder Sent", description: "Payment reminder sent to customer!" });
    } catch (error: any) {
      toast({ title: "Error", description: error?.response?.data?.message || "Failed to send reminder", variant: "destructive" });
    }
  };

  // Bulk selection handlers
  const toggleSelectAll = () => {
    if (selectedInvoices.size === paginatedInvoices.length) {
      setSelectedInvoices(new Set());
    } else {
      setSelectedInvoices(new Set(paginatedInvoices.map(inv => inv.id)));
    }
  };

  const toggleSelectInvoice = (id: string) => {
    const newSelected = new Set(selectedInvoices);
    if (newSelected.has(id)) {
      newSelected.delete(id);
    } else {
      newSelected.add(id);
    }
    setSelectedInvoices(newSelected);
  };

  const handleBulkReminder = async () => {
    if (selectedInvoices.size === 0) return;
    setBulkActionLoading(true);
    let sent = 0;
    try {
      for (const id of selectedInvoices) {
        const inv = invoices.find(i => i.id === id);
        const status = getInvoiceStatus(inv);
        if (['Unpaid', 'Overdue', 'Sent'].includes(status)) {
          await reminderApi.remindInvoice(id, { channel: 'call' });
          sent++;
        }
      }
      toast({ title: "Reminders Sent", description: `Sent ${sent} reminders successfully!` });
      setSelectedInvoices(new Set());
    } catch (error: any) {
      toast({ title: "Error", description: error?.response?.data?.message || "Failed to send reminders", variant: "destructive" });
    } finally {
      setBulkActionLoading(false);
    }
  };

  const handleBulkDelete = async () => {
    if (selectedInvoices.size === 0) return;
    if (!confirm(`Delete ${selectedInvoices.size} invoice(s)?`)) return;
    setBulkActionLoading(true);
    try {
      for (const id of selectedInvoices) {
        await dispatch(deleteInvoice(id)).unwrap();
      }
      toast({ title: "Deleted", description: `${selectedInvoices.size} invoices deleted!` });
      setSelectedInvoices(new Set());
    } catch (error: any) {
      toast({ title: "Error", description: error?.message || "Failed to delete", variant: "destructive" });
    } finally {
      setBulkActionLoading(false);
    }
  };

  // Filter and sort invoices
  const filteredAndSortedInvoices = useMemo(() => {
    let list = Array.isArray(invoices) ? invoices.filter(inv => inv && typeof inv === "object") : [];

    // Apply search filter
    if (filters.search) {
      const q = filters.search.toLowerCase();
      list = list.filter(inv =>
        inv.invoiceNumber?.toLowerCase().includes(q) ||
        inv.customer?.name?.toLowerCase().includes(q)
      );
    }

    // Apply status filter
    if (filters.status !== "all") {
      list = list.filter(inv => getInvoiceStatus(inv) === filters.status);
    }

    // Apply sorting
    list = [...list].sort((a, b) => {
      let aVal: any, bVal: any;
      switch (sortField) {
        case 'invoiceNumber':
          aVal = a.invoiceNumber || '';
          bVal = b.invoiceNumber || '';
          break;
        case 'customer':
          aVal = a.customer?.name || '';
          bVal = b.customer?.name || '';
          break;
        case 'issueDate':
          aVal = new Date(a.issueDate || 0).getTime();
          bVal = new Date(b.issueDate || 0).getTime();
          break;
        case 'dueDate':
          aVal = new Date(a.dueDate || 0).getTime();
          bVal = new Date(b.dueDate || 0).getTime();
          break;
        case 'totalAmount':
          aVal = Number(a.totalAmount) || 0;
          bVal = Number(b.totalAmount) || 0;
          break;
        case 'balance':
          aVal = (Number(a.totalAmount) || 0) - (Number(a.paidAmount) || 0);
          bVal = (Number(b.totalAmount) || 0) - (Number(b.paidAmount) || 0);
          break;
        case 'status':
          aVal = getInvoiceStatus(a);
          bVal = getInvoiceStatus(b);
          break;
        default:
          return 0;
      }
      if (aVal < bVal) return sortDirection === 'asc' ? -1 : 1;
      if (aVal > bVal) return sortDirection === 'asc' ? 1 : -1;
      return 0;
    });

    return list;
  }, [invoices, filters, sortField, sortDirection]);

  // Pagination
  const totalPages = Math.ceil(filteredAndSortedInvoices.length / itemsPerPage);
  const paginatedInvoices = filteredAndSortedInvoices.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  // Stats by status
  const stats = useMemo(() => {
    const list = Array.isArray(invoices) ? invoices.filter(inv => inv && typeof inv === "object") : [];
    return {
      all: list.length,
      Draft: list.filter(i => getInvoiceStatus(i) === "Draft").length,
      Sent: list.filter(i => getInvoiceStatus(i) === "Sent").length,
      Unpaid: list.filter(i => getInvoiceStatus(i) === "Unpaid").length,
      Paid: list.filter(i => getInvoiceStatus(i) === "Paid").length,
      Overdue: list.filter(i => getInvoiceStatus(i) === "Overdue").length,
      totalAmount: list.reduce((sum, i) => sum + (Number(i.totalAmount) || 0), 0),
      paidAmount: list.reduce((sum, i) => sum + (Number(i.paidAmount) || 0), 0),
      unpaidAmount: list.reduce((sum, i) => sum + ((Number(i.totalAmount) || 0) - (Number(i.paidAmount) || 0)), 0),
    };
  }, [invoices]);

  const formatAmount = (amount: number) => {
    if (amount >= 10000000) return `₹${(amount / 10000000).toFixed(2)} Cr`;
    if (amount >= 100000) return `₹${(amount / 100000).toFixed(2)} L`;
    return `₹${amount.toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
  };

  const getStatusConfig = (status: string) => {
    const configs: Record<string, { bg: string; text: string; icon: any }> = {
      'Paid': { bg: 'bg-emerald-100 dark:bg-emerald-500/20', text: 'text-emerald-700 dark:text-emerald-400', icon: CheckCircle2 },
      'Unpaid': { bg: 'bg-amber-100 dark:bg-amber-500/20', text: 'text-amber-700 dark:text-amber-400', icon: Clock },
      'Overdue': { bg: 'bg-red-100 dark:bg-red-500/20', text: 'text-red-700 dark:text-red-400', icon: AlertCircle },
      'Draft': { bg: 'bg-gray-100 dark:bg-gray-500/20', text: 'text-gray-700 dark:text-gray-400', icon: FileText },
      'Sent': { bg: 'bg-blue-100 dark:bg-blue-500/20', text: 'text-blue-700 dark:text-blue-400', icon: Send },
    };
    return configs[status] || configs['Draft'];
  };

  const SortableHeader = ({ field, children }: { field: SortField; children: React.ReactNode }) => (
    <TableHead
      className={cn(
        "font-semibold cursor-pointer select-none transition-colors hover:bg-gray-50 dark:hover:bg-[#2d3136]",
        isDark ? 'text-gray-400' : 'text-gray-600'
      )}
      onClick={() => handleSort(field)}
    >
      <div className="flex items-center gap-1">
        {children}
        {sortField === field ? (
          sortDirection === 'asc' ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />
        ) : (
          <ArrowUpDown className="w-3 h-3 opacity-40" />
        )}
      </div>
    </TableHead>
  );

  if (authLoading || loading) return (
    <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <div className="text-center">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-blue-600 border-t-transparent mx-auto"></div>
        <p className={`mt-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Loading invoices...</p>
      </div>
    </div>
  );

  if (!user && !employee) return null;

  return (
    <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
      <Sidebar />
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Header */}
        <header className={cn(
          "h-14 px-6 flex items-center justify-between border-b",
          isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
        )}>
          <div className="flex items-center gap-4">
            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Invoices</h1>
          </div>
          <div className="flex items-center gap-3">
            <Button onClick={handleRefresh} disabled={isRefreshing} variant="ghost" size="sm" className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
              <RefreshCw className={`h-4 w-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <Button variant="ghost" size="sm" onClick={() => router.push('/import?type=invoices')} className={`h-8 gap-2 ${isDark ? 'text-gray-400 hover:text-white hover:bg-[#2d3136]' : ''}`}>
              <Import className="w-4 h-4" /> Import
            </Button>
            <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
            <ThemeToggle />
            <CompanySwitcher />
            <CanDisable resource="invoice" action="create">
              {(disabled) => (
                <Button onClick={() => router.push('/invoices/new')} disabled={disabled} className="bg-blue-600 hover:bg-blue-700">
                  <Plus className="h-4 w-4 mr-2" /> New Invoice
                </Button>
              )}
            </CanDisable>
          </div>
        </header>

        <main className="flex-1 overflow-y-auto p-6">
          {!activeCompany ? (
            <div className="flex items-center justify-center h-full">
              <div className="text-center">
                <FileText className={`w-12 h-12 mx-auto mb-4 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                <p className={isDark ? 'text-gray-400' : 'text-gray-500'}>Select a company first</p>
              </div>
            </div>
          ) : (
            <div className="space-y-4 max-w-7xl mx-auto">
              {/* Limit Warning */}
              <LimitWarning resource="invoices" />

              {/* Stats Summary Bar */}
              <div className={cn(
                "flex items-center justify-between p-4 rounded-xl border",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
              )}>
                <div className="flex items-center gap-8">
                  <div>
                    <p className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Outstanding</p>
                    <p className={`text-xl font-bold text-amber-600`}>{formatAmount(stats.unpaidAmount)}</p>
                  </div>
                  <div className={`h-10 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                  <div>
                    <p className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Paid</p>
                    <p className={`text-xl font-bold text-emerald-600`}>{formatAmount(stats.paidAmount)}</p>
                  </div>
                  <div className={`h-10 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                  <div>
                    <p className={`text-xs font-medium ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Overdue</p>
                    <p className={`text-xl font-bold text-red-600`}>{stats.Overdue}</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {/* Search */}
                  <div className="relative">
                    <Search className={`absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                    <Input
                      placeholder="Search invoices..."
                      value={searchInput}
                      onChange={(e) => handleSearch(e.target.value)}
                      className={cn(
                        "pl-9 w-64 h-9",
                        isDark ? 'bg-[#1a1d21] border-[#3d4148] text-white placeholder:text-gray-500' : ''
                      )}
                    />
                  </div>
                </div>
              </div>

              {/* Tab-style Status Filters */}
              <div className={cn(
                "flex items-center gap-1 p-1 rounded-lg",
                isDark ? 'bg-[#232629]' : 'bg-gray-100'
              )}>
                {statusTabs.map((tab) => {
                  const count = tab.value === 'all' ? stats.all : stats[tab.value as keyof typeof stats] as number;
                  const isActive = filters.status === tab.value;
                  return (
                    <button
                      key={tab.value}
                      onClick={() => handleStatusFilter(tab.value)}
                      className={cn(
                        "flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-all",
                        isActive
                          ? isDark
                            ? 'bg-[#1a1d21] text-white shadow-sm'
                            : 'bg-white text-gray-900 shadow-sm'
                          : isDark
                            ? 'text-gray-400 hover:text-gray-300'
                            : 'text-gray-600 hover:text-gray-900'
                      )}
                    >
                      {tab.label}
                      <span className={cn(
                        "px-1.5 py-0.5 rounded text-xs font-semibold",
                        isActive
                          ? tab.value === 'Overdue'
                            ? 'bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400'
                            : tab.value === 'Paid'
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-400'
                              : 'bg-blue-100 text-blue-700 dark:bg-blue-500/20 dark:text-blue-400'
                          : isDark ? 'bg-[#2d3136] text-gray-400' : 'bg-gray-200 text-gray-500'
                      )}>
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Bulk Action Toolbar */}
              {selectedInvoices.size > 0 && (
                <div className={cn(
                  "flex items-center justify-between p-3 rounded-xl border",
                  isDark ? 'bg-blue-500/10 border-blue-500/30' : 'bg-blue-50 border-blue-200'
                )}>
                  <div className="flex items-center gap-3">
                    <span className={`text-sm font-medium ${isDark ? 'text-blue-400' : 'text-blue-700'}`}>
                      {selectedInvoices.size} invoice(s) selected
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setSelectedInvoices(new Set())}
                      className={isDark ? 'border-[#3d4148]' : ''}
                    >
                      Clear
                    </Button>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={handleBulkReminder}
                      disabled={bulkActionLoading}
                      className={cn("text-amber-600", isDark ? 'border-[#3d4148]' : '')}
                    >
                      <Bell className="h-4 w-4 mr-1" />
                      Send Reminders
                    </Button>
                    {user && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={handleBulkDelete}
                        disabled={bulkActionLoading}
                        className="text-red-600 border-red-300 hover:bg-red-50"
                      >
                        <Trash2 className="h-4 w-4 mr-1" />
                        Delete
                      </Button>
                    )}
                  </div>
                </div>
              )}

              {/* Invoices Table */}
              <div className={cn(
                "rounded-xl border overflow-hidden",
                isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
              )}>
                {paginatedInvoices.length > 0 ? (
                  <>
                    <Table>
                      <TableHeader>
                        <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : 'hover:bg-transparent'}>
                          <TableHead className="w-10">
                            <input
                              type="checkbox"
                              checked={selectedInvoices.size === paginatedInvoices.length && paginatedInvoices.length > 0}
                              onChange={toggleSelectAll}
                              className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                            />
                          </TableHead>
                          <SortableHeader field="invoiceNumber">Invoice</SortableHeader>
                          <SortableHeader field="customer">Customer</SortableHeader>
                          <SortableHeader field="issueDate">Date</SortableHeader>
                          <SortableHeader field="dueDate">Due</SortableHeader>
                          <SortableHeader field="totalAmount">Amount</SortableHeader>
                          <SortableHeader field="balance">Balance</SortableHeader>
                          <SortableHeader field="status">Status</SortableHeader>
                          <TableHead className={`font-semibold text-right ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Actions</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {paginatedInvoices.map((invoice) => {
                          const status = getInvoiceStatus(invoice);
                          const config = getStatusConfig(status);
                          const StatusIcon = config.icon;
                          const daysOverdue = status === 'Overdue' && invoice.dueDate
                            ? Math.floor((new Date().getTime() - new Date(invoice.dueDate).getTime()) / (1000 * 60 * 60 * 24))
                            : 0;

                          return (
                            <TableRow
                              key={invoice.id}
                              className={cn(
                                "group cursor-pointer transition-colors",
                                isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50',
                                selectedInvoices.has(invoice.id) && (isDark ? 'bg-blue-500/10' : 'bg-blue-50')
                              )}
                              onClick={() => router.push(`/invoices/${invoice.id}`)}
                            >
                              <TableCell onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={selectedInvoices.has(invoice.id)}
                                  onChange={() => toggleSelectInvoice(invoice.id)}
                                  className="w-4 h-4 rounded border-gray-300 text-blue-600 focus:ring-blue-500"
                                />
                              </TableCell>
                              <TableCell>
                                <span className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                  {invoice.invoiceNumber}
                                </span>
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <div className={cn(
                                    "w-7 h-7 rounded-full flex items-center justify-center text-xs font-medium",
                                    isDark ? 'bg-[#3d4148] text-gray-300' : 'bg-gray-200 text-gray-600'
                                  )}>
                                    {invoice.customer?.name?.charAt(0) || '?'}
                                  </div>
                                  <span className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                    {invoice.customer?.name || 'N/A'}
                                  </span>
                                </div>
                              </TableCell>
                              <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                {invoice.issueDate ? format(new Date(invoice.issueDate), 'dd MMM yyyy') : '-'}
                              </TableCell>
                              <TableCell>
                                <div className="flex items-center gap-2">
                                  <span className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                    {invoice.dueDate ? format(new Date(invoice.dueDate), 'dd MMM') : '-'}
                                  </span>
                                  {daysOverdue > 0 && (
                                    <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-red-100 text-red-700 dark:bg-red-500/20 dark:text-red-400">
                                      {daysOverdue}d late
                                    </span>
                                  )}
                                </div>
                              </TableCell>
                              <TableCell className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                ₹{(invoice.totalAmount || 0).toLocaleString('en-IN')}
                              </TableCell>
                              <TableCell className={`font-semibold ${((invoice.totalAmount || 0) - (invoice.paidAmount || 0)) > 0 ? 'text-red-600' : 'text-emerald-600'}`}>
                                ₹{((invoice.totalAmount || 0) - (invoice.paidAmount || 0)).toLocaleString('en-IN')}
                              </TableCell>
                              <TableCell onClick={(e) => e.stopPropagation()}>
                                <Badge className={`${config.bg} ${config.text} border-0 font-medium`}>
                                  <StatusIcon className="w-3 h-3 mr-1" />
                                  {status}
                                </Badge>
                              </TableCell>
                              <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
                                {/* Hover Quick Actions */}
                                <div className="flex items-center justify-end gap-1 transition-opacity">
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className={cn("h-7 w-7 p-0", isDark ? 'hover:bg-[#3d4148]' : '')}
                                    onClick={() => router.push(`/invoices/${invoice.id}`)}
                                    title="View"
                                  >
                                    <Eye className="h-3.5 w-3.5" />
                                  </Button>
                                  {can('invoice', 'edit') && status.toLowerCase() !== 'paid' && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className={cn("h-7 w-7 p-0", isDark ? 'hover:bg-[#3d4148]' : '')}
                                      onClick={() => router.push(`/invoices/edit/${invoice.id}`)}
                                      title="Edit"
                                    >
                                      <Edit className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                  {can('invoice', 'download') && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className={cn("h-7 w-7 p-0", isDark ? 'hover:bg-[#3d4148]' : '')}
                                      onClick={() => handleDownload(invoice.id)}
                                      title="Download"
                                    >
                                      <Download className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                  {['Unpaid', 'Overdue', 'Sent'].includes(status) && (
                                    <Button
                                      variant="ghost"
                                      size="sm"
                                      className={cn("h-7 w-7 p-0 text-amber-600", isDark ? 'hover:bg-[#3d4148]' : '')}
                                      onClick={() => handleSendReminder(invoice.id)}
                                      title="Send Reminder"
                                    >
                                      <Bell className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                  {/* More menu for less common actions */}
                                  <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                      <Button variant="ghost" size="sm" className={cn("h-7 w-7 p-0", isDark ? 'hover:bg-[#3d4148]' : '')}>
                                        <MoreHorizontal className="h-3.5 w-3.5" />
                                      </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end" className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                      {can('invoice', 'send') && status.toLowerCase() !== 'paid' && (
                                        <DropdownMenuItem
                                          onClick={() => handleOpenShare(invoice)}
                                          className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                        >
                                          <Send className="w-4 h-4 mr-2" />Share Invoice
                                        </DropdownMenuItem>
                                      )}
                                      <DropdownMenuItem
                                        onClick={() => router.push(`/invoices/${invoice.id}/print?template=classic`)}
                                        className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                      >
                                        <Printer className="w-4 h-4 mr-2" />Classic Print
                                      </DropdownMenuItem>
                                      <DropdownMenuItem
                                        onClick={() => router.push(`/invoices/${invoice.id}/print?template=modern`)}
                                        className={isDark ? 'hover:bg-[#2d3136]' : ''}
                                      >
                                        <Printer className="w-4 h-4 mr-2 text-indigo-500" />Modern Print
                                      </DropdownMenuItem>
                                      {user && (
                                        <>
                                          <DropdownMenuSeparator className={isDark ? 'bg-[#3d4148]' : ''} />
                                          <DropdownMenuItem onClick={() => handleDelete(invoice.id)} className="text-red-600">
                                            <Trash2 className="w-4 h-4 mr-2" />Delete
                                          </DropdownMenuItem>
                                        </>
                                      )}
                                    </DropdownMenuContent>
                                  </DropdownMenu>
                                </div>
                              </TableCell>
                            </TableRow>
                          );
                        })}
                      </TableBody>
                    </Table>

                    {/* Pagination */}
                    {totalPages > 1 && (
                      <div className={cn(
                        "flex items-center justify-between px-4 py-3 border-t",
                        isDark ? 'border-[#2d3136]' : 'border-gray-200'
                      )}>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                          Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, filteredAndSortedInvoices.length)} of {filteredAndSortedInvoices.length}
                        </p>
                        <div className="flex items-center gap-1">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(p => Math.max(1, p - 1))}
                            disabled={currentPage === 1}
                            className={isDark ? 'border-[#3d4148]' : ''}
                          >
                            <ChevronLeft className="h-4 w-4" />
                          </Button>
                          {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                            const page = i + 1;
                            return (
                              <Button
                                key={page}
                                variant={currentPage === page ? "default" : "outline"}
                                size="sm"
                                onClick={() => setCurrentPage(page)}
                                className={cn(
                                  "w-8",
                                  currentPage !== page && isDark ? 'border-[#3d4148]' : ''
                                )}
                              >
                                {page}
                              </Button>
                            );
                          })}
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))}
                            disabled={currentPage === totalPages}
                            className={isDark ? 'border-[#3d4148]' : ''}
                          >
                            <ChevronRight className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    )}
                  </>
                ) : (
                  <div className="text-center py-16">
                    <div className={`w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                      <FileText className={`w-8 h-8 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                    </div>
                    <h3 className={`text-lg font-semibold mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>No invoices found</h3>
                    <p className={`text-sm mb-6 ${isDark ? 'text-gray-500' : 'text-gray-500'}`}>
                      {searchInput || filters.status !== 'all' ? 'Try adjusting your filters' : 'Create your first invoice to get started'}
                    </p>
                    {!searchInput && filters.status === 'all' && can('invoice', 'create') && (
                      <Button onClick={() => router.push('/invoices/new')} className="bg-blue-600 hover:bg-blue-700">
                        <Plus className="h-4 w-4 mr-2" />Create Invoice
                      </Button>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </main>
      </div>
      <ChatWidget />
      <ShareInvoiceModal
        invoice={sharingInvoice}
        open={shareModalOpen}
        onClose={() => {
          setShareModalOpen(false);
          dispatch(fetchInvoices({}));
        }}
        isDark={isDark}
      />
    </div>
  );
}


