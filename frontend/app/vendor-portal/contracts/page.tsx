'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { useVendorPortalAuth } from '@/contexts/vendor-portal-auth-context';
import { VendorPortalSidebar } from '@/components/vendor-portal-sidebar';
import { VendorNotificationBell } from '@/components/vendor-portal/VendorNotificationBell';
import { DocumentPreviewModal } from '@/components/document-preview-modal';
import { vendorPortalDataApi } from '@/lib/vendor-portal-api';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import {
    FileText, Loader2, Calendar, CheckCircle, AlertTriangle,
    Clock, Eye, Download, FileCheck, X
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface Contract {
    id: string;
    contractNumber: string;
    title: string;
    description?: string;
    startDate: string;
    endDate: string;
    value?: number;
    currency: string;
    status: string;
    documentUrl?: string;
    autoRenew: boolean;
    daysRemaining: number;
    isExpiringSoon: boolean;
    isExpired: boolean;
}

interface ContractSummary {
    total: number;
    active: number;
    expiringSoon: number;
    expired: number;
    totalValue: number;
}

export default function VendorPortalContractsPage() {
    const router = useRouter();
    const { toast } = useToast();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const { isAuthenticated, loading: authLoading, vendor } = useVendorPortalAuth();

    const [loading, setLoading] = useState(true);
    const [contracts, setContracts] = useState<Contract[]>([]);
    const [summary, setSummary] = useState<ContractSummary | null>(null);
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewData, setPreviewData] = useState<{ url: string; title: string; id: string } | null>(null);
    const [acknowledging, setAcknowledging] = useState<string | null>(null);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) {
            router.push('/vendor-portal/login');
        }
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchContracts();
            fetchSummary();
        }
    }, [isAuthenticated]);

    const fetchContracts = async () => {
        try {
            const response = await vendorPortalDataApi.getContracts({ limit: 50 });
            setContracts(response.data.data?.contracts || []);
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load contracts', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const fetchSummary = async () => {
        try {
            const response = await vendorPortalDataApi.getContractSummary();
            setSummary(response.data.data?.summary);
        } catch (err) {
            // Silently fail
        }
    };

    const handleAcknowledge = async (contractId: string) => {
        setAcknowledging(contractId);
        try {
            await vendorPortalDataApi.acknowledgeContract(contractId, {
                acknowledgedBy: vendor?.name
            });
            toast({ title: 'Success', description: 'Contract acknowledged successfully' });
            fetchContracts();
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to acknowledge contract', variant: 'destructive' });
        } finally {
            setAcknowledging(null);
        }
    };

    const handleViewDocument = async (contract: Contract) => {
        try {
            const response = await vendorPortalDataApi.getContractDetails(contract.id);
            const secureUrl = response.data.data?.contract?.secureDocumentUrl;
            if (secureUrl) {
                setPreviewData({
                    url: secureUrl,
                    title: contract.title,
                    id: contract.id
                });
                setPreviewOpen(true);
            } else {
                toast({ title: 'Error', description: 'No document available for this contract', variant: 'destructive' });
            }
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load document', variant: 'destructive' });
        }
    };

    const handleDownloadDocument = async (contract: Contract) => {
        try {
            toast({ title: 'Preparing download...', description: 'Please wait' });
            const response = await vendorPortalDataApi.getContractDownloadUrl(contract.id);
            const downloadUrl = response.data.data?.downloadUrl;
            if (downloadUrl) {
                const link = document.createElement('a');
                link.href = downloadUrl;
                link.setAttribute('download', `${contract.contractNumber}.pdf`);
                document.body.appendChild(link);
                link.click();
                link.remove();
            } else {
                throw new Error('No download URL returned');
            }
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to download document', variant: 'destructive' });
        }
    };

    const formatCurrency = (amount: number, currency: string = 'INR') =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

    const getStatusBadge = (contract: Contract) => {
        if (contract.isExpired) {
            return { bg: isDark ? 'bg-red-500/20 text-red-400' : 'bg-red-100 text-red-700', icon: X, label: 'Expired' };
        }
        if (contract.isExpiringSoon) {
            return { bg: isDark ? 'bg-amber-500/20 text-amber-400' : 'bg-amber-100 text-amber-700', icon: AlertTriangle, label: 'Expiring Soon' };
        }
        if (contract.status === 'Active') {
            return { bg: isDark ? 'bg-green-500/20 text-green-400' : 'bg-green-100 text-green-700', icon: CheckCircle, label: 'Active' };
        }
        return { bg: isDark ? 'bg-gray-500/20 text-gray-400' : 'bg-gray-100 text-gray-600', icon: Clock, label: contract.status };
    };

    if (authLoading || !isAuthenticated) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
            </div>
        );
    }

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <VendorPortalSidebar />

            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>Contracts & Agreements</h1>
                    <div className="flex items-center gap-3">
                        <VendorNotificationBell />
                        <ThemeToggle />
                    </div>
                </header>

                {/* Content */}
                <main className="flex-1 overflow-y-auto p-6">
                    {loading ? (
                        <div className="flex items-center justify-center py-20">
                            <Loader2 className="w-8 h-8 animate-spin text-emerald-600" />
                        </div>
                    ) : (
                        <div className="max-w-5xl mx-auto space-y-6">
                            {/* Summary Cards */}
                            {summary && (
                                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                                    <div className={cn(
                                        "p-4 rounded-xl border",
                                        isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                    )}>
                                        <div className={`p-2 rounded-lg w-fit mb-2 ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                            <FileText className="w-4 h-4 text-blue-500" />
                                        </div>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {summary.total}
                                        </p>
                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Contracts</p>
                                    </div>
                                    <div className={cn(
                                        "p-4 rounded-xl border",
                                        isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                    )}>
                                        <div className={`p-2 rounded-lg w-fit mb-2 ${isDark ? 'bg-green-500/20' : 'bg-green-100'}`}>
                                            <CheckCircle className="w-4 h-4 text-green-500" />
                                        </div>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>
                                            {summary.active}
                                        </p>
                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Active</p>
                                    </div>
                                    <div className={cn(
                                        "p-4 rounded-xl border",
                                        isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                    )}>
                                        <div className={`p-2 rounded-lg w-fit mb-2 ${isDark ? 'bg-amber-500/20' : 'bg-amber-100'}`}>
                                            <AlertTriangle className="w-4 h-4 text-amber-500" />
                                        </div>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>
                                            {summary.expiringSoon}
                                        </p>
                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Expiring Soon</p>
                                    </div>
                                    <div className={cn(
                                        "p-4 rounded-xl border",
                                        isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'
                                    )}>
                                        <div className={`p-2 rounded-lg w-fit mb-2 ${isDark ? 'bg-purple-500/20' : 'bg-purple-100'}`}>
                                            <Calendar className="w-4 h-4 text-purple-500" />
                                        </div>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {formatCurrency(summary.totalValue)}
                                        </p>
                                        <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Value</p>
                                    </div>
                                </div>
                            )}

                            {/* Contracts List */}
                            {contracts.length > 0 ? (
                                <div className="space-y-4">
                                    {contracts.map((contract) => {
                                        const statusBadge = getStatusBadge(contract);
                                        const StatusIcon = statusBadge.icon;
                                        return (
                                            <div
                                                key={contract.id}
                                                className={cn(
                                                    "p-5 rounded-xl border transition-all",
                                                    isDark ? 'bg-[#232629] border-[#2d3136] hover:border-[#3d4148]' : 'bg-white border-gray-200 hover:border-gray-300'
                                                )}
                                            >
                                                <div className="flex items-start justify-between gap-4">
                                                    <div className="flex-1">
                                                        <div className="flex items-center gap-3 mb-2">
                                                            <h3 className={`font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                                {contract.title}
                                                            </h3>
                                                            <span className={cn(
                                                                "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium",
                                                                statusBadge.bg
                                                            )}>
                                                                <StatusIcon className="w-3 h-3" />
                                                                {statusBadge.label}
                                                            </span>
                                                            {contract.autoRenew && (
                                                                <span className={cn(
                                                                    "text-xs px-2 py-0.5 rounded-full",
                                                                    isDark ? 'bg-blue-500/20 text-blue-400' : 'bg-blue-100 text-blue-700'
                                                                )}>
                                                                    Auto-Renew
                                                                </span>
                                                            )}
                                                        </div>
                                                        <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                            {contract.contractNumber}
                                                        </p>
                                                        {contract.description && (
                                                            <p className={`text-sm mt-2 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                                                {contract.description}
                                                            </p>
                                                        )}
                                                        <div className="flex items-center gap-6 mt-3">
                                                            <div className="flex items-center gap-2">
                                                                <Calendar className={`w-4 h-4 ${isDark ? 'text-gray-500' : 'text-gray-400'}`} />
                                                                <span className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                                    {formatDate(contract.startDate)} - {formatDate(contract.endDate)}
                                                                </span>
                                                            </div>
                                                            {contract.value && (
                                                                <span className={`text-sm font-medium ${isDark ? 'text-emerald-400' : 'text-emerald-600'}`}>
                                                                    {formatCurrency(contract.value, contract.currency)}
                                                                </span>
                                                            )}
                                                            {!contract.isExpired && (
                                                                <span className={`text-xs ${contract.isExpiringSoon ? (isDark ? 'text-amber-400' : 'text-amber-600') : (isDark ? 'text-gray-500' : 'text-gray-400')}`}>
                                                                    {contract.daysRemaining} days remaining
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                    <div className="flex items-center gap-2">
                                                        {contract.documentUrl && (
                                                            <>
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={() => handleViewDocument(contract)}
                                                                    className={isDark ? 'border-[#3d4148]' : ''}
                                                                >
                                                                    <Eye className="w-4 h-4 mr-1" />
                                                                    View
                                                                </Button>
                                                                <Button
                                                                    variant="outline"
                                                                    size="sm"
                                                                    onClick={() => handleDownloadDocument(contract)}
                                                                    className={isDark ? 'border-[#3d4148]' : ''}
                                                                >
                                                                    <Download className="w-4 h-4 mr-1" />
                                                                    Download
                                                                </Button>
                                                            </>
                                                        )}
                                                        <Button
                                                            variant="outline"
                                                            size="sm"
                                                            onClick={() => handleAcknowledge(contract.id)}
                                                            disabled={acknowledging === contract.id}
                                                            className={isDark ? 'border-[#3d4148]' : ''}
                                                        >
                                                            {acknowledging === contract.id ? (
                                                                <Loader2 className="w-4 h-4 animate-spin" />
                                                            ) : (
                                                                <>
                                                                    <FileCheck className="w-4 h-4 mr-1" />
                                                                    Acknowledge
                                                                </>
                                                            )}
                                                        </Button>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="flex flex-col items-center justify-center py-20">
                                    <div className={cn(
                                        "w-20 h-20 rounded-2xl flex items-center justify-center mb-4",
                                        isDark ? 'bg-[#232629]' : 'bg-gray-100'
                                    )}>
                                        <FileText className={`w-10 h-10 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                    </div>
                                    <p className={`font-medium mb-2 ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                        No contracts found
                                    </p>
                                    <p className={`text-sm ${isDark ? 'text-gray-600' : 'text-gray-400'}`}>
                                        Your contracts and agreements will appear here
                                    </p>
                                </div>
                            )}
                        </div>
                    )}
                </main>
            </div>

            {/* Document Preview */}
            <DocumentPreviewModal
                isOpen={previewOpen}
                onClose={() => setPreviewOpen(false)}
                title={previewData?.title || 'Contract Preview'}
                url={previewData?.url || ''}
                onDownload={previewData ? () => handleDownloadDocument(contracts.find(c => c.id === previewData.id) as Contract) : undefined}
            />
        </div>
    );
}
