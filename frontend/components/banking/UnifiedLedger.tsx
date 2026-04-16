'use client';

import {
    ArrowUpRight, ArrowDownRight, Search, Download, Upload, MoreHorizontal,
    Eye, Pencil, Split, Trash2
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import Pagination from '@/components/ui/pagination';
import {
    DropdownMenu,
    DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger
} from '@/components/ui/dropdown-menu';

interface Transaction {
    id: string;
    date: string;
    description: string;
    amount: number;
    type: 'credit' | 'debit';
    isReconciled?: boolean;
    reference?: string;
    category?: string;
    source?: 'bank' | 'business';
}

interface UnifiedLedgerProps {
    isDark: boolean;
    transactions: Transaction[];
    onRowClick: (txn: Transaction) => void;
    onImport: () => void;
    onExport: () => void;
    filterValue: string;
    onFilterChange: (value: string) => void;
    searchValue: string;
    onSearchChange: (value: string) => void;
    currentPage: number;
    totalPages: number;
    onPageChange: (page: number) => void;
    itemsPerPage: number;
    accounts?: { id: string; accountName?: string; bankName?: string }[];
    selectedAccountId?: string;
    onAccountChange?: (accountId: string) => void;
    onViewDetails?: (txn: Transaction) => void;
    onEdit?: (txn: Transaction) => void;
    onSplit?: (txn: Transaction) => void;
    onDelete?: (txn: Transaction) => void;
}

export function UnifiedLedger({
    isDark,
    transactions,
    onRowClick,
    onImport,
    onExport,
    filterValue,
    onFilterChange,
    searchValue,
    onSearchChange,
    currentPage,
    totalPages,
    onPageChange,
    itemsPerPage,
    accounts,
    selectedAccountId,
    onAccountChange,
    onViewDetails,
    onEdit,
    onSplit,
    onDelete,
}: UnifiedLedgerProps) {
    const formatCurrency = (amt: number) => `₹${Math.abs(amt || 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`;
    const formatDate = (d: string) => new Date(d).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    return (
        <div className="space-y-4">
            {/* Action Bar */}
            <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
                <div className="flex items-center gap-2 flex-1">
                    {accounts && accounts.length > 0 && onAccountChange && (
                        <Select value={selectedAccountId} onValueChange={onAccountChange}>
                            <SelectTrigger className={`w-44 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`}>
                                <SelectValue placeholder="Select Account" />
                            </SelectTrigger>
                            <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                {accounts.map((acc) => (
                                    <SelectItem key={acc.id} value={acc.id}>{acc.accountName || acc.bankName}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    )}
                    <div className="relative flex-1 max-w-sm">
                        <Search className={`absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                        <Input
                            placeholder="Search transactions..."
                            value={searchValue}
                            onChange={(e) => onSearchChange(e.target.value)}
                            className={`pl-9 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`}
                        />
                    </div>
                    <Select value={filterValue} onValueChange={onFilterChange}>
                        <SelectTrigger className={`w-36 ${isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}`}>
                            <SelectValue placeholder="Filter" />
                        </SelectTrigger>
                        <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                            <SelectItem value="all">All</SelectItem>
                            <SelectItem value="reconciled">Reconciled</SelectItem>
                            <SelectItem value="pending">Pending</SelectItem>
                        </SelectContent>
                    </Select>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={onImport} className={isDark ? 'border-[#3d4148]' : ''}>
                        <Upload className="w-4 h-4 mr-1" /> Import
                    </Button>
                    <Button variant="outline" size="sm" onClick={onExport} className={isDark ? 'border-[#3d4148]' : ''}>
                        <Download className="w-4 h-4 mr-1" /> Export
                    </Button>
                </div>
            </div>

            {/* Table */}
            <div className={`rounded-xl border overflow-hidden ${isDark ? 'border-[#2d3136]' : 'border-gray-200'}`}>
                <table className="w-full">
                    <thead className={isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}>
                        <tr>
                            <th className={`text-left text-xs font-semibold p-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Date</th>
                            <th className={`text-left text-xs font-semibold p-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Description</th>
                            <th className={`text-left text-xs font-semibold p-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Category</th>
                            <th className={`text-left text-xs font-semibold p-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Reference</th>
                            <th className={`text-right text-xs font-semibold p-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Amount</th>
                            <th className={`text-center text-xs font-semibold p-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Status</th>
                            <th className={`text-center text-xs font-semibold p-4 ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
                        {transactions.length === 0 ? (
                            <tr>
                                <td colSpan={7} className={`p-8 text-center ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                    No transactions found
                                </td>
                            </tr>
                        ) : (
                            transactions.map((txn) => (
                                <tr
                                    key={txn.id}
                                    onClick={() => onRowClick(txn)}
                                    className={`cursor-pointer transition-colors ${isDark ? 'bg-[#232629] hover:bg-[#2d3136] border-b border-[#2d3136]' : 'bg-white hover:bg-gray-50 border-b border-gray-100'}`}
                                >
                                    <td className={`p-4 text-sm ${isDark ? 'text-gray-300' : 'text-gray-700'}`}>{formatDate(txn.date)}</td>
                                    <td className={`p-4 text-sm ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                        <div className="flex items-center gap-2">
                                            {txn.type === 'credit' ? (
                                                <ArrowDownRight className="w-4 h-4 text-emerald-500" />
                                            ) : (
                                                <ArrowUpRight className="w-4 h-4 text-red-500" />
                                            )}
                                            <span className="truncate max-w-[200px]">{txn.description}</span>
                                        </div>
                                    </td>
                                    <td className="p-4">
                                        <span className={`px-2 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${txn.category === 'Customer Payment'
                                            ? 'bg-blue-500/10 text-blue-500 border border-blue-500/20'
                                            : txn.category === 'Vendor Payment'
                                                ? 'bg-purple-500/10 text-purple-500 border border-purple-500/20'
                                                : txn.category === 'Expense'
                                                    ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20'
                                                    : 'bg-gray-500/10 text-gray-500 border border-gray-500/20'
                                            }`}>
                                            {txn.category || 'Uncategorized'}
                                        </span>
                                    </td>
                                    <td className={`p-4 text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>{txn.reference || '-'}</td>
                                    <td className={`p-4 text-sm text-right font-medium ${txn.type === 'credit' ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {txn.type === 'credit' ? '+' : '-'}{formatCurrency(txn.amount)}
                                    </td>
                                    <td className="p-4 text-center">
                                        <span className={`inline-block px-2 py-0.5 rounded-full text-xs font-medium ${txn.isReconciled
                                            ? 'bg-emerald-500/20 text-emerald-500'
                                            : 'bg-amber-500/20 text-amber-500'
                                            }`}>
                                            {txn.isReconciled ? 'Reconciled' : 'Pending'}
                                        </span>
                                    </td>
                                    <td className="p-4 text-center" onClick={(e) => e.stopPropagation()}>
                                        <DropdownMenu>
                                            <DropdownMenuTrigger asChild>
                                                <Button variant="ghost" size="sm" className="h-8 w-8 p-0">
                                                    <MoreHorizontal className="w-4 h-4" />
                                                </Button>
                                            </DropdownMenuTrigger>
                                            <DropdownMenuContent align="end" className={isDark ? 'bg-[#232629] border-[#3d4148]' : ''}>
                                                <DropdownMenuItem onClick={() => onViewDetails?.(txn)} className={isDark ? 'text-gray-300 focus:bg-[#2d3136]' : ''}>
                                                    <Eye className="w-4 h-4 mr-2" /> View Details
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => onEdit?.(txn)} className={isDark ? 'text-gray-300 focus:bg-[#2d3136]' : ''}>
                                                    <Pencil className="w-4 h-4 mr-2" /> Edit
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => onSplit?.(txn)} className={isDark ? 'text-gray-300 focus:bg-[#2d3136]' : ''}>
                                                    <Split className="w-4 h-4 mr-2" /> Split Transaction
                                                </DropdownMenuItem>
                                                <DropdownMenuItem onClick={() => onDelete?.(txn)} className="text-red-500 focus:text-red-500">
                                                    <Trash2 className="w-4 h-4 mr-2" /> Delete
                                                </DropdownMenuItem>
                                            </DropdownMenuContent>
                                        </DropdownMenu>
                                    </td>
                                </tr>
                            ))
                        )}
                    </tbody>
                </table>
            </div>

            {/* Pagination */}
            {transactions.length > 0 && (
                <div className="flex justify-end">
                    <Pagination
                        currentPage={currentPage}
                        totalPages={totalPages || 1}
                        onPageChange={onPageChange}
                        totalItems={transactions.length}
                        itemsPerPage={itemsPerPage}
                    />
                </div>
            )}
        </div>
    );
}
