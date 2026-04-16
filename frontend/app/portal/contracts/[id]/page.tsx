'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { useTheme } from '@/contexts/theme-context';
import { usePortalAuth } from '@/contexts/portal-auth-context';
import { PortalSidebar } from '@/components/portal-sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import {
    ArrowLeft, Loader2, FileText, Download, CheckCircle, Clock, XCircle,
    Calendar, Building2, Stamp, AlertTriangle, Eye
} from 'lucide-react';
import { portalDataApi } from '@/lib/portal-api';;
import { format } from 'date-fns';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';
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
    secureDocumentUrl?: string;
    acknowledgedAt?: string;
    acknowledgedBy?: string;
    autoRenew: boolean;
    createdAt: string;
}

const statusConfig: Record<string, { color: string; bg: string; icon: any; text: string }> = {
    Active: { color: 'text-green-600', bg: 'bg-green-100', icon: CheckCircle, text: 'Active' },
    PendingAcknowledgment: { color: 'text-amber-600', bg: 'bg-amber-100', icon: Clock, text: 'Pending Acknowledgment' },
    Acknowledged: { color: 'text-blue-600', bg: 'bg-blue-100', icon: CheckCircle, text: 'Acknowledged' },
    Expired: { color: 'text-red-600', bg: 'bg-red-100', icon: XCircle, text: 'Expired' },
    Terminated: { color: 'text-gray-500', bg: 'bg-gray-200', icon: XCircle, text: 'Terminated' },
};

const contractTypes: Record<string, string> = {
    ServiceAgreement: 'Service Agreement',
    SalesContract: 'Sales Contract',
    NDA: 'NDA',
    SLA: 'SLA',
    Subscription: 'Subscription',
    Custom: 'Custom',
};

