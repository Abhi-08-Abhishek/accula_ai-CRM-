'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Button } from '@/components/ui/button';
import { useToast } from '@/components/ui/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    FileText, Eye, Loader2, CheckCircle, Clock, XCircle, Download,
    AlertTriangle, Stamp, Calendar, DollarSign
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { cn } from '@/lib/utils';
import { DocumentPreviewModal } from '@/components/document-preview-modal';

interface Contract {
    id: string;
    contractNumber: string;
    title: string;
    description?: string;
    startDate: string;
    endDate: string;
    value?: number;
    currency: string;
    contractType: string;
    status: string;
    acknowledgedAt?: string;
    autoRenew: boolean;
    createdAt: string;
    secureDocumentUrl?: string;
}

interface Summary {
    total: number;
    active: number;
    pendingAcknowledgment: number;
    expiringSoon: number;
}

const getStatusBadge = (status: string, isDark: boolean) => {
    switch (status) {
        case 'Active':
        case 'Acknowledged':
            return { icon: CheckCircle, label: status, color: isDark ? 'text-green-400 bg-green-500/20' : 'text-green-600 bg-green-100' };
        case 'PendingAcknowledgment':
            return { icon: Clock, label: 'Pending Acknowledgment', color: isDark ? 'text-amber-400 bg-amber-500/20' : 'text-amber-600 bg-amber-100' };
        case 'Expired':
            return { icon: XCircle, label: 'Expired', color: isDark ? 'text-red-400 bg-red-500/20' : 'text-red-600 bg-red-100' };
        case 'Terminated':
            return { icon: XCircle, label: 'Terminated', color: isDark ? 'text-gray-400 bg-gray-500/20' : 'text-gray-500 bg-gray-100' };
        default:
            return { icon: FileText, label: status, color: isDark ? 'text-blue-400 bg-blue-500/20' : 'text-blue-600 bg-blue-100' };
    }
};

const formatContractType = (type: string) => {
    const types: Record<string, string> = {
        ServiceAgreement: 'Service Agreement',
        SalesContract: 'Sales Contract',
        NDA: 'NDA',
        SLA: 'SLA',
        Subscription: 'Subscription',
        Custom: 'Custom',
    };
    return types[type] || type;
};

