"use client";

import React, { useState, useEffect } from "react";
import {
    Building2, Plus, Search, RefreshCw, Calendar, TrendingDown,
    DollarSign, Settings, Trash2, Edit2, Calculator, FileText,
    AlertTriangle, CheckCircle, XCircle, Pause, BarChart3
} from "lucide-react";
import { fixedAssetApi } from "@/lib/api-client";

interface FixedAsset {
    id: string;
    name: string;
    code?: string;
    category?: string;
    location?: string;
    purchaseDate: string;
    purchasePrice: number;
    depreciationMethod: string;
    usefulLifeYears: number;
    salvageValue: number;
    accumulatedDepreciation: number;
    bookValue: number;
    status: string;
    lastDepreciationDate?: string;
    _count?: { depreciationEntries: number };
}

interface Summary {
    totalAssets: number;
    totalCost: number;
    totalBookValue: number;
    totalDepreciation: number;
    byStatus: Record<string, number>;
    byCategory: Record<string, number>;
}

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
    Active: { bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-800 dark:text-green-400' },
    Inactive: { bg: 'bg-gray-100 dark:bg-gray-800', text: 'text-gray-800 dark:text-gray-400' },
    UnderMaintenance: { bg: 'bg-amber-100 dark:bg-amber-900/30', text: 'text-amber-800 dark:text-amber-400' },
    Disposed: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-800 dark:text-red-400' },
    FullyDepreciated: { bg: 'bg-purple-100 dark:bg-purple-900/30', text: 'text-purple-800 dark:text-purple-400' }
};

const DEPRECIATION_METHODS = [
    { value: 'StraightLine', label: 'Straight Line' },
    { value: 'ReducingBalance', label: 'Reducing Balance' },
    { value: 'SumOfYearsDigits', label: 'Sum of Years Digits' }
];

const CATEGORIES = ['Equipment', 'Furniture', 'Vehicles', 'Computers', 'Buildings', 'Machinery', 'Other'];

