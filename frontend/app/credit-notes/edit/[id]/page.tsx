'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/auth-context';
import { useTheme } from '@/contexts/theme-context';
import { Sidebar } from '@/components/sidebar';
import { CompanySwitcher } from '@/components/company-switcher';
import { ThemeToggle } from '@/components/theme-toggle';
import ChatWidget from "@/components/ai-chat/ChatWidget";
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/components/ui/use-toast';
import { Textarea } from '@/components/ui/textarea';
import { creditNoteApi } from '@/lib/api-client';
import { ArrowLeft, Save, Loader2 } from 'lucide-react';
import { motion } from 'framer-motion';

export default function EditCreditNotePage() {
    const params = useParams();
    const router = useRouter();
    const { toast } = useToast();
    const { user, employee, activeCompany, loading: authLoading } = useAuth();
    const { theme } = useTheme();
    const isDark = theme === 'dark';

    const creditNoteId = params.id as string;
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);

    const [formData, setFormData] = useState({
        creditNoteNumber: '',
        referenceNumber: '',
        reason: '',
        notes: '',
        // Shipping Address
        shippingName: '', shippingAddress: '', shippingCity: '', shippingState: '',
        shippingPincode: '', shippingGstin: '', shippingPhone: '',
        // Transport Details
        vehicleNumber: '', driverName: '', driverLicense: '', driverMobile: '',
        truckOwner: '', engineNumber: '', chassisNumber: '', transporterName: '',
        transporterPhone: '', biltyNumber: '', saleOrderNumber: '',
        reverseCharge: false, salesPersonName: '',
    });

    useEffect(() => { if (!authLoading && !user && !employee) router.push('/login'); }, [authLoading, user, employee]);

    useEffect(() => {
        if ((user || employee) && activeCompany && creditNoteId) {
            fetchCreditNote();
        }
    }, [user, employee, activeCompany, creditNoteId]);

    const fetchCreditNote = async () => {
        setLoading(true);
        try {
            const res = await creditNoteApi.getById(creditNoteId);
            const creditNote = res.data?.creditNote || res.data;
            if (creditNote) {
                // Redirect if not in Open status
                if (creditNote.status?.toLowerCase() !== 'open') {
                    toast({ title: 'Cannot Edit', description: 'Only open credit notes can be edited', variant: 'destructive' });
                    router.push(`/credit-notes/${creditNoteId}`);
                    return;
                }

                setFormData({
                    creditNoteNumber: creditNote.creditNoteNumber || '',
                    referenceNumber: creditNote.referenceNumber || '',
                    reason: creditNote.reason || '',
                    notes: creditNote.notes || '',
                    // Shipping Address
                    shippingName: creditNote.shippingName || '',
                    shippingAddress: creditNote.shippingAddress || '',
                    shippingCity: creditNote.shippingCity || '',
                    shippingState: creditNote.shippingState || '',
                    shippingPincode: creditNote.shippingPincode || '',
                    shippingGstin: creditNote.shippingGstin || '',
                    shippingPhone: creditNote.shippingPhone || '',
                    // Transport Details
                    vehicleNumber: creditNote.vehicleNumber || '',
                    driverName: creditNote.driverName || '',
                    driverLicense: creditNote.driverLicense || '',
                    driverMobile: creditNote.driverMobile || '',
                    truckOwner: creditNote.truckOwner || '',
                    engineNumber: creditNote.engineNumber || '',
                    chassisNumber: creditNote.chassisNumber || '',
                    transporterName: creditNote.transporterName || '',
                    transporterPhone: creditNote.transporterPhone || '',
                    biltyNumber: creditNote.biltyNumber || '',
                    saleOrderNumber: creditNote.saleOrderNumber || '',
                    reverseCharge: !!creditNote.reverseCharge,
                    salesPersonName: creditNote.salesPersonName || '',
                });
            }
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to load credit note', variant: 'destructive' });
        } finally {
            setLoading(false);
        }
    };

    const handleSubmit = async (e: any) => {
        e.preventDefault();
        setSubmitting(true);
        try {
            await creditNoteApi.update(creditNoteId, {
                referenceNumber: formData.referenceNumber,
                reason: formData.reason,
                notes: formData.notes,
                // Shipping Address
                shippingName: formData.shippingName || undefined,
                shippingAddress: formData.shippingAddress || undefined,
                shippingCity: formData.shippingCity || undefined,
                shippingState: formData.shippingState || undefined,
                shippingPincode: formData.shippingPincode || undefined,
                shippingGstin: formData.shippingGstin || undefined,
                shippingPhone: formData.shippingPhone || undefined,
                // Transport Details
                vehicleNumber: formData.vehicleNumber || undefined,
                driverName: formData.driverName || undefined,
                driverLicense: formData.driverLicense || undefined,
                driverMobile: formData.driverMobile || undefined,
                truckOwner: formData.truckOwner || undefined,
                engineNumber: formData.engineNumber || undefined,
                chassisNumber: formData.chassisNumber || undefined,
                transporterName: formData.transporterName || undefined,
                transporterPhone: formData.transporterPhone || undefined,
                biltyNumber: formData.biltyNumber || undefined,
                saleOrderNumber: formData.saleOrderNumber || undefined,
                reverseCharge: formData.reverseCharge,
                salesPersonName: formData.salesPersonName || undefined,
            });
            toast({ title: 'Success', description: 'Credit note updated!' });
            router.push(`/credit-notes/${creditNoteId}`);
        } catch (err: any) {
            toast({ title: 'Error', description: err.response?.data?.message || 'Failed to update credit note', variant: 'destructive' });
        } finally {
            setSubmitting(false);
        }
    };

    if (authLoading || loading) return (
        <div className={`flex items-center justify-center min-h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Loader2 className="w-8 h-8 animate-spin text-green-600" />
        </div>
    );
    if (!user && !employee) return null;

    return (
        <div className={`flex h-screen ${isDark ? 'bg-[#1a1d21]' : 'bg-[#f4f5f7]'}`}>
            <Sidebar />
            <div className="flex-1 flex flex-col overflow-hidden">
                <header className={`h-14 px-6 flex items-center justify-between border-b ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                    <div className="flex items-center gap-4">
                        <Button variant="ghost" size="sm" onClick={() => router.back()} className={isDark ? 'text-gray-300' : ''}>
                            <ArrowLeft className="w-4 h-4 mr-2" />Back
                        </Button>
                        <div className={`h-6 w-px ${isDark ? 'bg-[#2d3136]' : 'bg-gray-200'}`}></div>
                        <h1 className={`text-lg font-semibold ${isDark ? 'text-white' : 'text-gray-900'}`}>
                            Edit Credit Note {formData.creditNoteNumber && `${formData.creditNoteNumber}`}
                        </h1>
                    </div>
                    <div className="flex items-center gap-3">
                        <ThemeToggle /><CompanySwitcher />
                        <Button onClick={handleSubmit} disabled={submitting} className="bg-green-600 hover:bg-green-700">
                            {submitting ? <Loader2 className="w-4 h-4 mr-1.5 animate-spin" /> : <Save className="w-4 h-4 mr-1.5" />}
                            {submitting ? 'Saving...' : 'Update Credit Note'}
                        </Button>
                    </div>
                </header>

                <main className="flex-1 overflow-y-auto p-6">
                    <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-6">
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Credit Note Details</h3>
                            <div className="space-y-4">
                                <div>
                                    <Label className={isDark ? 'text-gray-300' : ''}>Credit Note Number</Label>
                                    <Input
                                        value={formData.creditNoteNumber}
                                        disabled
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-300' : ''}>Reference Number</Label>
                                    <Input
                                        value={formData.referenceNumber}
                                        onChange={(e) => setFormData({ ...formData, referenceNumber: e.target.value })}
                                        placeholder="Optional reference"
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-300' : ''}>Reason for Credit</Label>
                                    <Textarea
                                        value={formData.reason}
                                        onChange={(e) => setFormData({ ...formData, reason: e.target.value })}
                                        placeholder="Return, discount, correction..."
                                        rows={3}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                                <div>
                                    <Label className={isDark ? 'text-gray-300' : ''}>Notes</Label>
                                    <Textarea
                                        value={formData.notes}
                                        onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
                                        placeholder="Internal notes..."
                                        rows={3}
                                        className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''}
                                    />
                                </div>
                            </div>
                        </motion.div>

                        {/* Shipping Address */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Shipping Address</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>Shipping Name</Label><Input value={formData.shippingName} onChange={(e) => setFormData({ ...formData, shippingName: e.target.value })} placeholder="Recipient name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>Address</Label><Input value={formData.shippingAddress} onChange={(e) => setFormData({ ...formData, shippingAddress: e.target.value })} placeholder="Street address" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>City</Label><Input value={formData.shippingCity} onChange={(e) => setFormData({ ...formData, shippingCity: e.target.value })} placeholder="City" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>State</Label><Input value={formData.shippingState} onChange={(e) => setFormData({ ...formData, shippingState: e.target.value })} placeholder="State" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>Pincode</Label><Input value={formData.shippingPincode} onChange={(e) => setFormData({ ...formData, shippingPincode: e.target.value })} placeholder="Pincode" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>GSTIN</Label><Input value={formData.shippingGstin} onChange={(e) => setFormData({ ...formData, shippingGstin: e.target.value })} placeholder="GSTIN" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                            </div>
                        </motion.div>

                        {/* Transport Details */}
                        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }} className={`rounded-xl border p-6 ${isDark ? 'bg-[#232629] border-[#2d3136]' : 'bg-white border-gray-200'}`}>
                            <h3 className={`font-semibold mb-4 ${isDark ? 'text-white' : 'text-gray-900'}`}>Transport Details</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>Vehicle Number</Label><Input value={formData.vehicleNumber} onChange={(e) => setFormData({ ...formData, vehicleNumber: e.target.value })} placeholder="MP09XY1234" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>Driver Name</Label><Input value={formData.driverName} onChange={(e) => setFormData({ ...formData, driverName: e.target.value })} placeholder="Driver name" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                <div className="space-y-2"><Label className={isDark ? 'text-gray-300' : ''}>Transporter Name</Label><Input value={formData.transporterName} onChange={(e) => setFormData({ ...formData, transporterName: e.target.value })} placeholder="Transporter Company" className={isDark ? 'bg-[#2d3136] border-[#3d4148]' : ''} /></div>
                                <div className="flex items-center gap-2 mt-4 ml-2">
                                    <input type="checkbox" checked={formData.reverseCharge} onChange={(e) => setFormData({ ...formData, reverseCharge: e.target.checked })} className="w-4 h-4 rounded" />
                                    <Label className={isDark ? 'text-gray-300' : ''}>Reverse Charge</Label>
                                </div>
                            </div>
                        </motion.div>

                        <div className="flex justify-end gap-3">
                            <Button type="button" variant="outline" onClick={() => router.back()} className={isDark ? 'border-[#3d4148]' : ''}>
                                Cancel
                            </Button>
                            <Button type="submit" disabled={submitting} className="bg-green-600 hover:bg-green-700">
                                {submitting ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
                                Update Credit Note
                            </Button>
                        </div>
                    </form>
                </main>
            </div>
            <ChatWidget />
        </div>
    );
}