export default function PortalContractDetailPage() {
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const { isAuthenticated, loading: authLoading, logout } = usePortalAuth();
    const contractId = params.id as string;

    const [contract, setContract] = useState<Contract | null>(null);
    const [loading, setLoading] = useState(true);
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
        if (isAuthenticated && contractId) fetchContract();
    }, [isAuthenticated, contractId]);

    const fetchContract = async () => {
        try {
            setLoading(true);
            const res = await portalDataApi.getContractDetails(contractId);
            setContract(res.data.contract);
        } catch (err: any) {
            if (err.response?.status === 401) logout();
            else toast({ title: 'Error', description: 'Failed to load contract', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleAcknowledge = async () => {
        if (!acknowledgeName.trim()) {
            toast({ title: 'Error', description: 'Please enter your full name', variant: 'destructive' });
            return;
        }

        setAcknowledging(true);
        try {
            await portalDataApi.acknowledgeContract(contractId, {
                acknowledgedBy: acknowledgeName
            });
            toast({ title: 'Success', description: 'Contract acknowledged successfully' });
            setAcknowledgeDialog(false);
            setAcknowledgeName('');
            fetchContract();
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

    const handleDownload = async () => {
        try {
            toast({ title: 'Preparing download...', description: 'Please wait' });
            const res = await portalDataApi.getContractDownloadUrl(contractId);
            if (res.data.downloadUrl) {
                const link = document.createElement('a');
                link.href = res.data.downloadUrl;
                link.setAttribute('download', `${contract?.contractNumber || 'Contract'}.pdf`);
                document.body.appendChild(link);
                link.click();
                link.remove();
            }
        } catch (err) {
            toast({ title: 'Error', description: 'Failed to download contract', variant: 'destructive' });
        }
    };

    const handleView = () => {
        if (!contract) return;
        setPreviewData({
            url: contract.secureDocumentUrl || '',
            title: contract.title,
            id: contract.id
        });
        setPreviewOpen(true);
    };

    const formatCurrency = (amount: number, currency: string = 'INR') =>
        new Intl.NumberFormat('en-IN', { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);

    const getDaysRemaining = (endDate: string) => {
        const end = new Date(endDate).getTime();
        const now = Date.now();
        return Math.ceil((end - now) / (1000 * 60 * 60 * 24));
    };

    if (authLoading || loading) {
        return (
            <div className={`min-h-screen flex items-center justify-center ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!isAuthenticated || !contract) return null;

    const statusCfg = statusConfig[contract.status] || statusConfig.Active;
    const StatusIcon = statusCfg.icon;
    const daysRemaining = getDaysRemaining(contract.endDate);

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <PortalSidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.push('/portal/contracts')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-2" />Back
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{contract.contractNumber}</h1>
                        <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium", statusCfg.bg, statusCfg.color)}>
                            <StatusIcon size={12} />{statusCfg.text}
                        </span>
                    </div>
                    <ThemeToggle />
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-3xl mx-auto space-y-6">
                        {/* Pending Acknowledgment Banner */}
                        {contract.status === 'PendingAcknowledgment' && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={cn(
                                    "flex items-center justify-between p-4 rounded-xl border",
                                    isDark ? "bg-amber-500/10 border-amber-500/30" : "bg-amber-50 border-amber-200"
                                )}
                            >
                                <div className="flex items-center gap-3">
                                    <Clock className={isDark ? "text-amber-400" : "text-amber-600"} />
                                    <div>
                                        <p className={cn("font-medium", isDark ? "text-amber-300" : "text-amber-800")}>
                                            This contract requires your acknowledgment
                                        </p>
                                        <p className={cn("text-sm", isDark ? "text-amber-400/70" : "text-amber-600")}>
                                            Please review and acknowledge to proceed
                                        </p>
                                    </div>
                                </div>
                                <Button onClick={() => setAcknowledgeDialog(true)} className="bg-amber-600 hover:bg-amber-700">
                                    <Stamp className="w-4 h-4 mr-2" />Acknowledge
                                </Button>
                            </motion.div>
                        )}

                        {/* Expiry Alert */}
                        {daysRemaining > 0 && daysRemaining <= 30 && ['Active', 'Acknowledged'].includes(contract.status) && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={cn(
                                    "flex items-center gap-3 p-4 rounded-xl border",
                                    isDark ? "bg-red-500/10 border-red-500/30" : "bg-red-50 border-red-200"
                                )}
                            >
                                <AlertTriangle className={isDark ? "text-red-400" : "text-red-600"} />
                                <p className={cn("text-sm", isDark ? "text-red-300" : "text-red-700")}>
                                    This contract expires in <strong>{daysRemaining} days</strong>
                                </p>
                            </motion.div>
                        )}

                        {/* Contract Details */}
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={cn("rounded-xl border p-6", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                        >
                            <h2 className={cn("text-xl font-bold mb-2", isDark ? "text-white" : "text-gray-900")}>{contract.title}</h2>
                            {contract.description && (
                                <p className={cn("mb-6", isDark ? "text-gray-400" : "text-gray-600")}>{contract.description}</p>
                            )}

                            <div className="grid grid-cols-2 gap-x-8 gap-y-4">
                                <div>
                                    <p className={cn("text-xs uppercase tracking-wide mb-1", isDark ? "text-gray-500" : "text-gray-400")}>Contract Type</p>
                                    <p className={isDark ? "text-white" : "text-gray-900"}>{contractTypes[contract.contractType] || contract.contractType}</p>
                                </div>
                                <div>
                                    <p className={cn("text-xs uppercase tracking-wide mb-1", isDark ? "text-gray-500" : "text-gray-400")}>Value</p>
                                    <p className={cn("font-semibold", isDark ? "text-green-400" : "text-green-600")}>
                                        {contract.value ? formatCurrency(contract.value, contract.currency) : '-'}
                                    </p>
                                </div>
                                <div>
                                    <p className={cn("text-xs uppercase tracking-wide mb-1", isDark ? "text-gray-500" : "text-gray-400")}>Start Date</p>
                                    <div className="flex items-center gap-2">
                                        <Calendar className={cn("w-4 h-4", isDark ? "text-gray-500" : "text-gray-400")} />
                                        <p className={isDark ? "text-white" : "text-gray-900"}>{format(new Date(contract.startDate), 'dd MMM yyyy')}</p>
                                    </div>
                                </div>
                                <div>
                                    <p className={cn("text-xs uppercase tracking-wide mb-1", isDark ? "text-gray-500" : "text-gray-400")}>End Date</p>
                                    <div className="flex items-center gap-2">
                                        <Calendar className={cn("w-4 h-4", isDark ? "text-gray-500" : "text-gray-400")} />
                                        <p className={isDark ? "text-white" : "text-gray-900"}>{format(new Date(contract.endDate), 'dd MMM yyyy')}</p>
                                    </div>
                                </div>
                                <div>
                                    <p className={cn("text-xs uppercase tracking-wide mb-1", isDark ? "text-gray-500" : "text-gray-400")}>Auto Renewal</p>
                                    <p className={isDark ? "text-white" : "text-gray-900"}>{contract.autoRenew ? 'Yes' : 'No'}</p>
                                </div>
                            </div>
                        </motion.div>

                        {/* Acknowledgment Info */}
                        {contract.acknowledgedAt && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                                className={cn(
                                    "rounded-xl border p-6",
                                    isDark ? "bg-green-500/10 border-green-500/30" : "bg-green-50 border-green-200"
                                )}
                            >
                                <h3 className={cn("text-sm font-semibold mb-4 flex items-center gap-2", isDark ? "text-green-400" : "text-green-700")}>
                                    <CheckCircle className="w-4 h-4" /> ACKNOWLEDGMENT CONFIRMED
                                </h3>
                                <div className="grid grid-cols-2 gap-4">
                                    <div>
                                        <p className={cn("text-xs", isDark ? "text-green-400/70" : "text-green-600/70")}>Acknowledged By</p>
                                        <p className={cn("font-medium", isDark ? "text-green-300" : "text-green-800")}>{contract.acknowledgedBy}</p>
                                    </div>
                                    <div>
                                        <p className={cn("text-xs", isDark ? "text-green-400/70" : "text-green-600/70")}>Date & Time</p>
                                        <p className={cn("font-medium", isDark ? "text-green-300" : "text-green-800")}>
                                            {format(new Date(contract.acknowledgedAt), 'dd MMM yyyy, HH:mm')}
                                        </p>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Document Download */}
                        {contract.secureDocumentUrl && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.15 }}
                                className={cn("rounded-xl border p-6", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                            >
                                <h3 className={cn("text-sm font-semibold mb-4", isDark ? "text-gray-400" : "text-gray-500")}>CONTRACT DOCUMENT</h3>
                                <div className="flex items-center gap-4">
                                    <div className={cn("p-3 rounded-lg", isDark ? "bg-red-500/20" : "bg-red-100")}>
                                        <FileText className={isDark ? "text-red-400" : "text-red-600"} />
                                    </div>
                                    <div className="flex-1">
                                        <p className={isDark ? "text-white" : "text-gray-900"}>{contract.title}</p>
                                        <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>PDF Document</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button onClick={handleView} variant="outline" className={isDark ? "border-[#3d4148]" : ""}>
                                            <Eye className="w-4 h-4 mr-2" />View
                                        </Button>
                                        <Button onClick={handleDownload} className="bg-blue-600 hover:bg-blue-700">
                                            <Download className="w-4 h-4 mr-2" />Download
                                        </Button>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Actions */}
                        <div className="flex justify-end gap-3">
                            <Button variant="outline" onClick={() => router.push('/portal/contracts')} className={isDark ? 'border-[#3d4148]' : ''}>
                                Back to Contracts
                            </Button>
                            {contract.status === 'PendingAcknowledgment' && (
                                <Button onClick={() => setAcknowledgeDialog(true)} className="bg-blue-600 hover:bg-blue-700">
                                    <Stamp className="w-4 h-4 mr-2" />Acknowledge Contract
                                </Button>
                            )}
                        </div>
                    </div>
                </main>
            </div>

            {/* Acknowledge Dialog */}
            <Dialog open={acknowledgeDialog} onOpenChange={setAcknowledgeDialog}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Acknowledge Contract</DialogTitle>
                        <DialogDescription className={isDark ? 'text-gray-400' : ''}>
                            By acknowledging, you confirm that you have read and agree to the terms and conditions of this contract.
                        </DialogDescription>
                    </DialogHeader>
                    <div className="space-y-4 py-4">
                        <div className={cn("p-4 rounded-lg", isDark ? "bg-[#1a1d21]" : "bg-gray-50")}>
                            <p className={cn("text-sm font-medium", isDark ? "text-white" : "text-gray-900")}>{contract.title}</p>
                            <p className={cn("text-xs mt-1", isDark ? "text-gray-500" : "text-gray-500")}>{contract.contractNumber}</p>
                        </div>
                        <div className="space-y-2">
                            <Label className={isDark ? 'text-gray-300' : ''}>Your Full Name *</Label>
                            <Input
                                value={acknowledgeName}
                                onChange={(e) => setAcknowledgeName(e.target.value)}
                                placeholder="Enter your full legal name"
                                className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                            />
                            <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                This will be recorded as your digital signature
                            </p>
                        </div>
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setAcknowledgeDialog(false)} disabled={acknowledging} className={isDark ? 'border-[#3d4148]' : ''}>
                            Cancel
                        </Button>
                        <Button onClick={handleAcknowledge} disabled={acknowledging || !acknowledgeName.trim()} className="bg-blue-600 hover:bg-blue-700">
                            {acknowledging && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Confirm Acknowledgment
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Document Preview Modal */}
            <DocumentPreviewModal
                isOpen={previewOpen}
                onClose={() => setPreviewOpen(false)}
                title={previewData?.title || 'Contract Preview'}
                url={previewData?.url || ''}
                onDownload={previewData ? () => handleDownload() : undefined}
            />
        </div>
    );
}
