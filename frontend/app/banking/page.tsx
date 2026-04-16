'use client';

import { useEffect, useState, useMemo } from 'react';
import { useSearchParams } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Slider } from '@/components/ui/slider';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useToast } from '@/components/ui/use-toast';
import { bankingApi, transactionApi } from '@/lib/api-client';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { fetchDashboardData } from '@/store/slices/transactionSlice';
import {
    BankingDashboard, UnifiedLedger, ReconciliationWorkspace, ConnectBankModal
} from '@/components/banking';
import {
    Loader2, Plus, Upload, Settings2, Zap, Landmark, FileText, Bot, RefreshCw, FileCheck2, Link2, Download
} from 'lucide-react';

// TypeScript interfaces for type safety
interface BankAccount {
    id: string;
    accountName: string;
    bankName: string;
    accountNumber: string;
    ifscCode?: string;
    accountType: string;
    openingBalance: number;
    currentBalance: number;
    isPrimary: boolean;
    isActive: boolean;
    unreconciledCount?: number;
    _count?: { transactions: number };
}

interface BankTransaction {
    id: string;
    bankAccountId: string;
    date: string;
    description: string;
    reference?: string;
    type: 'Deposit' | 'Withdrawal';
    amount: number;
    isReconciled: boolean;
    reconciledAt?: string;
    matchedType?: string;
    matchedId?: string;
    importedFrom?: string;
}

interface ReconciliationSummary {
    totalTransactions: number;
    reconciledCount: number;
    unreconciledCount: number;
    reconciliationRate: number;
    totalDeposits: number;
    totalWithdrawals: number;
    calculatedBalance: number;
    currentBalance: number;
}

interface BankingSettings {
    autoReconcileEnabled?: boolean;
    autoReconcileThreshold?: number;
    matchToleranceDays?: number;
    matchTolerancePercent?: number;
    syncFrequency?: string;
    notifyOnUnreconciled?: boolean;
    baseCurrency?: string;
}

interface BulkReconcileResults {
    processed: number;
    reconciled: number;
    skipped: number;
    errors: number;
}

// Normalized transaction for Ledger component
interface NormalizedTransaction extends Omit<BankTransaction, 'type'> {
    type: 'credit' | 'debit';
    originalType: 'Deposit' | 'Withdrawal';
    source: 'bank' | 'business';
}

