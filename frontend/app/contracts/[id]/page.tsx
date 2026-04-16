'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter, useParams } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { contractApi } from '@/lib/api-client';
import Link from 'next/link';
import {
    ArrowLeft, Loader2, Edit, Send, Download, Upload, CheckCircle, Clock,
    XCircle, FileText, Calendar, Building2, User, AlertTriangle, MoreVertical, Eye
} from 'lucide-react';
import { format } from 'date-fns';
import { motion } from 'framer-motion';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { useToast } from '@/components/ui/use-toast';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter, DialogDescription } from '@/components/ui/dialog';
import { Textarea } from '@/components/ui/textarea';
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
    documentUrl?: string;
    secureDocumentUrl?: string;
    acknowledgedAt?: string;
    acknowledgedBy?: string;
    acknowledgeIp?: string;
    autoRenew: boolean;
    renewalNotice?: number;
    internalNotes?: string;
    createdAt: string;
    customer?: {
        id: string;
        name: string;
        email?: string;
        phone?: string;
    } | null;
}

const statusConfig: Record<string, { color: string; bg: string; icon: any; text: string }> = {
    Draft: { color: 'text-gray-600', bg: 'bg-gray-100', icon: FileText, text: 'Draft' },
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

export default function ContractDetailPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const params = useParams();
    const { toast } = useToast();
    const contractId = params.id as string;

    const [contract, setContract] = useState<Contract | null>(null);
    const [loading, setLoading] = useState(true);
    const [actionLoading, setActionLoading] = useState(false);
    const [terminateDialog, setTerminateDialog] = useState(false);
    const [terminateReason, setTerminateReason] = useState('');
    const [uploadFile, setUploadFile] = useState<File | null>(null);
    const [uploadDialog, setUploadDialog] = useState(false);

    // Preview state
    const [previewOpen, setPreviewOpen] = useState(false);
    const [previewData, setPreviewData] = useState<{ url: string; title: string; id: string } | null>(null);

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany && contractId) fetchContract();
    }, [user, activeCompany, contractId]);

    const fetchContract = async () => {
        try {
            setLoading(true);
            const res = await contractApi.getById(contractId);
            setContract(res.data.contract);
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to load contract', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleSendForAcknowledgment = async () => {
        setActionLoading(true);
        try {
            await contractApi.sendForAcknowledgment(contractId);
            toast({ title: 'Success', description: 'Contract sent for acknowledgment' });
            fetchContract();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleActivate = async () => {
        setActionLoading(true);
        try {
            await contractApi.activate(contractId);
            toast({ title: 'Success', description: 'Contract activated' });
            fetchContract();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleTerminate = async () => {
        setActionLoading(true);
        try {
            await contractApi.terminate(contractId, terminateReason);
            toast({ title: 'Contract Terminated' });
            setTerminateDialog(false);
            fetchContract();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleUploadDocument = async () => {
        if (!uploadFile) return;
        setActionLoading(true);
        try {
            await contractApi.uploadDocument(contractId, uploadFile);
            toast({ title: 'Success', description: 'Document uploaded' });
            setUploadDialog(false);
            setUploadFile(null);
            fetchContract();
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed', variant: 'destructive' });
        } finally {
            setActionLoading(false);
        }
    };

    const handleDownload = async () => {
        if (!contract) return;
        try {
            const res = await contractApi.getDownloadUrl(contract.id);
            const downloadUrl = res.data.downloadUrl;
            if (downloadUrl) {
                const link = document.createElement('a');
                link.href = downloadUrl;
                link.setAttribute('download', `${contract.contractNumber}.pdf`);
                document.body.appendChild(link);
                link.click();
                link.remove();
            }
        } catch (err: any) {
            toast({ title: 'Error', description: 'Failed to generate download link', variant: 'destructive' });
        }
    };

    const handleView = () => {
        if (!contract?.secureDocumentUrl) return;
        setPreviewData({
            url: contract.secureDocumentUrl,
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
            <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
                <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
            </div>
        );
    }

    if (!user || !contract) return null;

    const statusCfg = statusConfig[contract.status] || statusConfig.Draft;
    const StatusIcon = statusCfg.icon;
    const daysRemaining = getDaysRemaining(contract.endDate);

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                {/* Header */}
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.push('/contracts')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-2" />Back
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <div>
                            <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>{contract.contractNumber}</h1>
                        </div>
                        <span className={cn("inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium", statusCfg.bg, statusCfg.color)}>
                            <StatusIcon size={12} />{statusCfg.text}
                        </span>
                    </div>
                    <div className="flex items-center gap-3">
                        {/* Actions based on status */}
                        {contract.status === 'Draft' && (
                            <>
                                <Link href={`/contracts/${contract.id}/edit`}>
                                    <Button variant="outline" size="sm" className={isDark ? 'border-[#3d4148]' : ''}><Edit className="w-4 h-4 mr-1.5" />Edit</Button>
                                </Link>
                                <Button size="sm" onClick={handleSendForAcknowledgment} disabled={actionLoading} className="bg-blue-600 hover:bg-blue-700">
                                    <Send className="w-4 h-4 mr-1.5" />Send for Acknowledgment
                                </Button>
                            </>
                        )}
                        {contract.status === 'Acknowledged' && (
                            <Button size="sm" onClick={handleActivate} disabled={actionLoading} className="bg-green-600 hover:bg-green-700">
                                <CheckCircle className="w-4 h-4 mr-1.5" />Activate Contract
                            </Button>
                        )}
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button variant="outline" size="sm" className={isDark ? 'border-[#3d4148]' : ''}><MoreVertical className="w-4 h-4" /></Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end">
                                <DropdownMenuItem onClick={() => setUploadDialog(true)}>
                                    <Upload className="w-4 h-4 mr-2" />Upload Document
                                </DropdownMenuItem>
                                {contract.secureDocumentUrl && (
                                    <>
                                        <DropdownMenuItem onClick={handleView}>
                                            <Eye className="w-4 h-4 mr-2 text-blue-400" />Preview Document
                                        </DropdownMenuItem>
                                        <DropdownMenuItem onClick={handleDownload}>
                                            <Download className="w-4 h-4 mr-2 text-green-400" />Download PDF
                                        </DropdownMenuItem>
                                    </>
                                )}
                                {['Active', 'Acknowledged'].includes(contract.status) && (
                                    <>
                                        <DropdownMenuSeparator />
                                        <DropdownMenuItem onClick={() => setTerminateDialog(true)} className="text-red-500">
                                            <XCircle className="w-4 h-4 mr-2" />Terminate Contract
                                        </DropdownMenuItem>
                                    </>
                                )}
                            </DropdownMenuContent>
                        </DropdownMenu>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <div className="max-w-4xl mx-auto space-y-6">
                        {/* Expiry Alert */}
                        {daysRemaining > 0 && daysRemaining <= 30 && ['Active', 'Acknowledged'].includes(contract.status) && (
                            <motion.div
                                initial={{ opacity: 0, y: -10 }}
                                animate={{ opacity: 1, y: 0 }}
                                className={cn(
                                    "flex items-center gap-3 p-4 rounded-xl border",
                                    isDark ? "bg-amber-500/10 border-amber-500/30" : "bg-amber-50 border-amber-200"
                                )}
                            >
                                <AlertTriangle className={isDark ? "text-amber-400" : "text-amber-600"} />
                                <p className={cn("text-sm", isDark ? "text-amber-300" : "text-amber-700")}>
                                    This contract expires in <strong>{daysRemaining} days</strong> ({format(new Date(contract.endDate), 'dd MMM yyyy')})
                                </p>
                            </motion.div>
                        )}

                        {/* Contract Details */}
                        <motion.div
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            className={cn("rounded-xl border p-6", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                        >
                            <h2 className={cn("text-xl font-bold mb-4", isDark ? "text-white" : "text-gray-900")}>{contract.title}</h2>
                            {contract.description && (
                                <p className={cn("mb-4", isDark ? "text-gray-400" : "text-gray-600")}>{contract.description}</p>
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
                                    <p className={isDark ? "text-white" : "text-gray-900"}>{format(new Date(contract.startDate), 'dd MMM yyyy')}</p>
                                </div>
                                <div>
                                    <p className={cn("text-xs uppercase tracking-wide mb-1", isDark ? "text-gray-500" : "text-gray-400")}>End Date</p>
                                    <p className={isDark ? "text-white" : "text-gray-900"}>{format(new Date(contract.endDate), 'dd MMM yyyy')}</p>
                                </div>
                                <div>
                                    <p className={cn("text-xs uppercase tracking-wide mb-1", isDark ? "text-gray-500" : "text-gray-400")}>Auto Renewal</p>
                                    <p className={isDark ? "text-white" : "text-gray-900"}>
                                        {contract.autoRenew ? `Yes (${contract.renewalNotice} days notice)` : 'No'}
                                    </p>
                                </div>
                                <div>
                                    <p className={cn("text-xs uppercase tracking-wide mb-1", isDark ? "text-gray-500" : "text-gray-400")}>Created</p>
                                    <p className={isDark ? "text-white" : "text-gray-900"}>{format(new Date(contract.createdAt), 'dd MMM yyyy')}</p>
                                </div>
                            </div>
                        </motion.div>

                        {/* Customer */}
                        {contract.customer && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.1 }}
                                className={cn("rounded-xl border p-6", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                            >
                                <h3 className={cn("text-sm font-semibold mb-4", isDark ? "text-gray-400" : "text-gray-500")}>CUSTOMER</h3>
                                <div className="flex items-center gap-4">
                                    <div className={cn(
                                        "w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold",
                                        isDark ? "bg-blue-500/20 text-blue-400" : "bg-blue-100 text-blue-600"
                                    )}>
                                        {contract.customer.name?.charAt(0)?.toUpperCase() || '?'}
                                    </div>
                                    <div>
                                        <Link href={`/customers/${contract.customer.id}`} className={cn("font-semibold hover:underline", isDark ? "text-white" : "text-gray-900")}>
                                            {contract.customer.name || 'Unknown Customer'}
                                        </Link>
                                        <p className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-500")}>{contract.customer.email || '-'}</p>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Acknowledgment */}
                        {contract.acknowledgedAt && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.15 }}
                                className={cn(
                                    "rounded-xl border p-6",
                                    isDark ? "bg-green-500/10 border-green-500/30" : "bg-green-50 border-green-200"
                                )}
                            >
                                <h3 className={cn("text-sm font-semibold mb-4 flex items-center gap-2", isDark ? "text-green-400" : "text-green-700")}>
                                    <CheckCircle className="w-4 h-4" /> ACKNOWLEDGED
                                </h3>
                                <div className="grid grid-cols-3 gap-4">
                                    <div>
                                        <p className={cn("text-xs", isDark ? "text-green-400/70" : "text-green-600/70")}>Acknowledged By</p>
                                        <p className={isDark ? "text-green-300" : "text-green-800"}>{contract.acknowledgedBy}</p>
                                    </div>
                                    <div>
                                        <p className={cn("text-xs", isDark ? "text-green-400/70" : "text-green-600/70")}>Date</p>
                                        <p className={isDark ? "text-green-300" : "text-green-800"}>
                                            {format(new Date(contract.acknowledgedAt), 'dd MMM yyyy, HH:mm')}
                                        </p>
                                    </div>
                                    <div>
                                        <p className={cn("text-xs", isDark ? "text-green-400/70" : "text-green-600/70")}>IP Address</p>
                                        <p className={isDark ? "text-green-300" : "text-green-800"}>{contract.acknowledgeIp || 'N/A'}</p>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Document */}
                        {contract.secureDocumentUrl && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.2 }}
                                className={cn("rounded-xl border p-6", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                            >
                                <h3 className={cn("text-sm font-semibold mb-4", isDark ? "text-gray-400" : "text-gray-500")}>CONTRACT DOCUMENT</h3>
                                <div className="flex items-center gap-4">
                                    <div className={cn("p-3 rounded-lg", isDark ? "bg-red-500/20" : "bg-red-100")}>
                                        <FileText className={isDark ? "text-red-400" : "text-red-600"} />
                                    </div>
                                    <div className="flex-1">
                                        <p className={isDark ? "text-white" : "text-gray-900"}>Contract PDF</p>
                                        <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>Click to view or download</p>
                                    </div>
                                    <div className="flex gap-2">
                                        <Button
                                            variant="outline"
                                            onClick={handleView}
                                            className={isDark ? "border-[#3d4148]" : ""}
                                        >
                                            <Eye className="w-4 h-4 mr-2" />View
                                        </Button>
                                        <Button
                                            variant="outline"
                                            onClick={handleDownload}
                                            className={isDark ? "border-[#3d4148]" : ""}
                                        >
                                            <Download className="w-4 h-4 mr-2" />Download
                                        </Button>
                                    </div>
                                </div>
                            </motion.div>
                        )}

                        {/* Internal Notes */}
                        {contract.internalNotes && (
                            <motion.div
                                initial={{ opacity: 0, y: 10 }}
                                animate={{ opacity: 1, y: 0 }}
                                transition={{ delay: 0.25 }}
                                className={cn("rounded-xl border p-6", isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200")}
                            >
                                <h3 className={cn("text-sm font-semibold mb-4", isDark ? "text-gray-400" : "text-gray-500")}>INTERNAL NOTES</h3>
                                <p className={cn("whitespace-pre-wrap", isDark ? "text-gray-300" : "text-gray-600")}>{contract.internalNotes}</p>
                            </motion.div>
                        )}
                    </div>
                </main>
            </div>

            {/* Terminate Dialog */}
            <Dialog open={terminateDialog} onOpenChange={setTerminateDialog}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Terminate Contract</DialogTitle>
                        <DialogDescription className={isDark ? 'text-gray-400' : ''}>
                            This action cannot be undone. The customer will be notified.
                        </DialogDescription>
                    </DialogHeader>
                    <Textarea
                        value={terminateReason}
                        onChange={(e) => setTerminateReason(e.target.value)}
                        placeholder="Reason for termination (optional)"
                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                    />
                    <DialogFooter>
                        <Button variant="outline" onClick={() => setTerminateDialog(false)} className={isDark ? 'border-[#3d4148]' : ''}>
                            Cancel
                        </Button>
                        <Button variant="destructive" onClick={handleTerminate} disabled={actionLoading}>
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Terminate
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            {/* Upload Dialog */}
            <Dialog open={uploadDialog} onOpenChange={setUploadDialog}>
                <DialogContent className={isDark ? 'bg-[#232629] border-[#2d3136]' : ''}>
                    <DialogHeader>
                        <DialogTitle className={isDark ? 'text-white' : ''}>Upload Contract Document</DialogTitle>
                        <DialogDescription className={isDark ? 'text-gray-400' : ''}>
                            Upload a PDF document for this contract. This will replace any existing document.
                        </DialogDescription>
                    </DialogHeader>
                    <div className={cn(
                        "flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-lg",
                        isDark ? "border-[#3d4148]" : "border-gray-300"
                    )}>
                        {uploadFile ? (
                            <div className="text-center">
                                <FileText className={cn("w-8 h-8 mx-auto mb-2", isDark ? "text-blue-400" : "text-blue-600")} />
                                <p className={isDark ? "text-white" : "text-gray-900"}>{uploadFile.name}</p>
                                <Button variant="ghost" size="sm" onClick={() => setUploadFile(null)} className="mt-2">
                                    Remove
                                </Button>
                            </div>
                        ) : (
                            <label className="cursor-pointer text-center">
                                <Upload className={cn("w-8 h-8 mx-auto mb-2", isDark ? "text-gray-500" : "text-gray-400")} />
                                <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>Click to select PDF (max 10MB)</p>
                                <input
                                    type="file"
                                    accept=".pdf"
                                    onChange={(e) => e.target.files?.[0] && setUploadFile(e.target.files[0])}
                                    className="hidden"
                                />
                            </label>
                        )}
                    </div>
                    <DialogFooter>
                        <Button variant="outline" onClick={() => { setUploadDialog(false); setUploadFile(null); }} className={isDark ? 'border-[#3d4148]' : ''}>
                            Cancel
                        </Button>
                        <Button onClick={handleUploadDocument} disabled={actionLoading || !uploadFile}>
                            {actionLoading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                            Upload
                        </Button>
                    </DialogFooter>
                </DialogContent>
            </Dialog>

            <DocumentPreviewModal
                isOpen={previewOpen}
                onClose={() => setPreviewOpen(false)}
                title={previewData?.title || 'Contract Preview'}
                url={previewData?.url || ''}
                onDownload={previewData ? handleDownload : undefined}
            />
        </div>
    );
}
