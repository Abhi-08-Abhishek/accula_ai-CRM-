'use client';

import { useEffect, useState } from 'react';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { useRouter } from 'next/navigation';
import { Sidebar } from '@/components/sidebar';
import { ThemeToggle } from '@/components/theme-toggle';
import { CompanySwitcher } from '@/components/company-switcher';
import { contractApi, customerApi, vendorApi } from '@/lib/api-client';
import { ArrowLeft, Loader2, Upload, FileText, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { useToast } from '@/components/ui/use-toast';
import { cn } from '@/lib/utils';
import { motion } from 'framer-motion';

const contractTypes = [
    { value: 'ServiceAgreement', label: 'Service Agreement' },
    { value: 'SalesContract', label: 'Sales Contract' },
    { value: 'NDA', label: 'NDA' },
    { value: 'SLA', label: 'SLA' },
    { value: 'Subscription', label: 'Subscription' },
    { value: 'Custom', label: 'Custom' },
];

export default function NewContractPage() {
    const { user, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';
    const router = useRouter();
    const { toast } = useToast();

    const [customers, setCustomers] = useState<any[]>([]);
    const [vendors, setVendors] = useState<any[]>([]);
    const [loading, setLoading] = useState(false);
    const [documentFile, setDocumentFile] = useState<File | null>(null);
    const [partyType, setPartyType] = useState<'customer' | 'vendor'>('customer');

    const [form, setForm] = useState({
        customerId: '',
        vendorId: '',
        title: '',
        description: '',
        contractType: 'ServiceAgreement',
        startDate: new Date().toISOString().split('T')[0],
        endDate: '',
        value: '',
        currency: 'INR',
        autoRenew: false,
        renewalNotice: '30',
        internalNotes: ''
    });

    useEffect(() => {
        if (!authLoading && !user) router.push('/login');
    }, [user, authLoading, router]);

    useEffect(() => {
        if (user && activeCompany) {
            fetchCustomers();
            fetchVendors();
        }
    }, [user, activeCompany]);

    const fetchCustomers = async () => {
        try {
            const res = await customerApi.getAll();
            setCustomers(res.data.customers || []);
        } catch (err) {
            console.error('Failed to fetch customers:', err);
        }
    };

    const fetchVendors = async () => {
        try {
            const res = await vendorApi.getAll();
            setVendors(res.data.vendors || []);
        } catch (err) {
            console.error('Failed to fetch vendors:', err);
        }
    };

    const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files && e.target.files[0]) {
            const file = e.target.files[0];
            if (file.type !== 'application/pdf') {
                toast({ title: 'Error', description: 'Only PDF files are allowed', variant: 'destructive' });
                return;
            }
            if (file.size > 10 * 1024 * 1024) {
                toast({ title: 'Error', description: 'File size must be less than 10MB', variant: 'destructive' });
                return;
            }
            setDocumentFile(file);
        }
    };

    const handleSubmit = async (e: React.FormEvent, sendForAcknowledgment: boolean = false) => {
        e.preventDefault();

        const partyId = partyType === 'customer' ? form.customerId : form.vendorId;
        if (!partyId || !form.title || !form.startDate || !form.endDate) {
            toast({ title: 'Error', description: 'Please fill in all required fields', variant: 'destructive' });
            return;
        }

        if (new Date(form.endDate) <= new Date(form.startDate)) {
            toast({ title: 'Error', description: 'End date must be after start date', variant: 'destructive' });
            return;
        }

        setLoading(true);
        try {
            // Create contract
            const contractData: any = {
                title: form.title,
                description: form.description,
                contractType: form.contractType,
                startDate: form.startDate,
                endDate: form.endDate,
                value: form.value ? parseFloat(form.value) : null,
                currency: form.currency,
                autoRenew: form.autoRenew,
                renewalNotice: form.autoRenew && form.renewalNotice ? parseInt(form.renewalNotice) : null,
                internalNotes: form.internalNotes,
            };
            if (partyType === 'customer') {
                contractData.customerId = form.customerId;
            } else {
                contractData.vendorId = form.vendorId;
            }
            const res = await contractApi.create(contractData);

            const contractId = res.data.contract.id;

            // Upload document if provided
            if (documentFile) {
                try {
                    await contractApi.uploadDocument(contractId, documentFile);
                } catch (err) {
                    console.error('Document upload failed:', err);
                    // Continue anyway, contract is created
                }
            }

            // Send for acknowledgment if requested
            if (sendForAcknowledgment) {
                try {
                    await contractApi.sendForAcknowledgment(contractId);
                    toast({ title: 'Success', description: 'Contract created and sent for acknowledgment' });
                } catch (err) {
                    toast({ title: 'Partial Success', description: 'Contract created but failed to send for acknowledgment' });
                }
            } else {
                toast({ title: 'Success', description: 'Contract created as draft' });
            }

            router.push(`/contracts/${contractId}`);
        } catch (err: any) {
            toast({
                title: 'Error',
                description: err.response?.data?.message || 'Failed to create contract',
                variant: 'destructive'
            });
        } finally {
            setLoading(false);
        }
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
                        <Button variant="ghost" size="sm" onClick={() => router.push('/contracts')} className={isDark ? 'text-gray-300 hover:bg-[#2d3136]' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-2" />Back
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>New Contract</h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle />
                        <CompanySwitcher />
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="max-w-3xl mx-auto"
                    >
                        <form onSubmit={(e) => handleSubmit(e, false)}>
                            <div className={cn(
                                "rounded-xl border p-6 space-y-6",
                                isDark ? "bg-[#232629] border-[#2d3136]" : "bg-white border-gray-200"
                            )}>
                                {/* Party Type Toggle */}
                                <div className="space-y-2">
                                    <Label className={isDark ? 'text-gray-300' : ''}>Contract With *</Label>
                                    <div className="flex gap-2">
                                        <Button
                                            type="button"
                                            variant={partyType === 'customer' ? 'default' : 'outline'}
                                            onClick={() => { setPartyType('customer'); setForm({ ...form, vendorId: '' }); }}
                                            className={partyType === 'customer' ? 'bg-purple-600 hover:bg-purple-700' : isDark ? 'border-[#3d4148]' : ''}
                                        >
                                            Customer
                                        </Button>
                                        <Button
                                            type="button"
                                            variant={partyType === 'vendor' ? 'default' : 'outline'}
                                            onClick={() => { setPartyType('vendor'); setForm({ ...form, customerId: '' }); }}
                                            className={partyType === 'vendor' ? 'bg-purple-600 hover:bg-purple-700' : isDark ? 'border-[#3d4148]' : ''}
                                        >
                                            Vendor
                                        </Button>
                                    </div>
                                </div>

                                {/* Customer/Vendor Selection */}
                                {partyType === 'customer' ? (
                                    <div className="space-y-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Customer *</Label>
                                        <Select value={form.customerId} onValueChange={(v) => setForm({ ...form, customerId: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                                <SelectValue placeholder="Select a customer" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {customers.map(c => (
                                                    <SelectItem key={c.id} value={c.id}>{c.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                ) : (
                                    <div className="space-y-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Vendor *</Label>
                                        <Select value={form.vendorId} onValueChange={(v) => setForm({ ...form, vendorId: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                                <SelectValue placeholder="Select a vendor" />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {vendors.map(v => (
                                                    <SelectItem key={v.id} value={v.id}>{v.name}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                )}

                                {/* Title */}
                                <div className="space-y-2">
                                    <Label className={isDark ? 'text-gray-300' : ''}>Contract Title *</Label>
                                    <Input
                                        value={form.title}
                                        onChange={(e) => setForm({ ...form, title: e.target.value })}
                                        placeholder="e.g. Annual Service Agreement"
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>

                                {/* Description */}
                                <div className="space-y-2">
                                    <Label className={isDark ? 'text-gray-300' : ''}>Description</Label>
                                    <Textarea
                                        value={form.description}
                                        onChange={(e) => setForm({ ...form, description: e.target.value })}
                                        placeholder="Brief description of the contract"
                                        rows={3}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>

                                {/* Contract Type */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Contract Type</Label>
                                        <Select value={form.contractType} onValueChange={(v) => setForm({ ...form, contractType: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                {contractTypes.map(t => (
                                                    <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                                                ))}
                                            </SelectContent>
                                        </Select>
                                    </div>
                                    <div className="space-y-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Currency</Label>
                                        <Select value={form.currency} onValueChange={(v) => setForm({ ...form, currency: v })}>
                                            <SelectTrigger className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}>
                                                <SelectValue />
                                            </SelectTrigger>
                                            <SelectContent>
                                                <SelectItem value="INR">INR (₹)</SelectItem>
                                                <SelectItem value="USD">USD ($)</SelectItem>
                                                <SelectItem value="EUR">EUR (€)</SelectItem>
                                            </SelectContent>
                                        </Select>
                                    </div>
                                </div>

                                {/* Dates */}
                                <div className="grid grid-cols-2 gap-4">
                                    <div className="space-y-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Start Date *</Label>
                                        <Input
                                            type="date"
                                            value={form.startDate}
                                            onChange={(e) => setForm({ ...form, startDate: e.target.value })}
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                        />
                                    </div>
                                    <div className="space-y-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>End Date *</Label>
                                        <Input
                                            type="date"
                                            value={form.endDate}
                                            onChange={(e) => setForm({ ...form, endDate: e.target.value })}
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                        />
                                    </div>
                                </div>

                                {/* Value */}
                                <div className="space-y-2">
                                    <Label className={isDark ? 'text-gray-300' : ''}>Contract Value (Optional)</Label>
                                    <Input
                                        type="number"
                                        value={form.value}
                                        onChange={(e) => setForm({ ...form, value: e.target.value })}
                                        placeholder="0.00"
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>

                                {/* Auto Renewal */}
                                <div className={cn(
                                    "flex items-center justify-between p-4 rounded-lg",
                                    isDark ? "bg-[#1a1d21]" : "bg-gray-50"
                                )}>
                                    <div>
                                        <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>Auto Renewal</p>
                                        <p className={cn("text-sm", isDark ? "text-gray-500" : "text-gray-500")}>
                                            Automatically notify before contract expires
                                        </p>
                                    </div>
                                    <Switch
                                        checked={form.autoRenew}
                                        onCheckedChange={(checked) => setForm({ ...form, autoRenew: checked })}
                                    />
                                </div>

                                {form.autoRenew && (
                                    <div className="space-y-2">
                                        <Label className={isDark ? 'text-gray-300' : ''}>Days Before End to Notify</Label>
                                        <Input
                                            type="number"
                                            value={form.renewalNotice}
                                            onChange={(e) => setForm({ ...form, renewalNotice: e.target.value })}
                                            placeholder="30"
                                            className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                        />
                                    </div>
                                )}

                                {/* Document Upload */}
                                <div className="space-y-2">
                                    <Label className={isDark ? 'text-gray-300' : ''}>Contract Document (PDF)</Label>
                                    {documentFile ? (
                                        <div className={cn(
                                            "flex items-center gap-3 p-3 rounded-lg",
                                            isDark ? "bg-[#1a1d21]" : "bg-gray-50"
                                        )}>
                                            <FileText className="w-8 h-8 text-blue-500" />
                                            <div className="flex-1">
                                                <p className={cn("font-medium", isDark ? "text-white" : "text-gray-900")}>{documentFile.name}</p>
                                                <p className={cn("text-xs", isDark ? "text-gray-500" : "text-gray-400")}>
                                                    {(documentFile.size / 1024 / 1024).toFixed(2)} MB
                                                </p>
                                            </div>
                                            <Button variant="ghost" size="sm" onClick={() => setDocumentFile(null)}>
                                                <X className="w-4 h-4" />
                                            </Button>
                                        </div>
                                    ) : (
                                        <label className={cn(
                                            "flex flex-col items-center justify-center p-6 border-2 border-dashed rounded-lg cursor-pointer transition-colors",
                                            isDark ? "border-[#3d4148] hover:border-blue-500" : "border-gray-300 hover:border-blue-500"
                                        )}>
                                            <Upload className={cn("w-8 h-8 mb-2", isDark ? "text-gray-500" : "text-gray-400")} />
                                            <p className={cn("text-sm", isDark ? "text-gray-400" : "text-gray-500")}>
                                                Click to upload PDF (max 10MB)
                                            </p>
                                            <input type="file" accept=".pdf" onChange={handleFileChange} className="hidden" />
                                        </label>
                                    )}
                                </div>

                                {/* Internal Notes */}
                                <div className="space-y-2">
                                    <Label className={isDark ? 'text-gray-300' : ''}>Internal Notes (Not visible to customer)</Label>
                                    <Textarea
                                        value={form.internalNotes}
                                        onChange={(e) => setForm({ ...form, internalNotes: e.target.value })}
                                        placeholder="Private notes for your team"
                                        rows={2}
                                        className={isDark ? 'bg-[#1a1d21] border-[#2d3136]' : ''}
                                    />
                                </div>
                            </div>

                            {/* Actions */}
                            <div className="flex justify-end gap-3 mt-6">
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={() => router.push('/contracts')}
                                    disabled={loading}
                                    className={isDark ? 'border-[#3d4148]' : ''}
                                >
                                    Cancel
                                </Button>
                                <Button
                                    type="submit"
                                    variant="outline"
                                    disabled={loading}
                                    className={isDark ? 'border-[#3d4148]' : ''}
                                >
                                    {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                    Save as Draft
                                </Button>
                                <Button
                                    type="button"
                                    onClick={(e) => handleSubmit(e, true)}
                                    disabled={loading}
                                    className="bg-blue-600 hover:bg-blue-700"
                                >
                                    {loading && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
                                    Save & Send
                                </Button>
                            </div>
                        </form>
                    </motion.div>
                </main>
            </div>
        </div>
    );
}