export default function UnifiedBankingPage() {
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const dispatch = useAppDispatch();
    const searchParams = useSearchParams();

    // Redux state
    const { dashboardData } = useAppSelector((state) => state.transactions);

    // Local state with proper types
    const [loading, setLoading] = useState(true);
    const [accounts, setAccounts] = useState<BankAccount[]>([]);
    const [selectedAccount, setSelectedAccount] = useState<BankAccount | null>(null);
    const [bankTransactions, setBankTransactions] = useState<BankTransaction[]>([]);
    const [unreconciled, setUnreconciled] = useState<BankTransaction[]>([]);
    const [summary, setSummary] = useState<ReconciliationSummary | null>(null);
    const [aiStatus, setAIStatus] = useState<{ aiEnabled: boolean; provider?: string } | null>(null);
    const [settings, setSettings] = useState<{ autoReconcileEnabled?: boolean; autoReconcileThreshold?: number; matchToleranceDays?: number; syncFrequency?: string } | null>(null);
    const [stats, setStats] = useState<{ totalReconciled?: number; totalUnreconciled?: number } | null>(null);
    const [dataLoading, setDataLoading] = useState(false);

    // UI state - read tab and account from URL query params for deep linking
    const tabFromUrl = searchParams.get('tab');
    const accountFromUrl = searchParams.get('account');
    const validTabs = ['overview', 'ledger', 'reconcile', 'automation'];
    const [activeTab, setActiveTab] = useState(validTabs.includes(tabFromUrl || '') ? tabFromUrl : 'overview');
    const [selectedAccountId, setSelectedAccountId] = useState<string>(accountFromUrl || '');

    // Modal states
    const [showAccountModal, setShowAccountModal] = useState(false);
    const [showConnectModal, setShowConnectModal] = useState(false);
    const [showImportModal, setShowImportModal] = useState(false);
    const [showBulkModal, setShowBulkModal] = useState(false);
    const [showSettingsModal, setShowSettingsModal] = useState(false);
    const [showEditAccountModal, setShowEditAccountModal] = useState(false);
    const [showAddTransactionModal, setShowAddTransactionModal] = useState(false);
    const [showEditTransactionModal, setShowEditTransactionModal] = useState(false);
    const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
    const [transactionToDelete, setTransactionToDelete] = useState<NormalizedTransaction | null>(null);
    const [editingAccount, setEditingAccount] = useState<BankAccount | null>(null);
    const [editingTransaction, setEditingTransaction] = useState<NormalizedTransaction | null>(null);
    const [newTransaction, setNewTransaction] = useState({ date: '', description: '', amount: 0, type: 'Deposit', reference: '' });

    // Form states
    const [newAccount, setNewAccount] = useState({ bankName: '', accountName: '', accountNumber: '', ifscCode: '', openingBalance: 0, accountType: 'Savings', isPrimary: false });
    const [csvData, setCsvData] = useState<any[]>([]);
    const [csvHeaders, setCsvHeaders] = useState<string[]>([]);
    const [columnMapping, setColumnMapping] = useState({ date: 'none', description: 'none', amount: 'none', type: 'none', reference: 'none' });
    const [detectDuplicates, setDetectDuplicates] = useState(true);
    const [editSettings, setEditSettings] = useState<BankingSettings | null>(null);
    const [dryRun, setDryRun] = useState(true);
    const [bulkResults, setBulkResults] = useState<BulkReconcileResults | null>(null);

    // Loading states
    const [saving, setSaving] = useState(false);
    const [importing, setImporting] = useState(false);
    const [bulkLoading, setBulkLoading] = useState(false);
    const [settingsLoading, setSettingsLoading] = useState(false);

    // PDF import states
    const [pdfFile, setPdfFile] = useState<File | null>(null);
    const [importType, setImportType] = useState<'csv' | 'pdf' | null>(null);

    // Ledger pagination
    const [ledgerPage, setLedgerPage] = useState(1);
    const [ledgerFilter, setLedgerFilter] = useState('all');
    const [ledgerSearch, setLedgerSearch] = useState('');
    const ledgerItemsPerPage = 15;

    useEffect(() => {
        if (!authLoading && !user && !employee) router.push('/login');
    }, [user, employee, authLoading, router]);

    useEffect(() => {
        if ((user || employee) && activeCompany) {
            loadAllData();
        }
    }, [user, employee, activeCompany]);

    const loadAllData = async () => {
        setLoading(true);
        try {
            const [accountsRes, statusRes, settingsRes, statsRes] = await Promise.all([
                bankingApi.getAccounts(),
                bankingApi.getAIStatus().catch(() => ({ data: { data: null } })),
                bankingApi.getSettings().catch(() => ({ data: { data: null } })),
                bankingApi.getReconciliationStats().catch(() => ({ data: { data: null } })),
            ]);

            setAccounts(accountsRes.data.accounts || []);
            setAIStatus(statusRes.data.data);
            setSettings(settingsRes.data.data);
            setStats(statsRes.data.data);

            // Also fetch redux transactions
            dispatch(fetchDashboardData({ force: true }));

            if (accountsRes.data.accounts?.length > 0) {
                const accountsList = accountsRes.data.accounts;
                const primaryAccount = accountsList.find((acc: BankAccount) => acc.isPrimary);

                // Priority for selection: 1. URL account, 2. Primary account, 3. First account in list
                const targetAccount = accountsList.find((acc: BankAccount) => acc.id === accountFromUrl)
                    || primaryAccount
                    || accountsList[0];

                setSelectedAccount(targetAccount);
                setSelectedAccountId(targetAccount.id);
                await loadAccountData(targetAccount.id);
            }
        } catch (err) {
            console.error('Failed to load banking data:', err);
            toast({ title: 'Error', description: 'Failed to load banking data', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const loadAccountData = async (accountId: string) => {
        try {
            const [txRes, unreconRes, sumRes] = await Promise.all([
                bankingApi.getTransactions(accountId),
                bankingApi.getUnreconciled(accountId),
                bankingApi.getSummary(accountId),
            ]);
            setBankTransactions(txRes.data.transactions || []);
            setUnreconciled(unreconRes.data.transactions || []);
            setSummary(sumRes.data.summary || sumRes.data);
        } catch (err) {
            console.error('Failed to load account data:', err);
        }
    };

    const handleAccountChange = async (accountId: string) => {
        setDataLoading(true);
        try {
            setSelectedAccountId(accountId);
            const account = accounts.find(a => a.id === accountId);
            setSelectedAccount(account || null);

            // Reset pagination when switching accounts
            setLedgerPage(1);

            // Sync with URL query params
            const params = new URLSearchParams(window.location.search);
            params.set('account', accountId);
            router.push(`?${params.toString()}`, { scroll: false });

            await loadAccountData(accountId);
        } catch (err) {
            console.error('Failed to change account:', err);
        } finally {
            setDataLoading(false);
        }
    };

    const handleCreateAccount = async () => {
        setSaving(true);
        try {
            await bankingApi.createAccount(newAccount);
            toast({ title: 'Success', description: 'Bank account created' });
            setShowAccountModal(false);
            setNewAccount({ bankName: '', accountName: '', accountNumber: '', ifscCode: '', openingBalance: 0, accountType: 'Savings', isPrimary: false });
            loadAllData();
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.error || 'Failed to create account', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    const handleSetPrimary = async (account: BankAccount) => {
        try {
            await bankingApi.updateAccount(account.id, { isPrimary: true });
            toast({ title: 'Success', description: `${account.accountName || account.bankName} is now the primary account` });
            loadAllData();
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.error || 'Failed to set primary', variant: 'destructive' });
        }
    };

    const handleUpdateAccount = async () => {
        if (!editingAccount) return;
        setSaving(true);
        try {
            await bankingApi.updateAccount(editingAccount.id, {
                accountName: editingAccount.accountName,
                bankName: editingAccount.bankName,
                ifscCode: editingAccount.ifscCode,
                accountType: editingAccount.accountType,
            });
            toast({ title: 'Success', description: 'Account updated' });
            setShowEditAccountModal(false);
            setEditingAccount(null);
            loadAllData();
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.error || 'Failed to update account', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    const handleAddTransaction = async () => {
        if (!selectedAccountId || !newTransaction.date || !newTransaction.description || !newTransaction.amount) {
            toast({ title: 'Error', description: 'Please fill all required fields', variant: 'destructive' });
            return;
        }
        setSaving(true);
        try {
            await bankingApi.addTransaction(selectedAccountId, newTransaction);
            toast({ title: 'Success', description: 'Transaction added successfully' });
            setShowAddTransactionModal(false);
            setNewTransaction({ date: '', description: '', amount: 0, type: 'Deposit', reference: '' });
            loadAccountData(selectedAccountId);
            loadAllData();
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.error || 'Failed to add transaction', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    const handleUpdateTransaction = async () => {
        if (!editingTransaction) return;
        setSaving(true);
        try {
            await bankingApi.updateTransaction(editingTransaction.id, {
                description: editingTransaction.description,
                reference: editingTransaction.reference,
            });
            toast({ title: 'Success', description: 'Transaction updated' });
            setShowEditTransactionModal(false);
            setEditingTransaction(null);
            if (selectedAccountId) loadAccountData(selectedAccountId);
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.message || 'Update failed', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    const handleDeleteConfirm = async () => {
        if (!transactionToDelete) return;
        setSaving(true);
        try {
            await bankingApi.deleteTransaction(transactionToDelete.id);
            toast({ title: 'Deleted', description: 'Transaction deleted and balance updated' });
            if (selectedAccountId) loadAccountData(selectedAccountId);
            loadAllData();
            setShowDeleteConfirm(false);
            setTransactionToDelete(null);
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.message || 'Delete failed', variant: 'destructive' });
        } finally {
            setSaving(false);
        }
    };

    const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
        const file = e.target.files?.[0];
        if (!file) return;

        const fileExt = file.name.toLowerCase().split('.').pop();

        if (fileExt === 'pdf') {
            setImportType('pdf');
            setPdfFile(file);
            setCsvData([]);
            setCsvHeaders([]);
        } else if (fileExt === 'csv') {
            setImportType('csv');
            setPdfFile(null);
            const reader = new FileReader();
            reader.onload = (event) => {
                const text = event.target?.result as string;
                const lines = text.split('\n').filter(line => line.trim());
                if (lines.length > 0) {
                    const headers = lines[0].split(',').map(h => h.trim().replace(/"/g, ''));
                    setCsvHeaders(headers);
                    const data = lines.slice(1).map(line => {
                        const values = line.split(',').map(v => v.trim().replace(/"/g, ''));
                        const row: any = {};
                        headers.forEach((h, i) => { row[h] = values[i] || ''; });
                        return row;
                    });
                    setCsvData(data);
                }
            };
            reader.readAsText(file);
        } else {
            toast({ title: 'Error', description: 'Please upload a PDF or CSV file', variant: 'destructive' });
        }
    };

    const handleImportPdf = async () => {
        if (!pdfFile || !selectedAccountId) {
            toast({ title: 'Error', description: 'Please select an account and upload a file', variant: 'destructive' });
            return;
        }
        setImporting(true);
        try {
            const result = await transactionApi.uploadStatement(pdfFile, selectedAccountId);
            toast({ title: 'Success', description: `Imported ${result.data?.transactions?.length || 0} transactions from PDF to ${selectedAccount?.accountName || 'selected account'}` });
            setShowImportModal(false);
            setPdfFile(null);
            setImportType(null);
            loadAccountData(selectedAccountId);
            loadAllData();
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.error || 'Failed to import PDF', variant: 'destructive' });
        } finally {
            setImporting(false);
        }
    };

    const handleImportCSV = async () => {
        if (!selectedAccountId || csvData.length === 0) return;
        setImporting(true);
        try {
            const transactions = csvData.map(row => ({
                date: row[columnMapping.date] || new Date().toISOString(),
                description: row[columnMapping.description] || '',
                amount: parseFloat(row[columnMapping.amount]) || 0,
                type: row[columnMapping.type]?.toLowerCase().includes('credit') ? 'Deposit' : 'Withdrawal',
                reference: row[columnMapping.reference] || '',
            })).filter(t => t.amount > 0);

            const apiCall = detectDuplicates
                ? bankingApi.importTransactionsSmart(selectedAccountId, transactions)
                : bankingApi.importTransactions(selectedAccountId, transactions);

            const res = await apiCall;
            toast({
                title: 'Success',
                description: `Imported ${res.data.importedCount || transactions.length} transactions${res.data.duplicatesSkipped ? ` (${res.data.duplicatesSkipped} duplicates skipped)` : ''}`
            });
            setShowImportModal(false);
            setCsvData([]);
            setCsvHeaders([]);
            setImportType(null);
            loadAccountData(selectedAccountId);
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.error || 'Failed to import transactions', variant: 'destructive' });
        } finally {
            setImporting(false);
        }
    };

    const handleBulkReconcile = async () => {
        if (!selectedAccountId) return;
        setBulkLoading(true);
        try {
            const res = await bankingApi.bulkAutoReconcile({
                accountId: selectedAccountId,
                dryRun,
                useAI: true,
                confidenceThreshold: settings?.autoReconcileThreshold || 85,
            });
            setBulkResults(res.data);
            if (!dryRun) {
                toast({ title: 'Success', description: `Reconciled ${res.data.reconciled || 0} transactions` });
                loadAccountData(selectedAccountId);
            }
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.error || 'Failed to run bulk reconciliation', variant: 'destructive' });
        } finally {
            setBulkLoading(false);
        }
    };

    const handleSaveSettings = async () => {
        if (!editSettings) return;
        setSettingsLoading(true);
        try {
            const validSettings = {
                autoReconcileEnabled: editSettings.autoReconcileEnabled,
                autoReconcileThreshold: editSettings.autoReconcileThreshold,
                matchToleranceDays: editSettings.matchToleranceDays,
                matchTolerancePercent: editSettings.matchTolerancePercent,
                syncFrequency: editSettings.syncFrequency,
                notifyOnUnreconciled: editSettings.notifyOnUnreconciled,
                baseCurrency: editSettings.baseCurrency
            };
            await bankingApi.updateSettings(validSettings);
            toast({ title: 'Success', description: 'Banking settings updated' });
            setShowSettingsModal(false);
            loadAllData();
        } catch (err: any) {
            toast({ title: 'Error', description: err?.response?.data?.error || 'Failed to update settings', variant: 'destructive' });
        } finally {
            setSettingsLoading(false);
        }
    };

    // Export transactions to CSV
    const handleExportCSV = () => {
        if (allTransactions.length === 0) {
            toast({ title: 'No Data', description: 'No transactions to export', variant: 'destructive' });
            return;
        }
        const headers = ['Date', 'Description', 'Type', 'Amount', 'Reference', 'Reconciled'];
        const rows = allTransactions.map(t => [
            new Date(t.date).toLocaleDateString(),
            `"${(t.description || '').replace(/"/g, '""')}"`,
            t.type,
            t.amount,
            t.reference || '',
            t.isReconciled ? 'Yes' : 'No'
        ]);
        const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
        const blob = new Blob([csv], { type: 'text/csv' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `transactions_${selectedAccount?.accountName || 'export'}_${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);
        toast({ title: 'Exported', description: `${allTransactions.length} transactions exported to CSV` });
    };

    // Combined transactions for ledger view
    const allTransactions = useMemo(() => {
        const normalized: NormalizedTransaction[] = bankTransactions.map(t => ({
            ...t,
            originalType: t.type,
            type: t.type === 'Deposit' ? 'credit' : 'debit',
            source: 'bank'
        }));

        let list = normalized;
        if (ledgerFilter === 'reconciled') list = list.filter(t => t.isReconciled);
        if (ledgerFilter === 'pending') list = list.filter(t => !t.isReconciled);
        if (ledgerSearch) {
            const q = ledgerSearch.toLowerCase();
            list = list.filter(t => t.description?.toLowerCase().includes(q) || t.reference?.toLowerCase().includes(q));
        }
        return list;
    }, [bankTransactions, ledgerFilter, ledgerSearch]);

    const paginatedTransactions = useMemo(() => {
        const start = (ledgerPage - 1) * ledgerItemsPerPage;
        return allTransactions.slice(start, start + ledgerItemsPerPage);
    }, [allTransactions, ledgerPage, ledgerItemsPerPage]);

    if (authLoading || loading) {
        return (
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            <Landmark className="w-5 h-5 inline mr-2" />
                            Banking Hub
                            <span className="ml-2 text-xs px-2 py-0.5 rounded-full bg-gradient-to-r from-purple-500 to-blue-500 text-white">AI</span>
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <Button

                            size="sm"
                            disabled
                            variant="outline"
                            onClick={() => setShowConnectModal(true)}
                            className={`gap-2 ${isDark ? 'border-[#3d4148] text-blue-400' : 'border-blue-200 text-blue-600'}`}
                        >
                            <Link2 className="w-4 h-4" /> Connect Bank (AA) comming soon
                        </Button>
                        <Button
                            size="sm"
                            variant="outline"
                            onClick={() => loadAllData()}
                            className={isDark ? 'border-[#3d4148]' : ''}
                            aria-label="Refresh bank data"
                        >
                            <RefreshCw className="w-4 h-4 mr-1" />
                            Refresh
                        </Button>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto">
                    <Tabs value={activeTab || 'overview'} onValueChange={setActiveTab} className="h-full flex flex-col">
                        <div className={`border-b px-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <TabsList className="h-12 bg-transparent gap-1">
                                <TabsTrigger value="overview" className={`data-[state=active]:bg-blue-600 data-[state=active]:text-white ${isDark ? 'text-gray-400' : ''}`}>
                                    Overview
                                </TabsTrigger>
                                <TabsTrigger value="ledger" className={`data-[state=active]:bg-blue-600 data-[state=active]:text-white ${isDark ? 'text-gray-400' : ''}`}>
                                    <FileText className="w-4 h-4 mr-1" /> Transactions
                                </TabsTrigger>
                                <TabsTrigger value="reconcile" className={`data-[state=active]:bg-blue-600 data-[state=active]:text-white ${isDark ? 'text-gray-400' : ''}`}>
                                    <FileCheck2 className="w-4 h-4 mr-1" /> Reconcile
                                </TabsTrigger>
                                <TabsTrigger value="automation" className={`data-[state=active]:bg-blue-600 data-[state=active]:text-white ${isDark ? 'text-gray-400' : ''}`}>
                                    <Bot className="w-4 h-4 mr-1" /> Automation
                                </TabsTrigger>
                            </TabsList>
                        </div>

                        <div className="flex-1 overflow-y-auto p-6">
                            <TabsContent value="overview" className="mt-0 h-full">
                                <BankingDashboard
                                    isDark={isDark}
                                    stats={stats}
                                    aiStatus={aiStatus}
                                    dashboardData={dashboardData}
                                    settings={settings}
                                    accounts={accounts}
                                    onBulkReconcile={() => setShowBulkModal(true)}
                                    onSettingsClick={() => { setEditSettings({ ...settings }); setShowSettingsModal(true); }}
                                    onAccountSelect={(acc) => handleAccountChange(acc.id)}
                                    onAddAccount={() => setShowAccountModal(true)}
                                    onSetPrimary={handleSetPrimary}
                                    onEditAccount={(acc) => { setEditingAccount(acc); setShowEditAccountModal(true); }}
                                    onAddTransaction={(acc) => { setSelectedAccountId(acc.id); setShowAddTransactionModal(true); }}
                                />
                            </TabsContent>

                            <TabsContent value="ledger" className="mt-0 h-full">
                                <UnifiedLedger
                                    isDark={isDark}
                                    transactions={paginatedTransactions}
                                    onRowClick={(txn) => {
                                        setEditingTransaction(txn as NormalizedTransaction);
                                        setShowEditTransactionModal(true);
                                    }}
                                    onImport={() => setShowImportModal(true)}
                                    onExport={handleExportCSV}
                                    filterValue={ledgerFilter}
                                    onFilterChange={setLedgerFilter}
                                    searchValue={ledgerSearch}
                                    onSearchChange={setLedgerSearch}
                                    currentPage={ledgerPage}
                                    totalPages={Math.ceil(allTransactions.length / ledgerItemsPerPage)}
                                    onPageChange={setLedgerPage}
                                    itemsPerPage={ledgerItemsPerPage}
                                    accounts={accounts}
                                    selectedAccountId={selectedAccountId}
                                    onAccountChange={handleAccountChange}
                                    onViewDetails={(txn) => {
                                        toast({
                                            title: txn.description,
                                            description: `${txn.type === 'credit' ? 'Credit' : 'Debit'}: ₹${Math.abs(txn.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })} on ${new Date(txn.date).toLocaleDateString('en-IN')}${txn.reference ? ` | Ref: ${txn.reference}` : ''}${txn.isReconciled ? ' | ✓ Reconciled' : ' | Pending'}`,
                                        });
                                    }}
                                    onEdit={(txn) => {
                                        setEditingTransaction(txn as NormalizedTransaction);
                                        setShowEditTransactionModal(true);
                                    }}
                                    onSplit={(txn) => toast({ title: 'Split Transaction', description: `Use the Reconcile tab to split ${txn.description}` })}
                                    onDelete={async (txn) => {
                                        setTransactionToDelete(txn as NormalizedTransaction);
                                        setShowDeleteConfirm(true);
                                    }}
                                />
                            </TabsContent>

                            <TabsContent value="reconcile" className="mt-0 h-full">
                                <ReconciliationWorkspace
                                    isDark={isDark}
                                    unreconciled={unreconciled}
                                    loading={loading || dataLoading}
                                    onReconcile={async (txnId, matchType, matchId) => {
                                        if (matchType && matchId) {
                                            await bankingApi.reconcile(txnId, { matchType, matchId });
                                            toast({ title: 'Success', description: 'Transaction reconciled' });
                                            if (selectedAccountId) loadAccountData(selectedAccountId);
                                        } else if (matchType === 'manual') {
                                            await bankingApi.reconcile(txnId, { matchType: 'manual', matchId: 'manual' });
                                            toast({ title: 'Marked Manual', description: 'Transaction marked as manually reconciled' });
                                            if (selectedAccountId) loadAccountData(selectedAccountId);
                                        }
                                    }}
                                    onMagicReconcile={() => setShowBulkModal(true)}
                                    magicLoading={bulkLoading}
                                    onMarkManual={async (txn) => {
                                        try {
                                            await bankingApi.reconcile(txn.id, { matchType: 'manual', matchId: 'manual' });
                                            toast({ title: 'Success', description: `"${txn.description}" marked as manually reconciled` });
                                            if (selectedAccountId) loadAccountData(selectedAccountId);
                                        } catch (err: any) {
                                            toast({ title: 'Error', description: err?.response?.data?.message || 'Failed to mark as manual', variant: 'destructive' });
                                        }
                                    }}
                                    onChooseMatch={(txn) => {
                                        toast({
                                            title: 'Choose Match',
                                            description: `Select from AI suggestions above or use Magic Reconcile for "${txn.description}"`
                                        });
                                    }}
                                    onViewPatterns={() => {
                                        toast({
                                            title: 'AI Learned Patterns',
                                            description: 'AI learns from your manual reconciliations. Feature dashboard coming soon!'
                                        });
                                    }}
                                />
                            </TabsContent>

                            <TabsContent value="automation" className="mt-0 h-full">
                                <div className="space-y-6">
                                    <div className={`p-6 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                        <h2 className={`text-lg font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            <Bot className="w-5 h-5 inline mr-2" /> AI Reconciliation Engine
                                        </h2>
                                        <div className="grid grid-cols-2 gap-4 mb-6">
                                            <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                                                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Engine Status</p>
                                                <p className={`text-lg font-semibold ${aiStatus?.aiEnabled ? 'text-emerald-500' : 'text-amber-500'}`}>
                                                    {aiStatus?.aiEnabled ? 'Active' : 'Not Configured'}
                                                </p>
                                            </div>
                                            <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                                                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Auto-Reconcile Threshold</p>
                                                <p className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                    {settings?.autoReconcileThreshold || 95}%
                                                </p>
                                            </div>
                                        </div>
                                        <div className="flex gap-3">
                                            <Button onClick={() => setShowBulkModal(true)} className="bg-gradient-to-r from-purple-600 to-blue-600">
                                                <Zap className="w-4 h-4 mr-1" /> Run Bulk Reconciliation
                                            </Button>
                                            <Button variant="outline" onClick={() => { setEditSettings({ ...settings }); setShowSettingsModal(true); }} className={isDark ? 'border-[#3d4148]' : ''}>
                                                <Settings2 className="w-4 h-4 mr-1" /> Configure
                                            </Button>
                                        </div>
                                    </div>
                                </div>
                            </TabsContent>
                        </div>
                    </Tabs>
                </main>
            </div>

            {/* Add Account Modal */}
            <Dialog open={showAccountModal} onOpenChange={setShowAccountModal}>
                <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Add Bank Account</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4 max-h-[60vh] overflow-y-auto px-1">
                        <div><Label className={isDark ? 'text-gray-300' : ''}>Bank Name</Label>
                            <Input value={newAccount.bankName} onChange={(e) => setNewAccount({ ...newAccount, bankName: e.target.value })} placeholder="e.g., HDFC Bank" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                        </div>
                        <div><Label className={isDark ? 'text-gray-300' : ''}>Account Name</Label>
                            <Input value={newAccount.accountName} onChange={(e) => setNewAccount({ ...newAccount, accountName: e.target.value })} placeholder="e.g., Operating Account" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                        </div>
                        <div><Label className={isDark ? 'text-gray-300' : ''}>Account Number</Label>
                            <Input value={newAccount.accountNumber} onChange={(e) => setNewAccount({ ...newAccount, accountNumber: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                        </div>
                        <div><Label className={isDark ? 'text-gray-300' : ''}>IFSC Code</Label>
                            <Input value={newAccount.ifscCode} onChange={(e) => setNewAccount({ ...newAccount, ifscCode: e.target.value })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                        </div>
                        <div><Label className={isDark ? 'text-gray-300' : ''}>Account Type</Label>
                            <Select value={newAccount.accountType} onValueChange={(v) => setNewAccount({ ...newAccount, accountType: v })}>
                                <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                                <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                    <SelectItem value="Savings">Savings</SelectItem>
                                    <SelectItem value="Current">Current</SelectItem>
                                    <SelectItem value="Credit Card">Credit Card</SelectItem>
                                    <SelectItem value="Overdraft">Overdraft</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div><Label className={isDark ? 'text-gray-300' : ''}>Opening Balance</Label>
                            <Input type="number" value={newAccount.openingBalance} onChange={(e) => setNewAccount({ ...newAccount, openingBalance: parseFloat(e.target.value) })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                        </div>
                        <div className="flex items-center gap-2">
                            <Switch checked={newAccount.isPrimary} onCheckedChange={(v) => setNewAccount({ ...newAccount, isPrimary: v })} />
                            <Label className={isDark ? 'text-gray-300' : ''}>Set as Primary Account</Label>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowAccountModal(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button onClick={handleCreateAccount} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Account'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Bulk Reconcile Modal */}
            <Dialog open={showBulkModal} onOpenChange={setShowBulkModal}>
                <DialogContent className={`max-w-lg ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={`flex items-center gap-2 ${isDark ? 'text-white' : ''}`}>
                            <Zap className="w-5 h-5 text-purple-500" /> AI Bulk Reconciliation
                        </DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Select Account</Label>
                            <Select value={selectedAccountId} onValueChange={handleAccountChange}>
                                <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="Select account" /></SelectTrigger>
                                <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                    {accounts.map((acc) => (
                                        <SelectItem key={acc.id} value={acc.id}>{acc.accountName || acc.bankName}</SelectItem>
                                    ))}
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="flex items-center justify-between">
                            <div><Label className={isDark ? 'text-gray-300' : ''}>Preview Mode (Dry Run)</Label>
                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>See what would be reconciled without making changes</p></div>
                            <Switch checked={dryRun} onCheckedChange={setDryRun} />
                        </div>
                        {bulkResults && (
                            <div className={`p-4 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-50'}`}>
                                <p className={`font-medium mb-2 ${isDark ? 'text-white' : 'text-gray-900'}`}>Results</p>
                                <div className="grid grid-cols-2 gap-2 text-sm">
                                    <div><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Processed:</span> <span className={isDark ? 'text-white' : ''}>{bulkResults.processed || 0}</span></div>
                                    <div><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Matched:</span> <span className="text-emerald-500">{bulkResults.reconciled || 0}</span></div>
                                    <div><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Skipped:</span> <span className="text-amber-500">{bulkResults.skipped || 0}</span></div>
                                    <div><span className={isDark ? 'text-gray-400' : 'text-gray-500'}>Errors:</span> <span className="text-red-500">{bulkResults.errors || 0}</span></div>
                                </div>
                            </div>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => { setShowBulkModal(false); setBulkResults(null); }} className={isDark ? 'border-[#3d4148]' : ''}>Close</Button>
                        <Button onClick={handleBulkReconcile} disabled={!selectedAccountId || bulkLoading} className="bg-gradient-to-r from-purple-600 to-blue-600">
                            {bulkLoading ? <><Loader2 className="w-4 h-4 mr-1 animate-spin" /> Processing...</> : dryRun ? 'Preview' : <><Zap className="w-4 h-4 mr-1" /> Run Reconciliation</>}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Settings Modal */}
            <Dialog open={showSettingsModal} onOpenChange={setShowSettingsModal}>
                <DialogContent className={`max-w-lg ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={`flex items-center gap-2 ${isDark ? 'text-white' : ''}`}>
                            <Settings2 className="w-5 h-5 text-blue-500" />
                            Banking Settings
                        </DialogTitle>
                    </DialogHeader>
                    {editSettings && (
                        <div className="space-y-5 py-4">
                            <div className="flex items-center justify-between">
                                <div><Label className={isDark ? 'text-gray-300' : ''}>Enable Auto-Reconciliation</Label><p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Automatically reconcile high-confidence matches</p></div>
                                <Switch checked={editSettings.autoReconcileEnabled} onCheckedChange={(v) => setEditSettings({ ...editSettings, autoReconcileEnabled: v })} />
                            </div>
                            <div>
                                <div className="flex items-center justify-between mb-2">
                                    <Label className={isDark ? 'text-gray-300' : ''}>Auto-Reconcile Threshold</Label>
                                    <span className={`text-sm font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>{editSettings.autoReconcileThreshold}%</span>
                                </div>
                                <Slider
                                    value={[editSettings.autoReconcileThreshold ?? 95]}
                                    onValueChange={([val]) => setEditSettings({ ...editSettings, autoReconcileThreshold: val })}
                                    min={70} max={100} step={5} className="w-full"
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Date Tolerance (days)</Label>
                                <Input type="number" value={editSettings.matchToleranceDays} onChange={(e) => setEditSettings({ ...editSettings, matchToleranceDays: parseInt(e.target.value) || 3 })} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Sync Frequency</Label>
                                <Select value={editSettings.syncFrequency} onValueChange={(v) => setEditSettings({ ...editSettings, syncFrequency: v })}>
                                    <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                        <SelectItem value="manual">Manual</SelectItem>
                                        <SelectItem value="hourly">Hourly</SelectItem>
                                        <SelectItem value="daily">Daily</SelectItem>
                                        <SelectItem value="weekly">Weekly</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowSettingsModal(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button onClick={handleSaveSettings} disabled={settingsLoading} className="bg-blue-600 hover:bg-blue-700">
                            {settingsLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Settings'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Import Modal (CSV and PDF) */}
            <Dialog open={showImportModal} onOpenChange={setShowImportModal}>
                <DialogContent className={`max-w-2xl ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>
                            <Upload className="w-5 h-5 inline mr-2" />
                            Import Bank Statement
                        </DialogTitle>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Upload a PDF or CSV file</p>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Upload File</Label>
                            <Input type="file" accept=".pdf,.csv" onChange={handleFileUpload} className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} />
                        </div>

                        {importType && (
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Target Bank Account</Label>
                                <Select value={selectedAccountId} onValueChange={(v) => {
                                    setSelectedAccountId(v);
                                    const acc = accounts.find(a => a.id === v);
                                    if (acc) setSelectedAccount(acc);
                                }}>
                                    <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue placeholder="Select account" /></SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                        {accounts.map((acc) => (<SelectItem key={acc.id} value={acc.id}>{acc.accountName || acc.bankName}</SelectItem>))}
                                    </SelectContent>
                                </Select>
                                <p className={`text-[10px] mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Transactions will be added to this ledger.</p>
                            </div>
                        )}

                        {importType === 'pdf' && pdfFile && (
                            <div className={`p-4 rounded-lg ${isDark ? 'bg-emerald-900/20 border border-emerald-500/30' : 'bg-emerald-50 border border-emerald-200'}`}>
                                <p className={`font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-700'}`}>PDF Ready for Import</p>
                                <p className={`text-sm ${isDark ? 'text-emerald-300' : 'text-emerald-600'}`}>{pdfFile.name} ({(pdfFile.size / 1024).toFixed(1)} KB)</p>
                                <p className={`text-xs mt-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                    The PDF will be processed by our AI engine to extract transactions automatically.
                                </p>
                            </div>
                        )}

                        {importType === 'csv' && csvHeaders.length > 0 && (
                            <>
                                <div className="grid grid-cols-2 gap-4">
                                    {['date', 'description', 'amount', 'type', 'reference'].map((field) => (
                                        <div key={field}>
                                            <Label className={`capitalize ${isDark ? 'text-gray-300' : ''}`}>{field} Column</Label>
                                            <Select value={columnMapping[field as keyof typeof columnMapping]} onValueChange={(v) => setColumnMapping({ ...columnMapping, [field]: v })}>
                                                <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                                                <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                                    <SelectItem value="none">--</SelectItem>
                                                    {csvHeaders.map(h => (<SelectItem key={h} value={h}>{h}</SelectItem>))}
                                                </SelectContent>
                                            </Select>
                                        </div>
                                    ))}
                                </div>
                                <div className="flex items-center gap-2">
                                    <Switch checked={detectDuplicates} onCheckedChange={setDetectDuplicates} />
                                    <Label className={isDark ? 'text-gray-300' : ''}>Detect and skip duplicate transactions</Label>
                                </div>
                                <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>Found {csvData.length} rows in CSV</p>
                            </>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => { setShowImportModal(false); setCsvData([]); setCsvHeaders([]); setPdfFile(null); setImportType(null); }} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        {importType === 'pdf' ? (
                            <Button onClick={handleImportPdf} disabled={importing || !pdfFile} className="bg-emerald-600 hover:bg-emerald-700">
                                {importing ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Upload className="w-4 h-4 mr-1" />}
                                Import PDF
                            </Button>
                        ) : (
                            <Button onClick={handleImportCSV} disabled={importing || csvData.length === 0 || !selectedAccountId} className="bg-blue-600 hover:bg-blue-700">
                                {importing ? <Loader2 className="w-4 h-4 mr-1 animate-spin" /> : <Upload className="w-4 h-4 mr-1" />}
                                Import {csvData.length} Transactions
                            </Button>
                        )}
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Connect Bank Modal */}
            <ConnectBankModal open={showConnectModal} onClose={() => setShowConnectModal(false)} />

            {/* Edit Account Modal */}
            <Dialog open={showEditAccountModal} onOpenChange={setShowEditAccountModal}>
                <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Edit Bank Account</DialogTitle>
                    </DialogHeader>
                    {editingAccount && (
                        <div className="space-y-4 py-4">
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Account Name</Label>
                                <Input
                                    value={editingAccount.accountName}
                                    onChange={(e) => setEditingAccount({ ...editingAccount, accountName: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Bank Name</Label>
                                <Input
                                    value={editingAccount.bankName}
                                    onChange={(e) => setEditingAccount({ ...editingAccount, bankName: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>IFSC Code</Label>
                                <Input
                                    value={editingAccount.ifscCode || ''}
                                    onChange={(e) => setEditingAccount({ ...editingAccount, ifscCode: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Account Type</Label>
                                <Select value={editingAccount.accountType} onValueChange={(v) => setEditingAccount({ ...editingAccount, accountType: v })}>
                                    <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                                    <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                        <SelectItem value="Savings">Savings</SelectItem>
                                        <SelectItem value="Current">Current</SelectItem>
                                        <SelectItem value="Fixed Deposit">Fixed Deposit</SelectItem>
                                        <SelectItem value="Cash">Cash</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowEditAccountModal(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button onClick={handleUpdateAccount} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Add Transaction Modal */}
            <Dialog open={showAddTransactionModal} onOpenChange={setShowAddTransactionModal}>
                <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Add Transaction</DialogTitle>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Date *</Label>
                            <Input
                                type="date"
                                value={newTransaction.date}
                                onChange={(e) => setNewTransaction({ ...newTransaction, date: e.target.value })}
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Description *</Label>
                            <Input
                                value={newTransaction.description}
                                onChange={(e) => setNewTransaction({ ...newTransaction, description: e.target.value })}
                                placeholder="Enter transaction description"
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Amount *</Label>
                            <Input
                                type="number"
                                value={newTransaction.amount}
                                onChange={(e) => setNewTransaction({ ...newTransaction, amount: parseFloat(e.target.value) || 0 })}
                                placeholder="0.00"
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Type</Label>
                            <Select value={newTransaction.type} onValueChange={(v) => setNewTransaction({ ...newTransaction, type: v })}>
                                <SelectTrigger className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}><SelectValue /></SelectTrigger>
                                <SelectContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                    <SelectItem value="Deposit">Deposit (Money In)</SelectItem>
                                    <SelectItem value="Withdrawal">Withdrawal (Money Out)</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div>
                            <Label className={isDark ? 'text-gray-300' : ''}>Reference</Label>
                            <Input
                                value={newTransaction.reference}
                                onChange={(e) => setNewTransaction({ ...newTransaction, reference: e.target.value })}
                                placeholder="Optional reference number"
                                className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                            />
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowAddTransactionModal(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button onClick={handleAddTransaction} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Add Transaction'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Edit Transaction Modal */}
            <Dialog open={showEditTransactionModal} onOpenChange={setShowEditTransactionModal}>
                <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Edit Transaction</DialogTitle>
                    </DialogHeader>
                    {editingTransaction && (
                        <div className="space-y-4 py-4">
                            <div className={`p-3 rounded-lg ${isDark ? 'bg-[#1a1d21]' : 'bg-gray-50'}`}>
                                <div className="flex items-center justify-between mb-2">
                                    <span className={`text-xs font-medium ${editingTransaction.type === 'credit' ? 'text-emerald-500' : 'text-red-500'}`}>
                                        {editingTransaction.type === 'credit' ? 'MONEY IN' : 'MONEY OUT'}
                                    </span>
                                    <span className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        {new Date(editingTransaction.date).toLocaleDateString('en-IN')}
                                    </span>
                                </div>
                                <p className={`text-xl font-bold ${editingTransaction.type === 'credit' ? 'text-emerald-500' : 'text-red-500'}`}>
                                    {editingTransaction.type === 'credit' ? '+' : '-'}₹{Math.abs(editingTransaction.amount).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
                                </p>
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Description</Label>
                                <Input
                                    value={editingTransaction.description}
                                    onChange={(e) => setEditingTransaction({ ...editingTransaction, description: e.target.value })}
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                            <div>
                                <Label className={isDark ? 'text-gray-300' : ''}>Reference</Label>
                                <Input
                                    value={editingTransaction.reference || ''}
                                    onChange={(e) => setEditingTransaction({ ...editingTransaction, reference: e.target.value })}
                                    placeholder="Optional reference number"
                                    className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                />
                            </div>
                        </div>
                    )}
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setShowEditTransactionModal(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button onClick={handleUpdateTransaction} disabled={saving} className="bg-blue-600 hover:bg-blue-700">
                            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Save Changes'}
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Delete Confirmation Modal */}
            <Dialog open={showDeleteConfirm} onOpenChange={setShowDeleteConfirm}>
                <DialogContent className={`max-w-md ${isDark ? 'bg-[#232629] border-[#2d3136]' : ''}`}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Confirm Deletion</DialogTitle>
                    </DialogHeader>
                    <div className="py-4 text-center">
                        <div className="w-16 h-16 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4 text-red-600">
                            <Plus className="w-8 h-8 rotate-45" />
                        </div>
                        <p className={`text-base font-medium mb-1 ${isDark ? 'text-white' : 'text-gray-900'}`}>Delete transaction?</p>
                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                            Are you sure you want to delete <strong>"{transactionToDelete?.description}"</strong>?
                            This will also reverse the balance change.
                        </p>
                    </div>
                    <DialogFooter className="gap-2 sm:gap-0">
                        <Button variant="outline" onClick={() => setShowDeleteConfirm(false)} className={isDark ? 'border-[#3d4148]' : ''}>Cancel</Button>
                        <Button onClick={handleDeleteConfirm} className="bg-red-600 hover:bg-red-700 text-white">
                            Delete Transaction
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>
        </div>
    );
}