export default function FixedAssetsPage() {
    const [assets, setAssets] = useState<FixedAsset[]>([]);
    const [summary, setSummary] = useState<Summary | null>(null);
    const [loading, setLoading] = useState(true);
    const [activeTab, setActiveTab] = useState<'list' | 'register'>('list');
    const [searchQuery, setSearchQuery] = useState('');
    const [statusFilter, setStatusFilter] = useState('');
    const [categoryFilter, setCategoryFilter] = useState('');
    const [showAddModal, setShowAddModal] = useState(false);
    const [showDepreciateModal, setShowDepreciateModal] = useState(false);
    const [selectedAsset, setSelectedAsset] = useState<FixedAsset | null>(null);

    const [assetForm, setAssetForm] = useState({
        name: '', category: '', location: '', purchaseDate: '',
        purchasePrice: '', depreciationMethod: 'StraightLine',
        usefulLifeYears: '5', salvageValue: '0'
    });

    const fetchAssets = async () => {
        setLoading(true);
        try {
            const res = await fixedAssetApi.getAll({
                status: statusFilter || undefined,
                category: categoryFilter || undefined
            });
            if (res.data?.success) {
                setAssets(res.data.data || []);
                setSummary(res.data.summary || null);
            }
        } catch (error) {
            console.error('Failed to fetch assets:', error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchAssets();
    }, [statusFilter, categoryFilter]);

    const filteredAssets = assets.filter(asset =>
        asset.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        asset.code?.toLowerCase().includes(searchQuery.toLowerCase())
    );

    const handleCreateAsset = async () => {
        try {
            await fixedAssetApi.create({
                ...assetForm,
                purchasePrice: parseFloat(assetForm.purchasePrice),
                usefulLifeYears: parseInt(assetForm.usefulLifeYears),
                salvageValue: parseFloat(assetForm.salvageValue) || 0
            });
            setShowAddModal(false);
            setAssetForm({
                name: '', category: '', location: '', purchaseDate: '',
                purchasePrice: '', depreciationMethod: 'StraightLine',
                usefulLifeYears: '5', salvageValue: '0'
            });
            fetchAssets();
        } catch (error) {
            console.error('Failed to create asset:', error);
        }
    };

    const handleRunDepreciation = async () => {
        try {
            const res = await fixedAssetApi.runMonthlyDepreciation({});
            alert(res.data?.message || 'Depreciation completed');
            setShowDepreciateModal(false);
            fetchAssets();
        } catch (error) {
            console.error('Failed to run depreciation:', error);
        }
    };

    const formatCurrency = (amount: number) => {
        return new Intl.NumberFormat('en-IN', {
            style: 'currency',
            currency: 'INR',
            maximumFractionDigits: 0
        }).format(amount);
    };

    const formatDate = (dateStr: string) => {
        return new Date(dateStr).toLocaleDateString('en-IN', {
            day: 'numeric', month: 'short', year: 'numeric'
        });
    };

    // Summary Cards
    const SummaryCards = () => (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <div className="bg-gradient-to-br from-blue-500 to-blue-600 rounded-xl p-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-blue-100 text-sm font-medium">Total Assets</p>
                        <p className="text-3xl font-bold mt-1">{summary?.totalAssets || 0}</p>
                    </div>
                    <div className="p-3 bg-white/20 rounded-lg">
                        <Building2 className="w-6 h-6" />
                    </div>
                </div>
            </div>

            <div className="bg-gradient-to-br from-emerald-500 to-emerald-600 rounded-xl p-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-emerald-100 text-sm font-medium">Original Cost</p>
                        <p className="text-3xl font-bold mt-1">{formatCurrency(summary?.totalCost || 0)}</p>
                    </div>
                    <div className="p-3 bg-white/20 rounded-lg">
                        <DollarSign className="w-6 h-6" />
                    </div>
                </div>
            </div>

            <div className="bg-gradient-to-br from-amber-500 to-orange-500 rounded-xl p-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-amber-100 text-sm font-medium">Total Depreciation</p>
                        <p className="text-3xl font-bold mt-1">{formatCurrency(summary?.totalDepreciation || 0)}</p>
                    </div>
                    <div className="p-3 bg-white/20 rounded-lg">
                        <TrendingDown className="w-6 h-6" />
                    </div>
                </div>
            </div>

            <div className="bg-gradient-to-br from-indigo-500 to-purple-600 rounded-xl p-5 text-white shadow-lg">
                <div className="flex items-center justify-between">
                    <div>
                        <p className="text-indigo-100 text-sm font-medium">Current Book Value</p>
                        <p className="text-3xl font-bold mt-1">{formatCurrency(summary?.totalBookValue || 0)}</p>
                    </div>
                    <div className="p-3 bg-white/20 rounded-lg">
                        <BarChart3 className="w-6 h-6" />
                    </div>
                </div>
            </div>
        </div>
    );

    // Asset Table
    const AssetTable = () => (
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
            <div className="overflow-x-auto">
                <table className="w-full">
                    <thead>
                        <tr className="bg-gray-50 dark:bg-gray-800 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                            <th className="px-6 py-3">Asset</th>
                            <th className="px-6 py-3">Category</th>
                            <th className="px-6 py-3">Purchase Date</th>
                            <th className="px-6 py-3 text-right">Cost</th>
                            <th className="px-6 py-3 text-right">Depreciation</th>
                            <th className="px-6 py-3 text-right">Book Value</th>
                            <th className="px-6 py-3">Status</th>
                            <th className="px-6 py-3 text-center">Actions</th>
                        </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {filteredAssets.map((asset) => {
                            const colors = STATUS_COLORS[asset.status] || STATUS_COLORS.Active;
                            return (
                                <tr key={asset.id} className="hover:bg-gray-50 dark:hover:bg-gray-800/50 transition-colors">
                                    <td className="px-6 py-4">
                                        <div className="flex items-center gap-3">
                                            <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                                                <Building2 className="w-4 h-4 text-blue-600 dark:text-blue-400" />
                                            </div>
                                            <div>
                                                <p className="font-medium text-gray-900 dark:text-white">{asset.name}</p>
                                                <p className="text-xs text-gray-500">{asset.code || 'No code'}</p>
                                            </div>
                                        </div>
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                                        {asset.category || '-'}
                                    </td>
                                    <td className="px-6 py-4 text-sm text-gray-500 dark:text-gray-400">
                                        {formatDate(asset.purchaseDate)}
                                    </td>
                                    <td className="px-6 py-4 text-right text-sm text-gray-900 dark:text-white">
                                        {formatCurrency(asset.purchasePrice)}
                                    </td>
                                    <td className="px-6 py-4 text-right text-sm text-red-600 dark:text-red-400">
                                        -{formatCurrency(asset.accumulatedDepreciation)}
                                    </td>
                                    <td className="px-6 py-4 text-right font-medium text-gray-900 dark:text-white">
                                        {formatCurrency(asset.bookValue)}
                                    </td>
                                    <td className="px-6 py-4">
                                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium ${colors.bg} ${colors.text}`}>
                                            {asset.status}
                                        </span>
                                    </td>
                                    <td className="px-6 py-4">
                                        <div className="flex items-center justify-center gap-2">
                                            <button
                                                onClick={() => setSelectedAsset(asset)}
                                                className="p-1.5 text-blue-600 hover:bg-blue-100 dark:hover:bg-blue-900/30 rounded-lg"
                                                title="View Details"
                                            >
                                                <FileText className="w-4 h-4" />
                                            </button>
                                            <button
                                                className="p-1.5 text-gray-600 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
                                                title="Run Depreciation"
                                            >
                                                <Calculator className="w-4 h-4" />
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            );
                        })}
                    </tbody>
                </table>
            </div>

            {filteredAssets.length === 0 && !loading && (
                <div className="text-center py-12">
                    <Building2 className="w-12 h-12 mx-auto text-gray-400 mb-4" />
                    <p className="text-gray-500 dark:text-gray-400">No assets found</p>
                </div>
            )}
        </div>
    );

    // Add Asset Modal
    const AddAssetModal = () => (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white dark:bg-gray-900 rounded-xl p-6 w-full max-w-lg shadow-xl max-h-[90vh] overflow-y-auto">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Add Fixed Asset</h3>

                <div className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Asset Name *
                        </label>
                        <input
                            type="text"
                            value={assetForm.name}
                            onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                            placeholder="e.g., Office Laptop"
                        />
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Category
                            </label>
                            <select
                                value={assetForm.category}
                                onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                            >
                                <option value="">Select...</option>
                                {CATEGORIES.map(cat => (
                                    <option key={cat} value={cat}>{cat}</option>
                                ))}
                            </select>
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Location
                            </label>
                            <input
                                type="text"
                                value={assetForm.location}
                                onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                                placeholder="e.g., Main Office"
                            />
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Purchase Date *
                            </label>
                            <input
                                type="date"
                                value={assetForm.purchaseDate}
                                onChange={(e) => setAssetForm({ ...assetForm, purchaseDate: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Purchase Price *
                            </label>
                            <input
                                type="number"
                                value={assetForm.purchasePrice}
                                onChange={(e) => setAssetForm({ ...assetForm, purchasePrice: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                                placeholder="₹0"
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                            Depreciation Method
                        </label>
                        <select
                            value={assetForm.depreciationMethod}
                            onChange={(e) => setAssetForm({ ...assetForm, depreciationMethod: e.target.value })}
                            className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                        >
                            {DEPRECIATION_METHODS.map(m => (
                                <option key={m.value} value={m.value}>{m.label}</option>
                            ))}
                        </select>
                    </div>

                    <div className="grid grid-cols-2 gap-4">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Useful Life (Years)
                            </label>
                            <input
                                type="number"
                                value={assetForm.usefulLifeYears}
                                onChange={(e) => setAssetForm({ ...assetForm, usefulLifeYears: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                                Salvage Value
                            </label>
                            <input
                                type="number"
                                value={assetForm.salvageValue}
                                onChange={(e) => setAssetForm({ ...assetForm, salvageValue: e.target.value })}
                                className="w-full px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800"
                                placeholder="₹0"
                            />
                        </div>
                    </div>
                </div>

                <div className="flex gap-3 mt-6">
                    <button
                        onClick={() => setShowAddModal(false)}
                        className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg font-medium"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleCreateAsset}
                        disabled={!assetForm.name || !assetForm.purchaseDate || !assetForm.purchasePrice}
                        className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium disabled:opacity-50"
                    >
                        Create Asset
                    </button>
                </div>
            </div>
        </div>
    );

    // Run Depreciation Modal
    const DepreciateModal = () => (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white dark:bg-gray-900 rounded-xl p-6 w-full max-w-md shadow-xl">
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-4">Run Monthly Depreciation</h3>

                <div className="bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 rounded-lg p-4 mb-4">
                    <div className="flex items-start gap-3">
                        <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 flex-shrink-0 mt-0.5" />
                        <div className="text-sm text-amber-800 dark:text-amber-300">
                            This will calculate and record depreciation for all active assets for the current month.
                        </div>
                    </div>
                </div>

                <p className="text-gray-600 dark:text-gray-400 text-sm mb-6">
                    Active assets: <span className="font-semibold">{summary?.byStatus?.Active || 0}</span>
                </p>

                <div className="flex gap-3">
                    <button
                        onClick={() => setShowDepreciateModal(false)}
                        className="flex-1 px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 rounded-lg font-medium"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleRunDepreciation}
                        className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg font-medium flex items-center justify-center gap-2"
                    >
                        <Calculator className="w-4 h-4" />
                        Run Depreciation
                    </button>
                </div>
            </div>
        </div>
    );

    return (
        <div className="min-h-screen bg-gray-50 dark:bg-gray-950">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
                {/* Header */}
                <div className="flex items-center justify-between mb-8">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Fixed Assets</h1>
                        <p className="text-gray-500 dark:text-gray-400 mt-1">Manage assets and track depreciation</p>
                    </div>
                    <div className="flex gap-3">
                        <button
                            onClick={() => setShowDepreciateModal(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400 rounded-lg text-sm font-medium"
                        >
                            <Calculator className="w-4 h-4" />
                            Run Depreciation
                        </button>
                        <button
                            onClick={() => setShowAddModal(true)}
                            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium"
                        >
                            <Plus className="w-4 h-4" />
                            Add Asset
                        </button>
                    </div>
                </div>

                {/* Summary Cards */}
                <SummaryCards />

                {/* Filters */}
                <div className="flex flex-wrap items-center gap-4 mb-6">
                    <div className="relative flex-1 min-w-[200px]">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                        <input
                            type="text"
                            placeholder="Search assets..."
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                            className="w-full pl-10 pr-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm"
                        />
                    </div>

                    <select
                        value={statusFilter}
                        onChange={(e) => setStatusFilter(e.target.value)}
                        className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm"
                    >
                        <option value="">All Status</option>
                        {Object.keys(STATUS_COLORS).map(s => (
                            <option key={s} value={s}>{s}</option>
                        ))}
                    </select>

                    <select
                        value={categoryFilter}
                        onChange={(e) => setCategoryFilter(e.target.value)}
                        className="px-4 py-2 border border-gray-200 dark:border-gray-700 rounded-lg bg-white dark:bg-gray-800 text-sm"
                    >
                        <option value="">All Categories</option>
                        {CATEGORIES.map(c => (
                            <option key={c} value={c}>{c}</option>
                        ))}
                    </select>

                    <button
                        onClick={fetchAssets}
                        className="flex items-center gap-2 px-4 py-2 bg-gray-100 dark:bg-gray-800 text-gray-600 dark:text-gray-400 rounded-lg text-sm font-medium"
                    >
                        <RefreshCw className="w-4 h-4" />
                        Refresh
                    </button>
                </div>

                {/* Asset Table */}
                {loading ? (
                    <div className="flex items-center justify-center h-64">
                        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                    </div>
                ) : (
                    <AssetTable />
                )}

                {/* Modals */}
                {showAddModal && <AddAssetModal />}
                {showDepreciateModal && <DepreciateModal />}
            </div>
        </div>
    );
}