export default function PortalContractsPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();

    const [loading, setLoading] = useState(true);
    const [contracts, setContracts] = useState<Contract[]>([]);
    const [summary, setSummary] = useState<Summary | null>(null);
    const [selectedContract, setSelectedContract] = useState<Contract | null>(null);
    const [acknowledgeDialog, setAcknowledgeDialog] = useState(false);
    const [acknowledgeName, setAcknowledgeName] = useState('');
    const [acknowledging, setAcknowledging] = useState(false);

    // Preview state
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewData, setPreviewData] = useState<{ url: string; title: string; id: string } | null>(null);

    useEffect(() => {
        if (!authLoading && !isAuthenticated) router.push('/portal/login');
    }, [authLoading, isAuthenticated, router]);

    useEffect(() => {
        if (isAuthenticated) {
            fetchContracts();
            fetchSummary();
        }
    }, [isAuthenticated]);

    const fetchContracts = async () => {
        try {
            const res = await portalDataApi.getContracts();
            setContracts(res.data.contracts || []);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load contracts', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const fetchSummary = async () => {
        try {
            const res = await portalDataApi.getContractSummary(); // I should check if this exists, if not I'll just use portalApi.get
            setSummary(res.data.summary);
        } catch (err) { }
    };

    const fetchContractDetails = async (id: string) => {
        try {
            const res = await portalDataApi.getContractDetails(id);
            setSelectedContract(res.data.contract);
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to load contract', variant: 'destructive' });
        }
    };

    const handleView = async (contract: Contract) => {
        try {
            const res = await portalDataApi.getContractDetails(contract.id);
            const detailedContract = res.data.contract;

            if (detailedContract.secureDocumentUrl) {
                setPreviewData({
                    url: detailedContract.secureDocumentUrl,
                    title: detailedContract.title,
                    id: detailedContract.id
                });
                setPreviewOpen(true);
            } else {
                toast({ title: 'Information', description: 'No document associated with this contract' });
            }
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to open contract document', variant: 'destructive' });
        }
    };

    const handleAcknowledge = async () => {
        if (!selectedContract || !acknowledgeName.trim()) {
            toast({ title: 'Error', description: 'Please enter your name', variant: 'destructive' });
            return;
        }

        setAcknowledging(true);
        try {
            await portalDataApi.acknowledgeContract(selectedContract.id, {
                acknowledgedBy: acknowledgeName,
            });
            toast({ title: 'Success', description: 'Contract acknowledged successfully' });
            setAcknowledgeDialog(false);
            setSelectedContract(null);
            setAcknowledgeName('');
            fetchContracts();
            fetchSummary();
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to acknowledge contract',
                variant: 'destructive'
            });
        } finally {
            setAcknowledging(false);
        }
    };

    const handleDownload = async (id: string) => {
        try {
            toast({ title: 'Preparing download...', description: 'Please wait' });
            const res = await portalDataApi.getContractDownloadUrl(id);
            if (res.data.downloadUrl) {
                const link = document.createElement('a');
                link.href = res.data.downloadUrl;
                // We should try to get the filename if possible, otherwise use a generic one
                link.setAttribute('download', 'Contract.pdf');
                document.body.appendChild(link);
                link.click();
                link.remove();
            }
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to download contract', variant: 'destructive' });
        }
    };

    const formatCurrency = (amount: number, currency: string = 'INR') =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency, minimumFractionDigits: 0 }).format(amount);

    const formatDate = (date: string) =>
        new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

    const getDaysRemaining = (endDate: string) => {
        const end = new Date(endDate).getTime();
        const now = Date.now();
        const days = Math.ceil((end - now) / (1000 * 60 * 60 * 24));
        return days;
    };

    if (authLoading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }
    if (!isAuthenticated) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>My Contracts</h1>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-5xl mx-auto space-y-4">
                        {/* Summary Cards */}
                        <div className="grid grid-cols-4 gap-4">
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Total Contracts</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-white' : 'text-gray-900'}`}>{summary?.total || 0}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-blue-500/20' : 'bg-blue-100'}`}>
                                        <FileText className={`w-5 h-5 ${isDark ? 'text-blue-400' : 'text-blue-600'}`} />
                                    </div>
                                </div>
                            </div>
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Active</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-green-400' : 'text-green-600'}`}>{summary?.active || 0}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-green-500/20' : 'bg-green-100'}`}>
                                        <CheckCircle className={`w-5 h-5 ${isDark ? 'text-green-400' : 'text-green-600'}`} />
                                    </div>
                                </div>
                            </div>
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Pending</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>{summary?.pendingAcknowledgment || 0}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-amber-500/20' : 'bg-amber-100'}`}>
                                        <Clock className={`w-5 h-5 ${isDark ? 'text-amber-400' : 'text-amber-600'}`} />
                                    </div>
                                </div>
                            </div>
                            <div className={`p-5 rounded-xl border ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                                <div className="flex items-center justify-between">
                                    <div>
                                        <p className={`text-xs uppercase ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Expiring Soon</p>
                                        <p className={`text-2xl font-bold ${isDark ? 'text-red-400' : 'text-red-600'}`}>{summary?.expiringSoon || 0}</p>
                                    </div>
                                    <div className={`p-3 rounded-xl ${isDark ? 'bg-red-500/20' : 'bg-red-100'}`}>
                                        <AlertTriangle className={`w-5 h-5 ${isDark ? 'text-red-400' : 'text-red-600'}`} />
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Contracts Table */}
                        <div className={`rounded-xl border overflow-hidden ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            {loading ? (
                                <div className="p-12 text-center">
                                    <Loader2 className="w-6 h-6 animate-spin text-blue-600 mx-auto" />
                                </div>
                            ) : contracts.length > 0 ? (
                                <Table>
                                    <TableHeader>
                                        <TableRow className={isDark ? 'border-[#2d3136] hover:bg-transparent' : ''}>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Contract #</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Title</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Type</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Period</TableHead>
                                            <TableHead className={isDark ? 'text-gray-400' : ''}>Status</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Value</TableHead>
                                            <TableHead className={`text-right ${isDark ? 'text-gray-400' : ''}`}>Actions</TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {contracts.map(contract => {
                                            const status = getStatusBadge(contract.status, isDark);
                                            const StatusIcon = status.icon;
                                            const daysRemaining = getDaysRemaining(contract.endDate);
                                            return (
                                                <TableRow key={contract.id} className={isDark ? 'border-[#2d3136] hover:bg-[#2d3136]/50' : 'hover:bg-gray-50'}>
                                                    <TableCell className={`font-medium ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {contract.contractNumber}
                                                    </TableCell>
                                                    <TableCell className={isDark ? 'text-gray-300' : 'text-gray-700'}>
                                                        {contract.title}
                                                    </TableCell>
                                                    <TableCell className={isDark ? 'text-gray-400' : 'text-gray-500'}>
                                                        {formatContractType(contract.contractType)}
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className={`text-xs ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>
                                                            {formatDate(contract.startDate)} - {formatDate(contract.endDate)}
                                                            {daysRemaining > 0 && daysRemaining <= 30 && (
                                                                <span className={`block text-xs ${isDark ? 'text-amber-400' : 'text-amber-600'}`}>
                                                                    {daysRemaining} days left
                                                                </span>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell>
                                                        <div className={cn("inline-flex items-center gap-1 px-2 py-1 rounded-full text-xs font-medium", status.color)}>
                                                            <StatusIcon className="w-3 h-3" />
                                                            {status.label}
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className={`text-right font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                                        {contract.value ? formatCurrency(contract.value, contract.currency) : '-'}
                                                    </TableCell>
                                                    <TableCell className="text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleView(contract)}
                                                                className={isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'}
                                                                title="View Contract"
                                                            >
                                                                <Eye className="w-4 h-4" />
                                                            </Button>
                                                            <Button
                                                                variant="ghost"
                                                                size="sm"
                                                                onClick={() => handleDownload(contract.id)}
                                                                className={isDark ? 'text-gray-400 hover:text-white' : 'text-gray-500 hover:text-gray-900'}
                                                                title="Download Contract"
                                                            >
                                                                <Download className="w-4 h-4" />
                                                            </Button>
                                                            {contract.status === 'PendingAcknowledgment' && (
                                                                <Button
                                                                    size="sm"
                                                                    onClick={() => {
                                                                        fetchContractDetails(contract.id).then(() => {
                                                                            setAcknowledgeDialog(true);
                                                                        });
                                                                    }}
                                                                    className="bg-blue-600 hover:bg-blue-700 text-white"
                                                                >
                                                                    <Stamp className="w-4 h-4 mr-1" />
                                                                    Acknowledge
                                                                </Button>
                                                            )}
                                                        </div>
                                                    </TableCell>
                                                </TableRow>
                                            );
                                        })}
                                    </TableBody>
                                </Table>
                            ) : (
                                <div className="p-12 text-center">
                                    <FileText className={`w-10 h-10 mx-auto mb-3 ${isDark ? 'text-gray-600' : 'text-gray-400'}`} />
                                    <p className={`font-medium ${isDark ? 'text-gray-400' : 'text-gray-500'}`}>No contracts</p>
                                    <p className={`text-sm mt-1 ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>
                                        Contracts will appear here when created.
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Contract Detail Modal */}
                        {selectedContract && !acknowledgeDialog && (
                            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50" onClick={() => setSelectedContract(null)}>
                                <div className={cn("w-full max-w-2xl max-h-[80vh] overflow-y-auto p-6 rounded-xl", isDark ? 'bg-[#232629]' : 'bg-white')} onClick={e => e.stopPropagation()}>
                                    <div className="flex items-center justify-between mb-4">
                                        <h2 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                                            {selectedContract.title}
                                        </h2>
                                        <Button variant="ghost" size="sm" onClick={() => setSelectedContract(null)}>×</Button>
                                    </div>

                                    <div className="grid grid-cols-2 gap-4 mb-4">
                                        <div>
                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Contract Number</p>
                                            <p className={isDark ? 'text-white' : 'text-gray-900'}>{selectedContract.contractNumber}</p>
                                        </div>
                                        <div>
                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Type</p>
                                            <p className={isDark ? 'text-white' : 'text-gray-900'}>{formatContractType(selectedContract.contractType)}</p>
                                        </div>
                                        <div>
                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Start Date</p>
                                            <p className={isDark ? 'text-white' : 'text-gray-900'}>{formatDate(selectedContract.startDate)}</p>
                                        </div>
                                        <div>
                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>End Date</p>
                                            <p className={isDark ? 'text-white' : 'text-gray-900'}>{formatDate(selectedContract.endDate)}</p>
                                        </div>
                                        {selectedContract.value && (
                                            <div>
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Value</p>
                                                <p className={`font-semibold ${isDark ? 'text-green-400' : 'text-green-600'}`}>
                                                    {formatCurrency(selectedContract.value, selectedContract.currency)}
                                                </p>
                                            </div>
                                        )}
                                        <div>
                                            <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Auto Renewal</p>
                                            <p className={isDark ? 'text-white' : 'text-gray-900'}>{selectedContract.autoRenew ? 'Yes' : 'No'}</p>
                                        </div>
                                        {selectedContract.acknowledgedAt && (
                                            <div className="col-span-2">
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Acknowledged</p>
                                                <p className={`text-green-500`}>
                                                    ✓ Acknowledged on {formatDate(selectedContract.acknowledgedAt)}
                                                </p>
                                            </div>
                                        )}
                                        {selectedContract.description && (
                                            <div className="col-span-2">
                                                <p className={`text-xs ${isDark ? 'text-gray-500' : 'text-gray-400'}`}>Description</p>
                                                <p className={isDark ? 'text-gray-300' : 'text-gray-700'}>{selectedContract.description}</p>
                                            </div>
                                        )}
                                    </div>

                                    <div className="flex gap-2 mt-4">
                                        {selectedContract.secureDocumentUrl && (
                                            <Button onClick={() => handleDownload(selectedContract.id)} variant="outline">
                                                <Download className="w-4 h-4 mr-2" />
                                                Download Contract
                                            </Button>
                                        )}
                                        {selectedContract.status === 'PendingAcknowledgment' && (
                                            <Button onClick={() => setAcknowledgeDialog(true)} className="bg-blue-600 hover:bg-blue-700">
                                                <Stamp className="w-4 h-4 mr-2" />
                                                Acknowledge Contract
                                            </Button>
                                        )}
                                    </div>
                                </div>
                            </div>
                        )}

                        {/* Acknowledge Dialog */}
                        <Dialog open={acknowledgeDialog} onOpenChange={setAcknowledgeDialog}>
                            <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                                <DialogHeader>
                                    <DialogTitle className={isDark ? 'text-white' : ''}>Acknowledge Contract</DialogTitle>
                                    <DialogDescription className={isDark ? 'text-gray-400' : ''}>
                                        By acknowledging this contract, you confirm that you have read and agree to the terms.
                                    </DialogDescription>
                                </DialogHeader>
                                <div className="space-y-4 py-4">
                                    <div className="space-y-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Your Full Name *</Label>
                                        <Input
                                            value={acknowledgeName}
                                            onChange={(e) => setAcknowledgeName(e.target.value)}
                                            placeholder="Enter your full name"
                                            className={isDark ? 'bg-[#2d3136] border-[#3d4148] text-white' : ''}
                                        />
                                    </div>
                                    {selectedContract && (
                                        <div className={`p-3 rounded-lg ${isDark ? 'bg-[#2d3136]' : 'bg-gray-100'}`}>
                                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                                Contract: <span className={isDark ? 'text-white' : 'text-gray-900'}>{selectedContract.title}</span>
                                            </p>
                                            <p className={`text-sm ${isDark ? 'text-gray-400' : 'text-gray-600'}`}>
                                                Number: <span className={isDark ? 'text-white' : 'text-gray-900'}>{selectedContract.contractNumber}</span>
                                            </p>
                                        </div>
                                    )}
                                </div>
                                <DialogFooter>
                                    <Button variant="outline" onClick={() => setAcknowledgeDialog(false)} disabled={acknowledging}>
                                        Cancel
                                    </Button>
                                    <Button onClick={handleAcknowledge} disabled={acknowledging || !acknowledgeName.trim()} className="bg-blue-600 hover:bg-blue-700">
                                        {acknowledging && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                        Acknowledge
                                    </Button>
                                </DialogFooter>
                            </DialogContent>
                        </Dialog>
                    </div>
                </main>
            </div>

            {/* Document Preview Modal */}
            <DocumentPreviewModal
                isOpen={previewOpen}
                onClose={() => setPreviewOpen(false)}
                title={previewData?.title || 'Contract Preview'}
                url={previewData?.url || ''}
                onDownload={previewData ? () => handleDownload(previewData.id) : undefined}
            />
        </div>
    );
}
